import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ActivityEntry, AgentSession, AgentSource, AgentStatus } from '../../shared/types.js';
import {
  execFileAsync,
  readFileTail,
  repoNameFromPath,
  resolveExecutable,
  safeIso,
  truncate,
} from './helpers.js';

interface RawClaudeAgent {
  pid?: number;
  cwd?: string;
  kind?: string;
  startedAt?: number;
  sessionId: string;
  name?: string;
  status?: string;
  waitingFor?: string;
}

interface ClaudeSessionMeta {
  sessionId?: string;
  entrypoint?: string;
  messagingSocketPath?: string;
  name?: string;
  cwd?: string;
}

const CLAUDE_HOME = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

export function getClaudeBin(): string {
  return (
    resolveExecutable([
      process.env.CLAUDE_BIN || '',
      '~/.local/bin/claude',
      '/usr/local/bin/claude',
      '/opt/homebrew/bin/claude',
    ]) || 'claude'
  );
}

function mapClaudeSource(entrypoint?: string): { source: AgentSource; label: string } {
  const ep = (entrypoint || '').toLowerCase();
  if (ep.includes('vscode') || ep.includes('cursor') || ep.includes('ide')) {
    return { source: 'vscode', label: 'VS Code Extension' };
  }
  if (ep.includes('desktop') || ep.includes('app')) {
    return { source: 'claude-app', label: 'Claude Desktop' };
  }
  if (ep.includes('sdk')) {
    return { source: 'sdk', label: 'Claude SDK' };
  }
  return { source: 'terminal', label: 'Terminal CLI' };
}

function mapClaudeStatus(status?: string): AgentStatus {
  const s = (status || '').toLowerCase();
  if (s === 'busy' || s === 'running' || s === 'working') return 'working';
  if (s === 'waiting' || s === 'input_needed') return 'waiting';
  if (s === 'error' || s === 'failed') return 'error';
  return 'idle';
}

function readInboundPolicy(cwd: string): string {
  const candidates = [
    path.join(CLAUDE_HOME, 'settings.json'),
    cwd ? path.join(cwd, '.claude', 'settings.json') : '',
    cwd ? path.join(cwd, '.claude', 'settings.local.json') : '',
  ].filter(Boolean);

  const order: Record<string, number> = { accept: 0, hold: 1, refuse: 2 };
  let effective: string | null = null;

  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      const val = parsed?.crossSessionInbound;
      if (typeof val === 'string' && val in order) {
        if (!effective || order[val] > order[effective]) {
          effective = val;
        }
      }
    } catch {
      // ignore missing/unreadable
    }
  }
  return effective || 'unset';
}

