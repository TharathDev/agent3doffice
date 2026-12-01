#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  AgentProvider,
  DispatchRequest,
  MeetingMode,
  MeetingRoleSpec,
  ServerWsEvent,
  SpawnAgentRequest,
  TaskStatus,
} from '../shared/types.js';
import {
  buildPairedUiUrl,
  isAllowedBridgeOrigin,
  isAuthorizedBridgeRequest,
  parseBridgeCliArgs,
} from './bridgeAuth.js';
import { checkAllProvidersHealth, discoverProviderModels } from './discovery/modelCatalog.js';
import { MeetingAlreadyActiveError, RoomStore } from './scrum/roomStore.js';

const cli = parseBridgeCliArgs(process.argv.slice(2), process.env);
const PORT = cli.port;
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS || 2500);

const app = express();

// Strict CORS + Chrome Private Network Access (PNA) headers so a Vercel HTTPS frontend
// can securely talk directly to http://127.0.0.1:4310 with zero cloud server in between.
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isAllowedBridgeOrigin(origin, cli.extraOrigins)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.headers['access-control-request-private-network'] === 'true') {
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
    }
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '1mb' }));

const store = new RoomStore();

// Lightweight public health probe (exposes no session or path data when token auth is enabled)
app.get('/api/health', (req, res) => {
  const authorized = isAuthorizedBridgeRequest(cli.token, req);
  if (cli.token && !authorized) {
    res.json({
      ok: true,
      bridgeMode: cli.bridgeMode,
      requiresToken: true,
      authorized: false,
    });
    return;
  }
  const snap = store.getSnapshot();
  res.json({
    ok: true,
    bridgeMode: cli.bridgeMode,
    requiresToken: Boolean(cli.token),
    authorized: true,
    cwd: process.cwd(),
    agents: snap.agents.length,
    health: snap.health,
  });
});

// Enforce pairing token auth on all other /api/* endpoints when enabled
app.use('/api', (req, res, next) => {
  if (!isAuthorizedBridgeRequest(cli.token, req)) {
    res.status(401).json({
      ok: false,
      code: 'bridge_unauthorized',
      detail: 'Valid local bridge pairing token is required.',
    });
    return;
  }
  next();
});

// REST Endpoints

app.get('/api/snapshot', (_req, res) => {
  res.json(store.getSnapshot());
});

app.post('/api/refresh', async (_req, res) => {
  const snap = await store.refreshDiscovery();
  res.json(snap);
});

// Local Workspace Folder Helpers (protected by /api bridge token auth)
app.post('/api/system/ensure-folder', (req, res) => {
  const body = (req.body || {}) as { path?: string; createIfMissing?: boolean };
  const raw = (body.path || '').trim();
  if (!raw) {
    res.status(400).json({ ok: false, detail: 'Folder path is required' });
    return;
  }
  const expanded = raw === '~' ? os.homedir() : raw.startsWith('~/') ? path.join(os.homedir(), raw.slice(2)) : raw;
  const resolved = path.resolve(expanded);
  try {
    if (fs.existsSync(resolved)) {
      const stat = fs.statSync(resolved);
      if (!stat.isDirectory()) {
        res.status(400).json({ ok: false, detail: `Path exists but is not a directory: ${resolved}` });
        return;
      }
      res.json({ ok: true, path: resolved, created: false });
      return;
    }
    if (!body.createIfMissing) {
      res.status(404).json({
        ok: false,
        code: 'folder_not_found',
        detail: `Folder does not exist yet: ${resolved}. Enable "Create if new" to create it.`,
      });
      return;
    }
    fs.mkdirSync(resolved, { recursive: true });
    res.status(201).json({ ok: true, path: resolved, created: true });
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Could not access or create folder',
    });
  }
});

app.post('/api/system/pick-folder', (_req, res) => {
  if (process.platform !== 'darwin') {
    res.status(400).json({
      ok: false,
      detail: 'Native folder picker is supported on macOS; enter or paste a folder path directly.',
    });
    return;
  }
  execFile(
    'osascript',
    ['-e', 'POSIX path of (choose folder with prompt "Select working directory for Agent 3D Office")'],
    { timeout: 60_000 },
    (err, stdout) => {
      if (err) {
        const msg = String(err.message || '');
        if (msg.includes('-128') || msg.toLowerCase().includes('canceled')) {
          res.json({ ok: false, canceled: true });
          return;
        }
        res.status(500).json({ ok: false, detail: 'Could not open macOS folder picker' });
        return;
      }
      const picked = stdout.trim().replace(/\/+$/, '') || '/';
      res.json({ ok: true, path: picked });
    }
  );
});

