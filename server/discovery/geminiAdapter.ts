import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ActivityEntry, AgentSession, AgentSource, AgentStatus } from '../../shared/types.js';
import {
  execFileAsync,
  readFileTail,
  repoNameFromPath,
  resolveExecutable,
  safeIso,
  truncate,
} from './helpers.js';

const AGY_DATA_DIR =
  process.env.ANTIGRAVITY_APP_DATA_DIR || path.join(os.homedir(), '.gemini', 'antigravity');

export function getAgyBin(): string | null {
  return resolveExecutable([
    process.env.AGY_BIN || '',
    '~/.gemini/bin/agy',
    '~/.gemini/antigravity/bin/agy',
    '/usr/local/bin/agy',
    '/opt/homebrew/bin/agy',
  ]);
}

export function getGeminiCliBin(): string | null {
  return resolveExecutable([
    process.env.GEMINI_BIN || '',
    '/opt/homebrew/bin/gemini',
    '/usr/local/bin/gemini',
    '~/.local/bin/gemini',
  ]);
}

interface AgySummaryRow {
  conversation_id: string;
  title: string;
  preview: string;
  step_count: number;
  last_modified_time: string;
  workspace_uris: string;
  status: string;
  source: string;
  agent_name: string;
  parent_conversation_id: string;
  not_fully_idle: number;
  killed: number;
}

function parseWorkspaceUri(raw: string): string {
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && typeof arr[0] === 'string') {
      const uri = arr[0];
      if (uri.startsWith('file://')) {
        return decodeURIComponent(uri.replace(/^file:\/\//, ''));
      }
      return uri;
    }
  } catch {
    // ignore
  }
  return '';
}

function mapAgyStatus(status: string, notFullyIdle: number, lastModifiedIso: string): AgentStatus {
  const s = (status || '').toUpperCase();
  const ageMs = Date.now() - new Date(lastModifiedIso).getTime();
  if (s.includes('WAITING')) return 'waiting';
  if (s.includes('RUNNING') || (notFullyIdle === 1 && ageMs < 20 * 60 * 1000)) {
    return 'working';
  }
  if (s.includes('ERROR') || s.includes('FAILED')) return 'error';
  return 'idle';
}

function mapAgySource(sourceField: string): { source: AgentSource; label: string } {
  const s = (sourceField || '').toLowerCase();
  if (s.includes('cli') || s.includes('terminal')) {
    return { source: 'terminal', label: 'Antigravity CLI' };
  }
  if (s.includes('vscode')) {
    return { source: 'vscode', label: 'VS Code Extension' };
  }
  return { source: 'antigravity-app', label: 'Antigravity IDE' };
}

function parseAgyTranscript(conversationId: string): {
  currentTask: string;
  lastMessage: string;
  activity: ActivityEntry[];
} {
  const logPath = path.join(
    AGY_DATA_DIR,
    'brain',
    conversationId,
    '.system_generated',
    'logs',
    'transcript.jsonl'
  );
  const tail = readFileTail(logPath, 160 * 1024);
  if (!tail) {
    return { currentTask: '', lastMessage: '', activity: [] };
  }

  let currentTask = '';
  let lastMessage = '';
  const activity: ActivityEntry[] = [];

  for (const line of tail.split('\n')) {
    if (!line.trim()) continue;
    let ev: Record<string, unknown>;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }

    const ts = safeIso(
      typeof ev.timestamp === 'string'
        ? ev.timestamp
        : typeof ev.createdAt === 'string'
          ? ev.createdAt
          : undefined
    );
    const role = String(ev.role || ev.type || '').toLowerCase();
    const textCandidate =
      typeof ev.text === 'string'
        ? ev.text
        : typeof ev.content === 'string'
          ? ev.content
          : typeof ev.summary === 'string'
            ? ev.summary
            : typeof ev.message === 'string'
              ? ev.message
              : '';

    if (!textCandidate.trim()) continue;

    if (role.includes('user')) {
      currentTask = truncate(textCandidate, 180);
      activity.push({
        id: `gu-${activity.length}`,
        timestamp: ts,
        kind: 'user',
        label: 'Prompt',
        text: truncate(textCandidate, 260),
      });
    } else if (role.includes('tool')) {
      lastMessage = truncate(textCandidate, 200);
      activity.push({
        id: `gt-${activity.length}`,
        timestamp: ts,
        kind: 'tool',
        label: 'Tool',
        text: truncate(textCandidate, 220),
      });
    } else if (role.includes('assistant') || role.includes('model') || role.includes('agent')) {
      lastMessage = truncate(textCandidate, 220);
      activity.push({
        id: `ga-${activity.length}`,
        timestamp: ts,
        kind: 'assistant',
        label: 'Gemini / Antigravity',
        text: truncate(textCandidate, 280),
      });
    }
  }

  return { currentTask, lastMessage, activity: activity.slice(-14) };
}

