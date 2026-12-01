import crypto from 'node:crypto';
import fs from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import type {
  ActivityEntry,
  AgentSession,
  DispatchResult,
  ReasoningEffort,
  SpawnAgentRequest,
} from '../../shared/types.js';
import { repoNameFromPath, truncate } from '../discovery/helpers.js';
import { getClaudeBin } from '../discovery/claudeAdapter.js';
import { getCodexCliBin } from '../discovery/codexAdapter.js';
import { getAgyBin } from '../discovery/geminiAdapter.js';
import { resolveAgyModelArgs } from '../discovery/modelCatalog.js';

/** Hard ceiling for one CLI turn so a hung agent can't hold a slot forever. */
const TURN_TIMEOUT_MS = 30 * 60_000;
/** Grace period between SIGTERM and SIGKILL when stopping a turn. */
const KILL_GRACE_MS = 4_000;
/** Cap for captured stdout/stderr so a chatty CLI can't grow memory without bound. */
const MAX_BUF_CHARS = 400_000;

function appendCapped(buf: string, chunk: string): string {
  const next = buf + chunk;
  return next.length > MAX_BUF_CHARS ? next.slice(next.length - MAX_BUF_CHARS) : next;
}

interface ManagedRecord {
  session: AgentSession;
  proc: ChildProcess | null;
  lastOutput: string;
  /** Requested CLI model override (e.g. sonnet, opus, gpt-5-codex, gemini-4-neon-high) */
  requestedModel?: string;
  /** Requested CLI reasoning effort (low | medium | high) */
  requestedEffort?: ReasoningEffort;
  /** Optional built-in role persona injected on the first turn */
  persona?: string;
  /** External CLI session/thread ID for multi-turn resume */
  cliSessionId?: string;
  /** Per-session permission: run turns with edits auto-accepted */
  allowEdits: boolean;
  /** Per-session permission: auto mode (Claude auto / Codex --approve-for-me / Agy --mode auto) */
  autoMode: boolean;
  turnCount: number;
  turnWaiters: Array<(res: DispatchResult) => void>;
}

/**
 * Keep full Markdown structure (newlines, headings, tables, code blocks) intact for chat UI,
 * capping only very large outputs so WebSocket snapshots stay fast.
 */