app.get('/api/providers/models', async (req, res) => {
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  try {
    const catalog = await discoverProviderModels(forceRefresh);
    res.json(catalog);
  } catch (err) {
    res.status(500).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to discover provider models',
    });
  }
});

app.get('/api/providers/health', async (req, res) => {
  const forceRefresh = req.query.refresh !== '0' && req.query.refresh !== 'false';
  try {
    const report = await checkAllProvidersHealth(forceRefresh);
    res.json(report);
  } catch (err) {
    res.status(500).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to run CLI healthcheck',
    });
  }
});

app.post('/api/agents/dispatch', async (req, res) => {
  const body = req.body as Partial<DispatchRequest>;
  if (!body.agentId || !body.message?.trim()) {
    res.status(400).json({ ok: false, detail: 'agentId and message are required' });
    return;
  }
  const result = await store.dispatchMessage({
    agentId: body.agentId,
    message: body.message.trim(),
    dryRun: Boolean(body.dryRun),
    expectReply: body.expectReply,
    waitSeconds: body.waitSeconds,
  });
  res.json(result);
});

app.post('/api/agents/spawn', async (req, res) => {
  const body = req.body as Partial<SpawnAgentRequest>;
  if (!body.provider) {
    res.status(400).json({ ok: false, detail: 'provider is required' });
    return;
  }
  const launchMode = body.launchMode || 'managed';
  if (launchMode === 'terminal') {
    const out = await store.launchTerminalSession({
      provider: body.provider,
      name: body.name || '',
      role: body.role || 'Engineer',
      cwd: body.cwd || process.cwd(),
      prompt: (body.prompt || '').trim(),
      model: body.model,
      launchMode: 'terminal',
    });
    res.status(out.ok ? 201 : 400).json(out);
    return;
  }
  if (!body.prompt?.trim()) {
    res.status(400).json({ ok: false, detail: 'prompt is required for managed sessions' });
    return;
  }
  const agent = store.spawnManagedAgent({
    provider: body.provider,
    name: (body.name || '').trim(),
    role: body.role || 'Specialist',
    cwd: body.cwd || process.cwd(),
    prompt: body.prompt.trim(),
    model: body.model,
    effort: body.effort,
    persona: body.persona,
    launchMode: 'managed',
    allowEdits: Boolean(body.allowEdits),
    autoMode: Boolean(body.autoMode),
  });
  res.status(201).json({ ok: true, agent });
});

app.patch('/api/agents/:id', (req, res) => {
  const body = req.body as { name?: string; role?: string };
  const agentId = decodeURIComponent(req.params.id);
  const updated = store.renameAgent(agentId, body.name ?? '', body.role);
  res.json({ ok: true, agent: updated });
});

app.post('/api/agents/:id/allow-edits', (req, res) => {
  const body = (req.body || {}) as { allowEdits?: boolean };
  const ok = store.setAgentAllowEdits(decodeURIComponent(req.params.id), Boolean(body.allowEdits));
  res.status(ok ? 200 : 404).json({ ok, allowEdits: Boolean(body.allowEdits) });
});

app.post('/api/agents/:id/auto-mode', (req, res) => {
  const body = (req.body || {}) as { autoMode?: boolean };
  const ok = store.setAgentAutoMode(decodeURIComponent(req.params.id), Boolean(body.autoMode));
  res.status(ok ? 200 : 404).json({ ok, autoMode: Boolean(body.autoMode) });
});

app.post('/api/agents/:id/stop', (req, res) => {
  const ok = store.stopManagedAgent(decodeURIComponent(req.params.id));
  res.json({ ok });
});

app.post('/api/agents/restore-dismissed', (_req, res) => {
  const restored = store.restoreDismissedAgents();
  res.json({ ok: true, restored });
});

app.post('/api/agents/dismiss-resting', (_req, res) => {
  const dismissed = store.dismissAllRestingAgents();
  res.json({ ok: true, dismissed });
});