function findClaudeTranscript(sessionId: string): string | null {
  const projectsDir = path.join(CLAUDE_HOME, 'projects');
  try {
    const entries = fs.readdirSync(projectsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(projectsDir, entry.name, `${sessionId}.jsonl`);
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function extractTextFromContent(content: unknown): { text: string; tools: string[] } {
  if (typeof content === 'string') {
    return { text: content, tools: [] };
  }
  if (!Array.isArray(content)) {
    return { text: '', tools: [] };
  }
  const texts: string[] = [];
  const tools: string[] = [];
  for (const block of content) {
    if (!block || typeof block !== 'object') continue;
    const b = block as Record<string, unknown>;
    if (b.type === 'text' && typeof b.text === 'string') {
      texts.push(b.text);
    } else if (b.type === 'tool_use' && typeof b.name === 'string') {
      const input = b.input && typeof b.input === 'object' ? (b.input as Record<string, unknown>) : {};
      const hint =
        typeof input.file_path === 'string'
          ? path.basename(input.file_path)
          : typeof input.command === 'string'
            ? truncate(input.command, 48)
            : typeof input.pattern === 'string'
              ? input.pattern
              : '';
      tools.push(hint ? `${b.name}(${hint})` : b.name);
    }
  }
  return { text: texts.join(' '), tools };
}

function parseClaudeTranscript(sessionId: string): {
  currentTask: string;
  lastMessage: string;
  model?: string;
  updatedAt?: string;
  activity: ActivityEntry[];
} {
  const transcriptFile = findClaudeTranscript(sessionId);
  if (!transcriptFile) {
    return { currentTask: '', lastMessage: '', activity: [] };
  }

  let updatedAt: string | undefined;
  try {
    updatedAt = fs.statSync(transcriptFile).mtime.toISOString();
  } catch {
    // ignore
  }

  const tail = readFileTail(transcriptFile, 160 * 1024);
  if (!tail) {
    return { currentTask: '', lastMessage: '', updatedAt, activity: [] };
  }

  let currentTask = '';
  let lastMessage = '';
  let model: string | undefined;
  const activity: ActivityEntry[] = [];

  for (const line of tail.split('\n')) {
    if (!line.trim()) continue;
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }

    const type = event.type;
    const ts = safeIso(typeof event.timestamp === 'string' ? event.timestamp : updatedAt);
    const uuid = typeof event.uuid === 'string' ? event.uuid : `${ts}-${activity.length}`;

    if (type === 'user' && !event.isMeta && !event.isSidechain) {
      const msg = event.message as Record<string, unknown> | undefined;
      const { text } = extractTextFromContent(msg?.content);
      const trimmed = text.trim();
      if (
        trimmed &&
        !trimmed.startsWith('<command-') &&
        !trimmed.startsWith('<task-notification>') &&
        !trimmed.startsWith('<system-reminder>')
      ) {
        currentTask = truncate(trimmed, 180);
        activity.push({
          id: uuid,
          timestamp: ts,
          kind: 'user',
          label: 'Prompt',
          text: truncate(trimmed, 280),
        });
      }
    } else if (type === 'assistant' && !event.isSidechain) {
      const msg = event.message as Record<string, unknown> | undefined;
      if (typeof msg?.model === 'string') {
        model = msg.model;
      }
      const { text, tools } = extractTextFromContent(msg?.content);
      if (tools.length > 0) {
        const toolStr = tools.join(', ');
        lastMessage = `Tool: ${toolStr}`;
        activity.push({
          id: `${uuid}-tool`,
          timestamp: ts,
          kind: 'tool',
          label: 'Tool Call',
          text: truncate(toolStr, 240),
        });
      }
      if (text.trim()) {
        lastMessage = truncate(text, 220);
        activity.push({
          id: `${uuid}-text`,
          timestamp: ts,
          kind: 'assistant',
          label: 'Claude',
          text: truncate(text, 300),
        });
      }
    }
  }

  return {
    currentTask,
    lastMessage,
    model,
    updatedAt,
    activity: activity.slice(-16),
  };
}

export async function discoverClaudeSessions(): Promise<{
  sessions: AgentSession[];
  ok: boolean;
  detail: string;
}> {
  const claudeBin = getClaudeBin();
  try {
    const { stdout } = await execFileAsync(claudeBin, ['agents', '--json'], {
      timeout: 5000,
      env: { ...process.env, CLAUDE_CONFIG_DIR: CLAUDE_HOME },
    });
    const rows = JSON.parse(stdout) as RawClaudeAgent[];
    if (!Array.isArray(rows)) {
      return { sessions: [], ok: false, detail: 'Unexpected claude agents JSON format' };
    }

    const sessions: AgentSession[] = [];
    for (const row of rows) {
      if (!row || !row.sessionId) continue;
      let meta: ClaudeSessionMeta = {};
      if (typeof row.pid === 'number' && row.pid > 0) {
        const metaPath = path.join(CLAUDE_HOME, 'sessions', `${row.pid}.json`);
        try {
          const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as ClaudeSessionMeta;
          if (parsed.sessionId === row.sessionId) {
            meta = parsed;
          }
        } catch {
          // ignore
        }
      }

      const cwd = row.cwd || meta.cwd || '';
      const entrypoint = (meta.entrypoint || '').toLowerCase();
      // Exclude internal plugin/memory background observers (e.g., claude-mem sdk-cli observer-sessions)
      if (
        entrypoint.includes('sdk') ||
        cwd.includes('/.claude-mem/') ||
        cwd.includes('/observer-sessions/')
      ) {
        continue;
      }

      const { source, label } = mapClaudeSource(meta.entrypoint);
      const transcript = parseClaudeTranscript(row.sessionId);
      const inboundPolicy = readInboundPolicy(cwd);
      const hasSocket = Boolean(meta.messagingSocketPath);

      sessions.push({
        id: `claude:${row.sessionId}`,
        rawId: row.sessionId,
        provider: 'claude',
        name: row.name || meta.name || `claude-${row.sessionId.slice(0, 6)}`,
        role: 'Software Engineer',
        status: mapClaudeStatus(row.status),
        waitingFor: row.waitingFor,
        source,
        sourceLabel: label,
        cwd,
        repoName: repoNameFromPath(cwd),
        model: transcript.model || 'Claude Code',
        pid: row.pid,
        startedAt: row.startedAt ? safeIso(row.startedAt) : undefined,
        updatedAt:
          transcript.updatedAt ||
          (row.startedAt ? safeIso(row.startedAt) : new Date().toISOString()),
        currentTask:
          transcript.currentTask ||
          (row.waitingFor ? `Waiting: ${row.waitingFor}` : `Active in ${repoNameFromPath(cwd)}`),
        lastMessage: transcript.lastMessage || undefined,
        canReceiveMessages: hasSocket && inboundPolicy !== 'refuse',
        inboundPolicy,
        messagingNote: !hasSocket
          ? 'No inbox socket registered'
          : inboundPolicy === 'refuse'
            ? 'Blocked by crossSessionInbound: refuse'
            : inboundPolicy === 'hold' || inboundPolicy === 'unset'
              ? `Native socket ready (policy: ${inboundPolicy})`
              : 'Native Unix inbox socket ready',
        isLiveProcess: true,
        isManaged: false,
        inMeeting: false,
        zone: 'desk',
        inactiveHours: 0,
        recentActivity: transcript.activity,
      });
    }

    return {
      sessions,
      ok: true,
      detail: `${sessions.length} live Claude session${sessions.length === 1 ? '' : 's'}`,
    };
  } catch (err) {
    return {
      sessions: [],
      ok: false,
      detail: err instanceof Error ? truncate(err.message, 120) : 'Claude CLI unavailable',
    };
  }
}