async function detectTerminalGeminiProcesses(): Promise<AgentSession[]> {
  try {
    const { stdout } = await execFileAsync('ps', ['-axo', 'pid,etime,command'], { timeout: 2000 });
    const found: AgentSession[] = [];
    for (const line of stdout.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const match = trimmed.match(/^(\d+)\s+(\S+)\s+(.+)$/);
      if (!match) continue;
      const pid = Number(match[1]);
      const cmd = match[3];
      // Detect standalone gemini-cli terminal sessions (exclude Antigravity app, hub daemon, and internal helpers)
      if (
        /(^|\/)gemini(\s|$)/.test(cmd) &&
        !cmd.includes('Antigravity.app') &&
        !cmd.includes('.gemini/antigravity') &&
        !cmd.includes('--hub') &&
        !cmd.includes('language_server') &&
        !cmd.includes('node_modules')
      ) {
        found.push({
          id: `gemini:pid-${pid}`,
          rawId: String(pid),
          provider: 'gemini',
          name: `Gemini CLI (${pid})`,
          role: 'Gemini Terminal Agent',
          status: 'working',
          source: 'terminal',
          sourceLabel: 'Terminal CLI',
          cwd: '',
          repoName: 'terminal',
          model: 'Gemini CLI',
          pid,
          updatedAt: new Date().toISOString(),
          currentTask: truncate(cmd, 140),
          canReceiveMessages: false,
          messagingNote: 'Observed external Gemini terminal process',
          isLiveProcess: true,
          isManaged: false,
          inMeeting: false,
          zone: 'desk',
          inactiveHours: 0,
          recentActivity: [],
        });
      }
    }
    return found;
  } catch {
    return [];
  }
}

export async function discoverGeminiSessions(): Promise<{
  sessions: AgentSession[];
  ok: boolean;
  detail: string;
}> {
  const dbPath = path.join(AGY_DATA_DIR, 'conversation_summaries.db');
  const sessions: AgentSession[] = [];
  const agyBin = getAgyBin();

  if (fs.existsSync(dbPath)) {
    let db: DatabaseSync | null = null;
    try {
      db = new DatabaseSync(dbPath, { readOnly: true });
      const rows = db
        .prepare(
          `SELECT conversation_id, title, preview, step_count, last_modified_time, workspace_uris,
                  status, source, agent_name, parent_conversation_id, not_fully_idle, killed
           FROM conversation_summaries
           WHERE killed = 0 AND (parent_conversation_id = '' OR parent_conversation_id IS NULL)
           ORDER BY last_modified_time DESC
           LIMIT 10`
        )
        .all() as unknown as AgySummaryRow[];

      const now = Date.now();
      const recentCutoffMs = 4 * 60 * 60 * 1000; // Only include inactive sessions within last 4 hours

      for (const row of rows) {
        const updatedIso = safeIso(row.last_modified_time);
        const status = mapAgyStatus(row.status, row.not_fully_idle, updatedIso);
        const isRecent = now - new Date(updatedIso).getTime() < recentCutoffMs;
        if (!isRecent && status !== 'working') continue;
        if (!row.title && !row.preview && status !== 'working') continue;

        const cwd = parseWorkspaceUri(row.workspace_uris);
        const { source, label } = mapAgySource(row.source);
        const transcript = parseAgyTranscript(row.conversation_id);
        const name =
          (row.title || row.agent_name || '').trim() ||
          truncate(row.preview || '', 36) ||
          `antigravity-${row.conversation_id.slice(0, 6)}`;

        const isCurrentConv = row.conversation_id === process.env.ANTIGRAVITY_CONVERSATION_ID;
        const isLive = status === 'working' || isCurrentConv || now - new Date(updatedIso).getTime() < 2 * 60 * 60 * 1000;

        sessions.push({
          id: `gemini:${row.conversation_id}`,
          rawId: row.conversation_id,
          provider: 'gemini',
          name: truncate(name, 44),
          role: isCurrentConv ? 'Lead Architect (This Session)' : 'Antigravity / Gemini Agent',
          status,
          source,
          sourceLabel: label,
          cwd,
          repoName: repoNameFromPath(cwd),
          model: 'Gemini / Antigravity',
          updatedAt: updatedIso,
          currentTask:
            transcript.currentTask ||
            truncate(row.title || row.preview || `Active in ${repoNameFromPath(cwd)}`, 180),
          lastMessage: transcript.lastMessage || (row.preview ? truncate(row.preview, 220) : undefined),
          canReceiveMessages: Boolean(agyBin),
          messagingNote: agyBin
            ? 'Dispatchable via `agy --conversation <id> -p`'
            : 'Read-only monitoring (agy CLI not found)',
          isLiveProcess: isLive,
          isManaged: false,
          inMeeting: false,
          zone: 'desk',
          inactiveHours: 0,
          recentActivity:
            transcript.activity.length > 0
              ? transcript.activity
              : row.preview
                ? [
                    {
                      id: `preview-${row.conversation_id}`,
                      timestamp: updatedIso,
                      kind: 'assistant',
                      label: `Step ${row.step_count}`,
                      text: truncate(row.preview, 260),
                    },
                  ]
                : [],
        });
      }
    } catch (err) {
      return {
        sessions: [],
        ok: false,
        detail: err instanceof Error ? truncate(err.message, 120) : 'Failed to read Antigravity DB',
      };
    } finally {
      try {
        db?.close();
      } catch {
        // ignore
      }
    }
  }

  const terminalGemini = await detectTerminalGeminiProcesses();
  sessions.push(...terminalGemini);

  return {
    sessions,
    ok: true,
    detail: `${sessions.length} Gemini / Antigravity session${sessions.length === 1 ? '' : 's'} tracked`,
  };
}