app.delete('/api/agents/:id', (req, res) => {
  const ok = store.removeManagedAgent(decodeURIComponent(req.params.id));
  res.json({ ok });
});

// Meeting Room & Scrum API
app.post('/api/meeting/start', (req, res) => {
  const body = req.body as {
    mode?: MeetingMode;
    topic?: string;
    agenda?: string;
    cwd?: string;
    roles?: MeetingRoleSpec[];
    participantIds?: string[];
    roleAssignments?: Record<string, string>;
    autoStartRound?: boolean;
    dryRun?: boolean;
  };
  try {
    const meeting = store.startMeeting({
      mode: body.mode || 'planning',
      topic: body.topic || 'Engineering Solution Meeting',
      agenda: body.agenda || '',
      cwd: body.cwd,
      roles: Array.isArray(body.roles) ? body.roles : undefined,
      participantIds: Array.isArray(body.participantIds) ? body.participantIds : [],
      roleAssignments: body.roleAssignments || {},
      autoStartRound: body.autoStartRound,
      dryRun: Boolean(body.dryRun),
    });
    res.json({ ok: true, meeting });
  } catch (err) {
    if (err instanceof MeetingAlreadyActiveError) {
      res.status(409).json({ ok: false, code: 'meeting_already_active', detail: err.message });
      return;
    }
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to start meeting',
    });
  }
});

app.post('/api/meeting/resume', (req, res) => {
  const body = req.body as { meetingId?: string };
  if (!body.meetingId?.trim()) {
    res.status(400).json({ ok: false, detail: 'meetingId is required' });
    return;
  }
  try {
    const meeting = store.resumeMeeting(body.meetingId.trim());
    res.json({ ok: true, meeting });
  } catch (err) {
    if (err instanceof MeetingAlreadyActiveError) {
      res.status(409).json({ ok: false, code: 'meeting_already_active', detail: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Failed to resume meeting';
    const status = msg.includes('not found') ? 404 : 400;
    res.status(status).json({ ok: false, detail: msg });
  }
});

app.get('/api/meeting/conclusion-draft', (_req, res) => {
  res.json({
    ok: true,
    draft: store.generateMeetingConclusionDraft(),
    plannedActions: store.generateMeetingPlannedActions(),
  });
});

app.patch('/api/meeting/participants', (req, res) => {
  const body = req.body as { participantIds?: string[] };
  const meeting = store.updateMeetingParticipants(
    Array.isArray(body.participantIds) ? body.participantIds : []
  );
  if (!meeting) {
    res.status(404).json({ ok: false, detail: 'No active meeting' });
    return;
  }
  res.json({ ok: true, meeting });
});

app.post('/api/meeting/broadcast', async (req, res) => {
  const body = req.body as {
    message?: string;
    targetIds?: string[];
    dryRun?: boolean;
    expectReply?: boolean;
    createTasks?: boolean;
  };
  if (!body.message?.trim()) {
    res.status(400).json({ ok: false, detail: 'message is required' });
    return;
  }
  try {
    const out = await store.broadcastToMeeting({
      message: body.message.trim(),
      targetIds: body.targetIds,
      dryRun: Boolean(body.dryRun),
      expectReply: Boolean(body.expectReply),
      createTasks: Boolean(body.createTasks),
    });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Broadcast failed',
    });
  }
});

app.post('/api/meeting/roundtable', async (req, res) => {
  const body = req.body as {
    message?: string;
    targetIds?: string[];
    rounds?: number;
    dryRun?: boolean;
    createTasks?: boolean;
    perSpeakerTimeoutSec?: number;
  };
  try {
    const out = await store.startMeetingRoundtable({
      message: body.message,
      targetIds: body.targetIds,
      rounds: body.rounds,
      dryRun: Boolean(body.dryRun),
      createTasks: Boolean(body.createTasks),
      perSpeakerTimeoutSec: body.perSpeakerTimeoutSec,
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Roundtable failed',
    });
  }
});

app.post('/api/meeting/mute/:id', (req, res) => {
  const meeting = store.toggleMuteParticipant(decodeURIComponent(req.params.id));
  if (!meeting) {
    res.status(404).json({ ok: false, detail: 'No active meeting' });
    return;
  }
  res.json({ ok: true, meeting });
});

app.post('/api/meeting/roundtable/stop', (_req, res) => {
  const stopped = store.stopMeetingRoundtable();
  res.json({ ok: true, stopped });
});

app.post('/api/meeting/execute', async (req, res) => {
  const body = req.body as {
    agentOrder?: string[];
    stepPrompts?: Record<string, string>;
    note?: string;
    allowEdits?: boolean;
    dryRun?: boolean;
    perAgentTimeoutSec?: number;
  };
  try {
    const out = await store.startMeetingExecution({
      agentOrder: Array.isArray(body.agentOrder) ? body.agentOrder : undefined,
      stepPrompts:
        body.stepPrompts && typeof body.stepPrompts === 'object' ? body.stepPrompts : undefined,
      note: body.note,
      allowEdits: body.allowEdits,
      dryRun: Boolean(body.dryRun),
      perAgentTimeoutSec: body.perAgentTimeoutSec,
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to start scheduled execution',
    });
  }
});

app.post('/api/meeting/execute/stop', (_req, res) => {
  const stopped = store.stopMeetingExecution();
  res.json({ ok: true, stopped });
});

app.post('/api/meeting/execute/step/:agentId/retry', async (req, res) => {
  const body = (req.body || {}) as {
    customPrompt?: string;
    allowEdits?: boolean;
    dryRun?: boolean;
  };
  try {
    const out = await store.retryExecutionStep(decodeURIComponent(req.params.agentId), {
      customPrompt: body.customPrompt,
      allowEdits: body.allowEdits,
      dryRun: Boolean(body.dryRun),
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to retry execution step',
    });
  }
});

app.post('/api/meeting/execute/step/:agentId/skip', (req, res) => {
  try {
    const out = store.skipExecutionStep(decodeURIComponent(req.params.agentId));
    res.json(out);
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to skip execution step',
    });
  }
});