function clampMarkdown(text: string, maxChars = 18_000): string {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars)}\n\n… *(truncated at ${maxChars.toLocaleString()} chars)*`;
}

export class ManagedAgentPool {
  private records = new Map<string, ManagedRecord>();
  private onActivity?: (agentId: string, entry: ActivityEntry) => void;
  private onChange?: () => void;
  /** Child processes killed on purpose, so their exit isn't reported as a failure. */
  private stoppedProcs = new WeakSet<ChildProcess>();

  constructor(opts?: {
    onActivity?: (agentId: string, entry: ActivityEntry) => void;
    onChange?: () => void;
  }) {
    this.onActivity = opts?.onActivity;
    this.onChange = opts?.onChange;
  }

  list(): AgentSession[] {
    return Array.from(this.records.values()).map((r) => ({ ...r.session }));
  }

  get(agentId: string): AgentSession | undefined {
    return this.records.get(agentId)?.session;
  }

  spawnAgent(req: SpawnAgentRequest): AgentSession {
    const rawId = crypto.randomUUID();
    const id = `managed:${req.provider}:${rawId}`;
    const cwd = req.cwd && fs.existsSync(req.cwd) ? req.cwd : process.cwd();
    const now = new Date().toISOString();

    const session: AgentSession = {
      id,
      rawId,
      provider: req.provider,
      name: req.name.trim() || `${req.provider}-${rawId.slice(0, 5)}`,
      role: req.role.trim() || 'Managed Specialist',
      status: 'working',
      source: 'managed',
      sourceLabel: 'Agent Room Managed',
      cwd,
      repoName: repoNameFromPath(cwd),
      model:
        req.model ||
        (req.provider === 'claude'
          ? 'Claude Code CLI'
          : req.provider === 'codex'
            ? 'Codex CLI'
            : 'Antigravity / Gemini'),
      startedAt: now,
      updatedAt: now,
      currentTask: truncate(req.prompt, 180),
      canReceiveMessages: true,
      messagingNote: 'Managed directly inside Agent Rooms',
      isLiveProcess: true,
      isManaged: true,
      inMeeting: false,
      zone: 'desk',
      inactiveHours: 0,
      recentActivity: [
        {
          id: crypto.randomUUID(),
          timestamp: now,
          kind: 'user',
          label: 'You',
          text: clampMarkdown(req.prompt, 8000),
        },
      ],
    };

    const record: ManagedRecord = {
      session,
      proc: null,
      lastOutput: '',
      requestedModel: req.model?.trim() || undefined,
      requestedEffort: req.effort,
      persona: req.persona?.trim() || undefined,
      cliSessionId: req.provider === 'claude' ? rawId : undefined,
      allowEdits: Boolean(req.allowEdits || req.autoMode),
      autoMode: Boolean(req.autoMode),
      turnCount: 0,
      turnWaiters: [],
    };
    session.allowEdits = record.allowEdits;
    session.autoMode = record.autoMode;
    this.records.set(id, record);
    const initialPrompt = req.persona?.trim()
      ? `[Role: ${session.role} — ${req.persona.trim()}]\n\n${req.prompt}`
      : req.prompt;
    this.runTurn(record, initialPrompt, record.allowEdits);
    this.onChange?.();
    return session;
  }

  /**
   * Create a fresh dedicated specialist session (e.g. for a role-based meeting squad)
   * without running an initial turn yet — ready for the Meeting Roundtable engine.
   */
  createStandbyAgent(req: {
    provider: AgentSession['provider'];
    name: string;
    role: string;
    cwd: string;
    model?: string;
    effort?: ReasoningEffort;
    persona?: string;
    isMeetingOnly?: boolean;
  }): AgentSession {
    const rawId = crypto.randomUUID();
    const id = `managed:${req.provider}:${rawId}`;
    const cwd = req.cwd && fs.existsSync(req.cwd) ? req.cwd : process.cwd();
    const now = new Date().toISOString();

    const session: AgentSession = {
      id,
      rawId,
      provider: req.provider,
      name: req.name.trim() || `${req.provider}-${rawId.slice(0, 5)}`,
      role: req.role.trim() || 'Specialist',
      status: 'idle',
      source: 'managed',
      sourceLabel: req.isMeetingOnly ? 'Meeting Specialist' : 'Agent Room Managed',
      cwd,
      repoName: repoNameFromPath(cwd),
      model:
        req.model?.trim() ||
        (req.provider === 'claude'
          ? 'Claude Code CLI'
          : req.provider === 'codex'
            ? 'Codex CLI'
            : 'Antigravity / Gemini'),
      startedAt: now,
      updatedAt: now,
      currentTask: `Joined Meeting Room as ${req.role}`,
      canReceiveMessages: true,
      messagingNote: 'Fresh dedicated meeting session (isolated from desk agents)',
      isLiveProcess: true,
      isManaged: true,
      isMeetingOnly: Boolean(req.isMeetingOnly),
      inMeeting: Boolean(req.isMeetingOnly),
      zone: req.isMeetingOnly ? 'meeting' : 'desk',
      inactiveHours: 0,
      recentActivity: [],
    };

    const record: ManagedRecord = {
      session,
      proc: null,
      lastOutput: '',
      requestedModel: req.model?.trim() || undefined,
      requestedEffort: req.effort,
      persona: req.persona?.trim() || undefined,
      cliSessionId: req.provider === 'claude' ? rawId : undefined,
      allowEdits: false,
      autoMode: false,
      turnCount: 0,
      turnWaiters: [],
    };
    session.allowEdits = false;
    this.records.set(id, record);
    this.onChange?.();
    return session;
  }

  removeMeetingOnlyAgents(): void {
    let changed = false;
    for (const [id, record] of this.records.entries()) {
      if (record.session.isMeetingOnly) {
        if (record.proc && !record.proc.killed) {
          record.proc.kill('SIGTERM');
        }
        this.records.delete(id);
        changed = true;
      }
    }
    if (changed) this.onChange?.();
  }

  /**
   * Release meeting specialists to the Rest Lounge instead of deleting them out of the office.
   * Caps idle meeting alumni at `maxRetained` so the Rest Lounge stays tidy across many meetings.
   */
  releaseMeetingAgentsToRest(maxRetained = 6): void {
    let changed = false;
    const now = new Date().toISOString();
    const meetingOnlyRecords: ManagedRecord[] = [];

    for (const record of this.records.values()) {
      if (record.session.isMeetingOnly) {
        if (record.proc && !record.proc.killed) {
          record.proc.kill('SIGTERM');
        }
        record.session.inMeeting = false;
        record.session.zone = 'rest';
        record.session.status = 'idle';
        record.session.currentTask = 'Resting in lounge after meeting';
        record.session.updatedAt = now;
        meetingOnlyRecords.push(record);
        changed = true;
      }
    }

    // Keep the most recent `maxRetained` alumni in the Rest Lounge; trim older ones cleanly
    if (meetingOnlyRecords.length > maxRetained) {
      meetingOnlyRecords.sort((a, b) =>
        (b.session.startedAt || '').localeCompare(a.session.startedAt || '')
      );
      for (const stale of meetingOnlyRecords.slice(maxRetained)) {
        this.records.delete(stale.session.id);
      }
    }

    if (changed) this.onChange?.();
  }

  renameAgent(agentId: string, name: string, role?: string): boolean {
    const record = this.records.get(agentId);
    if (!record) return false;
    if (name.trim()) record.session.name = name.trim();
    if (role !== undefined && role.trim()) record.session.role = role.trim();
    this.onChange?.();
    return true;
  }

  sendMessage(
    agentId: string,
    message: string,
    dryRun?: boolean,
    opts?: { allowEdits?: boolean }
  ): DispatchResult {
    const record = this.records.get(agentId);
    if (!record) {
      return { ok: false, agentId, status: 'error', detail: 'Managed agent not found' };
    }
    if (dryRun) {
      return {
        ok: true,
        agentId,
        status: 'dry_run',
        detail: `Dry-run ready for managed ${record.session.provider} agent "${record.session.name}"`,
      };
    }
    if (record.proc && !record.proc.killed && record.session.status === 'working') {
      return {
        ok: false,
        agentId,
        status: 'working',
        detail: 'Managed agent is currently running a turn. Stop it or wait for completion.',
      };
    }
    const entry: ActivityEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      kind: 'user',
      label: 'You',
      text: clampMarkdown(message, 8000),
    };
    this.pushActivity(record, entry);
    record.session.currentTask = truncate(message, 180);
    record.session.status = 'working';
    record.session.updatedAt = entry.timestamp;
    const effectivePrompt =
      record.turnCount === 0 && record.persona
        ? `[Role: ${record.session.role} — ${record.persona}]\n\n${message}`
        : message;
    this.runTurn(record, effectivePrompt, opts?.allowEdits ?? record.allowEdits);
    this.onChange?.();
    return {
      ok: true,
      agentId,
      status: 'working',
      detail: `Dispatched to managed ${record.session.provider} process`,
    };
  }

  sendMessageAndWait(
    agentId: string,
    message: string,
    opts?: { dryRun?: boolean; timeoutMs?: number; signal?: AbortSignal; allowEdits?: boolean }
  ): Promise<DispatchResult> {
    const initial = this.sendMessage(agentId, message, opts?.dryRun, {
      allowEdits: opts?.allowEdits,
    });
    if (opts?.dryRun || !initial.ok) {
      return Promise.resolve(initial);
    }
    const record = this.records.get(agentId);
    if (!record) return Promise.resolve(initial);

    return new Promise<DispatchResult>((resolve) => {
      let settled = false;
      const done = (res: DispatchResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        opts?.signal?.removeEventListener('abort', onAbort);
        resolve(res);
      };
      const onAbort = () =>
        done({
          ok: false,
          agentId,
          status: 'not_observed',
          detail: 'Stopped by GM before managed turn completed',
        });
      const timer = setTimeout(
        () =>
          done({
            ok: true,
            agentId,
            status: 'working',
            detail: 'Managed agent is still working (exceeded wait window)',
          }),
        opts?.timeoutMs ?? 90_000
      );
      opts?.signal?.addEventListener('abort', onAbort, { once: true });
      record.turnWaiters.push(done);
    });
  }

  /** Toggle whether this managed session may edit files on its next turns. */
  setAllowEdits(agentId: string, allow: boolean): boolean {
    const record = this.records.get(agentId);
    if (!record) return false;
    record.allowEdits = allow;
    record.session.allowEdits = allow;
    if (!allow) {
      record.autoMode = false;
      record.session.autoMode = false;
    }
    this.onChange?.();
    return true;
  }

  /** Toggle auto mode, which also lets the session run commands (implies edits). */
  setAutoMode(agentId: string, auto: boolean): boolean {
    const record = this.records.get(agentId);
    if (!record) return false;
    record.autoMode = auto;
    record.session.autoMode = auto;
    if (auto) {
      record.allowEdits = true;
      record.session.allowEdits = true;
    }
    this.onChange?.();
    return true;
  }

  /** SIGTERM now, SIGKILL if the process ignores it. */
  private killProc(record: ManagedRecord) {
    const proc = record.proc;
    if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
    this.stoppedProcs.add(proc);
    proc.kill('SIGTERM');
    const t = setTimeout(() => {
      if (proc.exitCode === null && proc.signalCode === null) proc.kill('SIGKILL');
    }, KILL_GRACE_MS);
    t.unref();
  }

  private settleWaiters(record: ManagedRecord, result: DispatchResult) {
    for (const w of record.turnWaiters.splice(0)) w(result);
  }

  stopAgent(agentId: string): boolean {
    const record = this.records.get(agentId);
    if (!record) return false;
    this.killProc(record);
    record.session.status = 'idle';
    record.session.streamingText = undefined;
    record.session.updatedAt = new Date().toISOString();
    this.pushActivity(record, {
      id: crypto.randomUUID(),
      timestamp: record.session.updatedAt,
      kind: 'system',
      label: 'Stopped',
      text: 'Turn stopped by operator.',
    });
    this.settleWaiters(record, {
      ok: false,
      agentId,
      status: 'not_observed',
      detail: 'Turn stopped by operator',
    });
    this.onChange?.();
    return true;
  }

  removeAgent(agentId: string): boolean {
    const record = this.records.get(agentId);
    if (!record) return false;
    this.killProc(record);
    this.settleWaiters(record, {
      ok: false,
      agentId,
      status: 'not_observed',
      detail: 'Agent removed',
    });
    this.records.delete(agentId);
    this.onChange?.();
    return true;
  }

  /** Kill every running CLI child (server shutdown) so none are orphaned. */
  dispose() {
    for (const record of this.records.values()) {
      if (record.proc && record.proc.exitCode === null) {
        this.stoppedProcs.add(record.proc);
        record.proc.kill('SIGTERM');
      }
    }
  }

  private pushActivity(record: ManagedRecord, entry: ActivityEntry) {
    record.session.recentActivity = [...record.session.recentActivity, entry].slice(-40);
    record.session.updatedAt = entry.timestamp;
    this.onActivity?.(record.session.id, entry);
  }

  private runTurn(record: ManagedRecord, prompt: string, allowEdits = false) {
    const { provider, cwd, name } = record.session;
    const isFollowUp = record.turnCount > 0;
    record.turnCount += 1;
    let bin: string | null = null;
    let args: string[] = [];

    if (provider === 'claude') {
      bin = getClaudeBin();
      const modelArgs = record.requestedModel ? ['--model', record.requestedModel] : [];
      const claudeSupportsEffort =
        !record.requestedModel || !/^claude-haiku-4-5/i.test(record.requestedModel);
      const effortArgs =
        record.requestedEffort && claudeSupportsEffort
          ? ['--effort', record.requestedEffort]
          : [];
      const permArgs = record.autoMode
        ? ['--permission-mode', 'auto']
        : allowEdits
          ? ['--permission-mode', 'acceptEdits']
          : [];
      if (isFollowUp && record.cliSessionId) {
        args = [
          '--resume',
          record.cliSessionId,
          ...modelArgs,
          ...effortArgs,
          ...permArgs,
          '-p',
          prompt,
          '--output-format',
          'text',
        ];
      } else {
        args = [
          '--session-id',
          record.cliSessionId || record.session.rawId,
          '--name',
          name,
          ...modelArgs,
          ...effortArgs,
          ...permArgs,
          '-p',
          prompt,
          '--output-format',
          'text',
        ];
      }
    } else if (provider === 'codex') {
      bin = getCodexCliBin();
      const modelArgs = record.requestedModel ? ['-m', record.requestedModel] : [];
      const effortArgs = record.requestedEffort
        ? ['-c', `model_reasoning_effort="${record.requestedEffort}"`]
        : [];
      const sandboxMode = allowEdits ? 'workspace-write' : 'read-only';
      // Auto mode: Codex reviews/approves command requests itself instead of prompting
      const autoArgs = record.autoMode ? ['--approve-for-me'] : [];
      if (isFollowUp && record.cliSessionId) {
        args = [
          'exec',
          'resume',
          record.cliSessionId,
          '--json',
          '--skip-git-repo-check',
          '-c',
          `sandbox_mode="${sandboxMode}"`,
          ...autoArgs,
          ...modelArgs,
          ...effortArgs,
          prompt,
        ];
      } else {
        args = [
          'exec',
          '--json',
          '--sandbox',
          sandboxMode,
          ...autoArgs,
          '--skip-git-repo-check',
          '-C',
          cwd,
          ...modelArgs,
          ...effortArgs,
          prompt,
        ];
      }
    } else {
      bin = getAgyBin();
      const agyModelAndEffortArgs = resolveAgyModelArgs(
        record.requestedModel,
        record.requestedEffort
      );
      const modeArgs = record.autoMode
        ? ['--mode', 'auto']
        : allowEdits
          ? ['--mode', 'accept-edits']
          : [];
      if (isFollowUp && record.cliSessionId) {
        args = [
          '--add-dir',
          cwd,
          '--conversation',
          record.cliSessionId,
          ...agyModelAndEffortArgs,
          ...modeArgs,
          '-p',
          prompt,
          '--output-format',
          'text',
        ];
      } else {
        args = [
          '--add-dir',
          cwd,
          ...agyModelAndEffortArgs,
          ...modeArgs,
          '-p',
          prompt,
          '--output-format',
          'text',
        ];
      }
    }

    if (!bin) {
      record.session.status = 'error';
      this.pushActivity(record, {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        kind: 'system',
        label: 'Error',
        text: `CLI binary for ${provider} is not installed.`,
      });
      this.settleWaiters(record, {
        ok: false,
        agentId: record.session.id,
        status: 'error',
        detail: `CLI binary for ${provider} is not installed.`,
      });
      this.onChange?.();
      return;
    }

    try {
      const child = spawn(bin, args, {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env },
      });
      record.proc = child;
      record.session.pid = child.pid;
      record.session.streamingText = '';
      let stdoutBuf = '';
      let stderrBuf = '';
      let codexStreamBuf = '';
      let lastStreamEmitMs = 0;
      let settled = false;
      let timedOut = false;
      const turnTimer = setTimeout(() => {
        timedOut = true;
        this.killProc(record);
      }, TURN_TIMEOUT_MS);
      turnTimer.unref();

      const emitStreamUpdate = (preview: string, force = false) => {
        const clean = preview.replace(/\r\n/g, '\n').trim();
        if (!clean) return;
        record.session.streamingText = clampMarkdown(clean, 12_000);
        record.session.lastMessage = truncate(clean, 220);
        const nowMs = Date.now();
        if (force || nowMs - lastStreamEmitMs >= 180) {
          lastStreamEmitMs = nowMs;
          record.session.updatedAt = new Date().toISOString();
          this.onChange?.();
        }
      };

      child.stdout.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        stdoutBuf = appendCapped(stdoutBuf, text);
        if (provider === 'codex') {
          const lines = stdoutBuf.split('\n');
          stdoutBuf = lines.pop() || '';
          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const ev = JSON.parse(line) as Record<string, unknown>;
              if (ev.type === 'thread.started' && typeof ev.thread_id === 'string') {
                record.cliSessionId = ev.thread_id;
              }
              if (ev.type === 'response.output_text.delta' && typeof ev.delta === 'string') {
                codexStreamBuf += ev.delta;
                emitStreamUpdate(codexStreamBuf);
              }
              const item = ev.item as Record<string, unknown> | undefined;
              if (
                (ev.type === 'item.updated' || ev.type === 'item.started') &&
                item?.type === 'agent_message' &&
                typeof item.text === 'string' &&
                item.text.trim()
              ) {
                codexStreamBuf = item.text;
                emitStreamUpdate(codexStreamBuf);
              } else if (
                ev.type === 'item.started' &&
                item?.type === 'command_execution' &&
                typeof item.command === 'string'
              ) {
                emitStreamUpdate(
                  codexStreamBuf
                    ? `${codexStreamBuf}\n\n_Running: \`${truncate(item.command, 100)}\`_`
                    : `_Running: \`${truncate(item.command, 100)}\`_`
                );
              } else if (
                ev.type === 'item.completed' &&
                item?.type === 'agent_message' &&
                typeof item.text === 'string'
              ) {
                codexStreamBuf = '';
                record.session.streamingText = undefined;
                record.session.lastMessage = truncate(item.text, 220);
                this.pushActivity(record, {
                  id: crypto.randomUUID(),
                  timestamp: new Date().toISOString(),
                  kind: 'assistant',
                  label: 'Codex',
                  text: clampMarkdown(item.text),
                });
                this.onChange?.();
              }
            } catch {
              // ignore non-json lines
            }
          }
        } else {
          emitStreamUpdate(stdoutBuf);
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        stderrBuf = appendCapped(stderrBuf, chunk.toString('utf8'));
      });

      child.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(turnTimer);
        record.session.status = 'error';
        record.session.streamingText = undefined;
        if (record.proc === child) record.proc = null;
        this.settleWaiters(record, {
          ok: false,
          agentId: record.session.id,
          status: 'error',
          detail: truncate(err.message, 240),
        });
        this.pushActivity(record, {
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          kind: 'system',
          label: 'Spawn Error',
          text: truncate(err.message, 240),
        });
        this.onChange?.();
      });

      child.on('close', (code) => {
        clearTimeout(turnTimer);
        if (settled) return;
        settled = true;
        // A newer turn may already own record.proc; only clear our own handle.
        if (record.proc === child) record.proc = null;
        if (this.stoppedProcs.has(child) && !timedOut) {
          // Operator stop/remove/shutdown: stopAgent already set the state and settled waiters.
          return;
        }
        record.session.streamingText = undefined;
        const finalOut = stdoutBuf.trim();
        if (finalOut && provider !== 'codex') {
          record.session.lastMessage = truncate(finalOut, 220);
          this.pushActivity(record, {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            kind: 'assistant',
            label: provider === 'claude' ? 'Claude' : 'Gemini / Antigravity',
            text: clampMarkdown(finalOut),
          });
        }
        if (code === 0) {
          record.session.status = 'idle';
          const replyText = finalOut || record.session.lastMessage || '';
          const waiters = record.turnWaiters.splice(0);
          for (const w of waiters) {
            w({
              ok: true,
              agentId: record.session.id,
              status: replyText ? 'replied' : 'sent',
              reply: replyText || undefined,
              detail: 'Managed turn completed',
            });
          }
        } else {
          record.session.status = 'error';
          const errDetail = timedOut
            ? `Turn exceeded ${Math.round(TURN_TIMEOUT_MS / 60_000)} minutes and was stopped.`
            : truncate(stderrBuf || `Process exited with code ${code}`, 240);
          this.pushActivity(record, {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            kind: 'system',
            label: `Exit ${code}`,
            text: errDetail,
          });
          const waiters = record.turnWaiters.splice(0);
          for (const w of waiters) {
            w({
              ok: false,
              agentId: record.session.id,
              status: 'error',
              detail: errDetail,
            });
          }
        }
        this.onChange?.();
      });
    } catch (err) {
      record.session.status = 'error';
      this.pushActivity(record, {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        kind: 'system',
        label: 'Error',
        text: err instanceof Error ? truncate(err.message, 240) : 'Failed to start agent process',
      });
      this.settleWaiters(record, {
        ok: false,
        agentId: record.session.id,
        status: 'error',
        detail: err instanceof Error ? truncate(err.message, 240) : 'Failed to start agent process',
      });
      this.onChange?.();
    }
  }
}