app.post('/api/meeting/end', (req, res) => {
  const body = (req.body || {}) as { conclusion?: string };
  const ended = store.endMeeting({ conclusion: body.conclusion });
  res.json({ ok: true, meeting: ended });
});

app.delete('/api/meeting/history/:id', (req, res) => {
  const ok = store.deleteMeetingRecord(decodeURIComponent(req.params.id));
  res.json({ ok });
});

// Sprint Tasks API
app.post('/api/tasks', (req, res) => {
  const body = req.body as {
    title?: string;
    description?: string;
    assigneeId?: string;
    assigneeRole?: string;
    provider?: AgentProvider;
    assigneeModel?: string;
    assigneeEffort?: 'low' | 'medium' | 'high';
    assigneePersona?: string;
    cwd?: string;
    priority?: 'low' | 'medium' | 'high';
    status?: TaskStatus;
  };
  if (!body.title?.trim()) {
    res.status(400).json({ ok: false, detail: 'title is required' });
    return;
  }
  const task = store.createTask({
    title: body.title,
    description: body.description,
    assigneeId: body.assigneeId,
    assigneeRole: body.assigneeRole,
    provider: body.provider,
    assigneeModel: body.assigneeModel,
    assigneeEffort: body.assigneeEffort,
    assigneePersona: body.assigneePersona,
    cwd: body.cwd,
    priority: body.priority,
    status: body.status,
  });
  res.status(201).json({ ok: true, task });
});

app.patch('/api/tasks/:id', (req, res) => {
  const updated = store.updateTask(req.params.id, req.body || {});
  if (!updated) {
    res.status(404).json({ ok: false, detail: 'Task not found' });
    return;
  }
  res.json({ ok: true, task: updated });
});

app.post('/api/tasks/:id/run', async (req, res) => {
  const body = (req.body || {}) as { allowEdits?: boolean; dryRun?: boolean; cwd?: string };
  try {
    const out = await store.runTask(decodeURIComponent(req.params.id), {
      allowEdits: body.allowEdits,
      dryRun: Boolean(body.dryRun),
      cwd: body.cwd,
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to start task',
    });
  }
});

app.post('/api/tasks/:id/revise', async (req, res) => {
  const body = (req.body || {}) as {
    feedback?: string;
    allowEdits?: boolean;
    dryRun?: boolean;
  };
  if (!body.feedback?.trim()) {
    res.status(400).json({ ok: false, detail: 'feedback is required' });
    return;
  }
  try {
    const out = await store.reviseTask(decodeURIComponent(req.params.id), body.feedback, {
      allowEdits: body.allowEdits,
      dryRun: Boolean(body.dryRun),
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({
      ok: false,
      detail: err instanceof Error ? err.message : 'Failed to request revision',
    });
  }
});

app.post('/api/tasks/:id/approve', (req, res) => {
  const task = store.approveTask(decodeURIComponent(req.params.id));
  if (!task) {
    res.status(404).json({ ok: false, detail: 'Task not found' });
    return;
  }
  res.json({ ok: true, task });
});

app.delete('/api/tasks/:id', (req, res) => {
  const ok = store.deleteTask(req.params.id);
  res.json({ ok });
});

// Serve built frontend if present
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  path: '/ws',
  verifyClient: (info, done) => {
    const origin = info.origin || info.req.headers.origin;
    if (!isAllowedBridgeOrigin(origin, cli.extraOrigins)) {
      done(false, 403, 'Origin not allowed');
      return;
    }
    if (!isAuthorizedBridgeRequest(cli.token, info.req)) {
      done(false, 401, 'Unauthorized bridge token');
      return;
    }
    done(true);
  },
});

function broadcastWs(event: ServerWsEvent) {
  const payload = JSON.stringify(event);
  for (const client of wss.clients) {
    // Skip clients that are not keeping up instead of buffering unboundedly in server memory.
    if (client.readyState === WebSocket.OPEN && client.bufferedAmount < 8 * 1024 * 1024) {
      client.send(payload);
    }
  }
}

store.subscribe((snapshot) => {
  broadcastWs({ type: 'snapshot', payload: snapshot });
});

store.subscribeMeetingMessages((msg) => {
  broadcastWs({ type: 'meeting:message', payload: msg });
});

// Heartbeat: drop half-open sockets so dead tabs don't accumulate and get broadcast to forever.
const aliveClients = new WeakSet<WebSocket>();
const heartbeat = setInterval(() => {
  for (const client of wss.clients) {
    if (!aliveClients.has(client)) {
      client.terminate();
      continue;
    }
    aliveClients.delete(client);
    client.ping();
  }
}, 30_000);
heartbeat.unref();

wss.on('connection', (ws) => {
  aliveClients.add(ws);
  ws.on('pong', () => aliveClients.add(ws));
  ws.on('error', () => ws.terminate());
  const initEvent: ServerWsEvent = {
    type: 'snapshot',
    payload: store.getSnapshot(),
  };
  ws.send(JSON.stringify(initEvent));
});

// Initial discovery + continuous polling
store.refreshDiscovery().catch((err) => {
  console.error('[discovery] initial scan error:', err);
});

const timer = setInterval(() => {
  store.refreshDiscovery().catch(() => {
    // non-fatal poll failure
  });
}, POLL_INTERVAL_MS);

function openUrlInBrowser(targetUrl: string) {
  const cmd =
    process.platform === 'darwin'
      ? 'open'
      : process.platform === 'win32'
        ? 'cmd'
        : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', targetUrl] : [targetUrl];
  execFile(cmd, args, () => {
    // ignore open failure in headless environments
  });
}

server.listen(PORT, '127.0.0.1', () => {
  const localUrl = `http://127.0.0.1:${PORT}`;
  console.log(`[agent-rooms] API & WebSocket server listening on ${localUrl}`);
  if (cli.token) {
    console.log(`[agent-rooms] Bridge pairing token: ${cli.token}`);
  }
  if (cli.uiUrl) {
    const paired = buildPairedUiUrl(cli.uiUrl, localUrl, cli.token);
    console.log(`[agent-rooms] Paired hosted UI URL:\n  ${paired}`);
    if (cli.openBrowser) {
      openUrlInBrowser(paired);
    }
  } else if (cli.openBrowser) {
    openUrlInBrowser(localUrl);
  }
});

let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[agent-rooms] ${signal} received, shutting down…`);
  clearInterval(timer);
  clearInterval(heartbeat);
  store.dispose();
  for (const client of wss.clients) client.close(1001, 'Server shutting down');
  server.close(() => process.exit(0));
  // Don't hang on lingering keep-alive connections.
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// A failed background task must not take the whole server (and every agent's state) down.
process.on('unhandledRejection', (reason) => {
  console.error('[agent-rooms] unhandled rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[agent-rooms] uncaught exception:', err);
  store.flushState();
});
