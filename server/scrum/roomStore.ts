import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AgentSession,
  DiscoveryHealth,
  DispatchRequest,
  DispatchResult,
  MeetingMessage,
  MeetingMode,
  MeetingRoleSpec,
  MeetingSession,
  RoomSnapshot,
  SpawnAgentRequest,
  SprintTask,
  TaskStatus,
} from '../../shared/types.js';
import { discoverAllExternalSessions } from '../discovery/index.js';
import { dispatchToExternalAgent, waitForExternalReply } from '../orchestrator/dispatcher.js';
import { ManagedAgentPool } from '../orchestrator/managedAgents.js';
import { execFileAsync, repoNameFromPath, truncate } from '../discovery/helpers.js';
import { getClaudeBin } from '../discovery/claudeAdapter.js';
import { getCodexCliBin } from '../discovery/codexAdapter.js';
import { getAgyBin } from '../discovery/geminiAdapter.js';

interface PersistedState {
  meeting: MeetingSession | null;
  meetingHistory: MeetingSession[];
  tasks: SprintTask[];
  customRoles: Record<string, string>;
  customNames: Record<string, string>;
}

const DATA_DIR = process.env.AGENT_ROOMS_DATA_DIR
  ? path.resolve(process.env.AGENT_ROOMS_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'room-state.json');
const NOTES_DIR = path.join(DATA_DIR, 'meeting-notes');

export class MeetingAlreadyActiveError extends Error {
  constructor(topic: string) {
    super(
      `Meeting "${topic}" is still active. Mark the current meeting as ended before starting a new one.`
    );
    this.name = 'MeetingAlreadyActiveError';
  }
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'meeting'
  );
}

// ClawChat-inspired silence / pass token detection so agents don't flood with empty echoes
const PASS_EXACT_MARKERS = new Set(['[PASS]', 'PASS', '[SILENT]', 'SILENT', 'NO_REPLY', 'NO REPLY', 'AGREE']);
const CLAW_SILENT_RE = /clawchat\s*:\s*(?:no[-_ ]?reply|silent)(?![A-Za-z0-9_])/i;

function isPassOrSilentReply(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return true;
  if (CLAW_SILENT_RE.test(cleaned)) return true;
  if (cleaned.length <= 48 && PASS_EXACT_MARKERS.has(cleaned.replace(/[.!]+$/, '').toUpperCase())) {
    return true;
  }
  return false;
}

function extractMentionedAgents(text: string, agents: AgentSession[]): AgentSession[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const matched: AgentSession[] = [];
  for (const a of agents) {
    const token = `@${a.name.toLowerCase()}`;
    if (lower.includes(token)) {
      matched.push(a);
    }
  }
  return matched;
}

const PRESET_NAMES = [
  'Cory',
  'Ben',
  'Maya',
  'Luke',
  'Aria',
  'Noah',
  'Chloe',
  'Leo',
  'Zoe',
  'Sam',
  'Nora',
  'Kai',
  'Mina',
  'Evan',
  'Sora',
  'Toby',
  'Liam',
  'Iris',
  'Owen',
  'Ruby',
  'Max',
  'Jules',
  'Eli',
  'Hana',
];

const PRESET_ROLES = [
  'Backend Engineer',
  'Full-Stack Engineer',
  'Systems Engineer',
  'Frontend Engineer',
  'Platform Engineer',
  'API Architect',
  'Code Reviewer',
  'DevOps Engineer',
];

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickPresetName(agentId: string, usedNames: Set<string>): string {
  const start = stableHash(agentId) % PRESET_NAMES.length;
  for (let offset = 0; offset < PRESET_NAMES.length; offset++) {
    const candidate = PRESET_NAMES[(start + offset) % PRESET_NAMES.length];
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
  }
  const fallback = `${PRESET_NAMES[start]}-${(stableHash(agentId) % 90) + 10}`;
  usedNames.add(fallback);
  return fallback;
}

function pickPresetRole(agent: AgentSession): string {
  if (agent.role && !['Software Engineer', 'Codex Engineer', 'Antigravity / Gemini Agent'].includes(agent.role)) {
    return agent.role;
  }
  return PRESET_ROLES[stableHash(agent.id + ':role') % PRESET_ROLES.length];
}

export class RoomStore {
  private externalAgents: AgentSession[] = [];
  private health: DiscoveryHealth = {
    claude: { ok: true, count: 0, detail: 'Initializing…' },
    codex: { ok: true, count: 0, detail: 'Initializing…' },
    gemini: { ok: true, count: 0, detail: 'Initializing…' },
    lastScanAt: new Date().toISOString(),
  };

  private meeting: MeetingSession | null = null;
  private meetingHistory: MeetingSession[] = [];
  private tasks: SprintTask[] = [];
  private customRoles: Record<string, string> = {};
  private customNames: Record<string, string> = {};
  private pool: ManagedAgentPool;
  private listeners = new Set<(snapshot: RoomSnapshot) => void>();
  private messageListeners = new Set<(msg: MeetingMessage) => void>();
  private scanning = false;
  private meetingAbort: AbortController | null = null;
  private roundtableAbort: AbortController | null = null;

  constructor() {
    this.loadState();
    this.pool = new ManagedAgentPool({
      onChange: () => this.emitSnapshot(),
    });
  }

  subscribe(listener: (snapshot: RoomSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  subscribeMeetingMessages(listener: (msg: MeetingMessage) => void): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  private emitSnapshot() {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      fn(snap);
    }
  }

  private emitMeetingMessage(msg: MeetingMessage) {
    for (const fn of this.messageListeners) {
      fn(msg);
    }
  }

  private loadState() {
    try {
      if (fs.existsSync(STATE_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<PersistedState>;
        // Start without stale active meetings whose temporary specialist processes are no longer alive
        this.meeting = null;
        this.meetingHistory = Array.isArray(parsed.meetingHistory) ? parsed.meetingHistory : [];
        this.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
        this.customRoles = parsed.customRoles ?? {};
        this.customNames = parsed.customNames ?? {};
      }
    } catch {
      // start fresh on corrupt state
    }
  }

  private saveState() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const payload: PersistedState = {
        meeting: this.meeting,
        meetingHistory: this.meetingHistory.slice(0, 20),
        tasks: this.tasks,
        customRoles: this.customRoles,
        customNames: this.customNames,
      };
      fs.writeFileSync(STATE_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // ignore disk write failures
    }
  }

  async refreshDiscovery(): Promise<RoomSnapshot> {
    if (this.scanning) return this.getSnapshot();
    this.scanning = true;
    try {
      const { sessions, health } = await discoverAllExternalSessions();
      this.externalAgents = sessions;
      this.health = health;
      this.emitSnapshot();
      return this.getSnapshot();
    } finally {
      this.scanning = false;
    }
  }

  getAgents(): AgentSession[] {
    const activeParticipantSet = new Set(
      this.meeting?.active ? this.meeting.participantIds : []
    );
    const now = Date.now();
    const MAX_IDLE_HOURS = 4;
    const merged = [...this.pool.list(), ...this.externalAgents];
    const visible: AgentSession[] = [];
    const usedNames = new Set<string>(Object.values(this.customNames));

    for (const a of merged) {
      const updatedMs = new Date(a.updatedAt).getTime();
      const inactiveHours =
        Number.isFinite(updatedMs) && updatedMs > 0
          ? Math.max(0, (now - updatedMs) / (1000 * 60 * 60))
          : 999;
      const inMeeting = activeParticipantSet.has(a.id);
      const isActivelyWorking = a.status === 'working' || a.status === 'waiting';

      // Exclude inactive sessions older than 4 hours (unless actively working/waiting or in meeting)
      if (!isActivelyWorking && !inMeeting && inactiveHours > MAX_IDLE_HOURS) {
        continue;
      }

      // Active working sessions sit at PC chairs;
      // sessions stuck waiting / asking a question walk to the front near corner (`attention`) facing the user;
      // inactive sessions within the last 4 hours rest in the Rest Lounge.
      const zone: AgentSession['zone'] = inMeeting
        ? 'meeting'
        : a.status === 'waiting'
          ? 'attention'
          : a.status === 'working'
            ? 'desk'
            : 'rest';

      const customName = this.customNames[a.id];
      const displayName = customName
        ? customName
        : a.isManaged
          ? a.name
          : pickPresetName(a.id, usedNames);

      visible.push({
        ...a,
        name: displayName,
        originalName: displayName !== a.name ? a.name : undefined,
        role:
          this.customRoles[a.id] ||
          this.meeting?.roleAssignments?.[a.id] ||
          pickPresetRole(a),
        inMeeting,
        zone,
        inactiveHours: Math.round(inactiveHours * 100) / 100,
      });
    }

    return visible;
  }

  getAgent(agentId: string): AgentSession | undefined {
    return this.getAgents().find((a) => a.id === agentId);
  }

  getSnapshot(): RoomSnapshot {
    const agents = this.getAgents();
    const claudeCount = agents.filter((a) => a.provider === 'claude').length;
    const codexCount = agents.filter((a) => a.provider === 'codex').length;
    const geminiCount = agents.filter((a) => a.provider === 'gemini').length;
    return {
      agents,
      meeting: this.meeting,
      meetingHistory: this.meetingHistory,
      tasks: this.tasks,
      health: {
        ...this.health,
        claude: { ...this.health.claude, count: claudeCount },
        codex: { ...this.health.codex, count: codexCount },
        gemini: { ...this.health.gemini, count: geminiCount },
      },
    };
  }

  async dispatchMessage(req: DispatchRequest): Promise<DispatchResult> {
    const agent = this.getAgent(req.agentId);
    if (!agent) {
      return { ok: false, agentId: req.agentId, status: 'error', detail: 'Agent not found' };
    }
    if (agent.isManaged) {
      return this.pool.sendMessage(agent.id, req.message, req.dryRun);
    }
    const result = await dispatchToExternalAgent(agent, req);
    this.refreshDiscovery().catch(() => {});
    return result;
  }

  spawnManagedAgent(req: SpawnAgentRequest): AgentSession {
    const usedNames = new Set(this.getAgents().map((a) => a.name));
    const chosenName =
      req.name?.trim() || pickPresetName(`spawn:${req.provider}:${Date.now()}:${Math.random()}`, usedNames);
    const agent = this.pool.spawnAgent({ ...req, name: chosenName });
    this.customNames[agent.id] = chosenName;
    this.saveState();
    this.emitSnapshot();
    return agent;
  }

  async launchTerminalSession(req: SpawnAgentRequest): Promise<{ ok: boolean; detail: string }> {
    const cwd = req.cwd && fs.existsSync(req.cwd) ? req.cwd : process.cwd();
    const shQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
    const prompt = (req.prompt || '').trim();
    const name = (req.name || '').trim();

    let cmd = '';
    if (req.provider === 'claude') {
      const bin = getClaudeBin();
      const parts = [shQuote(bin)];
      if (name) parts.push('--name', shQuote(name));
      if (prompt) parts.push(shQuote(prompt));
      cmd = `cd ${shQuote(cwd)} && ${parts.join(' ')}`;
    } else if (req.provider === 'codex') {
      const bin = getCodexCliBin();
      const parts = [shQuote(bin), '-C', shQuote(cwd)];
      if (prompt) parts.push(shQuote(prompt));
      cmd = `cd ${shQuote(cwd)} && ${parts.join(' ')}`;
    } else {
      const bin = getAgyBin();
      if (!bin) {
        return { ok: false, detail: 'Antigravity CLI (`agy`) not found on this machine.' };
      }
      const parts = [shQuote(bin)];
      if (prompt) parts.push('-i', shQuote(prompt));
      cmd = `cd ${shQuote(cwd)} && ${parts.join(' ')}`;
    }

    if (process.platform !== 'darwin') {
      return { ok: false, detail: 'Interactive Terminal launch is currently supported on macOS.' };
    }

    // Open a clean new Terminal.app window running the interactive session
    const appleScript = `tell application "Terminal"\nactivate\ndo script ${JSON.stringify(cmd)}\nend tell`;
    try {
      await execFileAsync('osascript', ['-e', appleScript], { timeout: 8000 });
      // Schedule quick refresh so the new live session appears in the 3D room
      setTimeout(() => {
        this.refreshDiscovery().catch(() => {});
      }, 2500);
      return {
        ok: true,
        detail: `Opened interactive ${req.provider.toUpperCase()} session in Terminal (${path.basename(cwd)})`,
      };
    } catch (err) {
      return {
        ok: false,
        detail: err instanceof Error ? truncate(err.message, 180) : 'Failed to open Terminal',
      };
    }
  }

  renameAgent(agentId: string, name: string, role?: string): AgentSession | null {
    const trimmedName = name.trim();
    if (trimmedName) {
      this.customNames[agentId] = trimmedName;
    } else {
      delete this.customNames[agentId];
    }
    if (role !== undefined) {
      const trimmedRole = role.trim();
      if (trimmedRole) {
        this.customRoles[agentId] = trimmedRole;
      } else {
        delete this.customRoles[agentId];
      }
    }
    this.pool.renameAgent(agentId, trimmedName, role);
    this.saveState();
    this.emitSnapshot();
    return this.getAgent(agentId) ?? null;
  }

  stopManagedAgent(agentId: string): boolean {
    return this.pool.stopAgent(agentId);
  }

  removeManagedAgent(agentId: string): boolean {
    return this.pool.removeAgent(agentId);
  }

  // --- Meeting Room & Scrum Engine ---

  startMeeting(params: {
    mode: MeetingMode;
    topic: string;
    agenda?: string;
    cwd?: string;
    roles?: MeetingRoleSpec[];
    participantIds?: string[];
    roleAssignments?: Record<string, string>;
    autoStartRound?: boolean;
    dryRun?: boolean;
  }): MeetingSession {
    // Strictly allow only ONE active meeting at a time until the GM explicitly marks it ended
    if (this.meeting?.active) {
      throw new MeetingAlreadyActiveError(this.meeting.topic);
    }

    const now = new Date().toISOString();
    const roleAssignments = { ...(params.roleAssignments || {}) };
    const workdir = params.cwd && fs.existsSync(params.cwd) ? params.cwd : process.cwd();
    const repoName = repoNameFromPath(workdir);
    let validParticipants: string[] = [];

    if (Array.isArray(params.roles) && params.roles.length > 0) {
      // Spawn brand-new dedicated meeting specialist sessions for each selected role
      // so none of the user's active working sessions at PC desks are disturbed!
      const usedNames = new Set<string>(this.getAgents().map((a) => a.name));

      for (const spec of params.roles) {
        const cleanRole = (spec.role || 'Specialist').trim();
        const chosenName =
          spec.name?.trim() ||
          pickPresetName(`meeting:${spec.provider}:${cleanRole}:${crypto.randomUUID()}`, usedNames);
        usedNames.add(chosenName);

        const created = this.pool.createStandbyAgent({
          provider: spec.provider,
          name: chosenName,
          role: cleanRole,
          cwd: workdir,
          model: spec.model,
          effort: spec.effort,
          isMeetingOnly: true,
        });
        validParticipants.push(created.id);
        roleAssignments[created.id] = cleanRole;
      }
    } else {
      const agents = this.getAgents();
      validParticipants = (params.participantIds || []).filter((id) =>
        agents.some((a) => a.id === id)
      );
      for (const [aid, r] of Object.entries(roleAssignments)) {
        if (r.trim()) this.customRoles[aid] = r.trim();
      }
    }

    const modeTitle: Record<MeetingMode, string> = {
      scrum: 'Daily Scrum Standup',
      planning: 'Solution & Sprint Planning',
      review: 'Architecture & Design Review',
      broadcast: 'Team Discussion',
    };

    const spawnedAgents = this.getAgents().filter((a) => validParticipants.includes(a.id));
    const squadSummary = spawnedAgents
      .map((a) => `${a.name} (${roleAssignments[a.id] || a.role} · ${a.provider.toUpperCase()})`)
      .join(', ');

    const openingMsg: MeetingMessage = {
      id: crypto.randomUUID(),
      timestamp: now,
      senderId: 'system',
      senderName: 'Meeting Room',
      content: `${modeTitle[params.mode]} started with fresh specialist sessions: ${
        squadSummary || 'none'
      }.\nWorking Directory: ${workdir} (repo: ${repoName})\nTopic / Task: "${params.topic}"${
        params.agenda ? `\nContext: ${params.agenda}` : ''
      }`,
      deliveryStatus: 'local',
    };

    const participantSummary = spawnedAgents.map((a) => ({
      name: a.name,
      role: roleAssignments[a.id] || a.role,
      provider: a.provider,
    }));

    this.meetingAbort = new AbortController();
    this.meeting = {
      id: crypto.randomUUID(),
      active: true,
      mode: params.mode,
      topic: params.topic.trim() || 'Team Solution Meeting',
      agenda: (params.agenda || '').trim(),
      cwd: workdir,
      repoName,
      startedAt: now,
      participantIds: validParticipants,
      mutedIds: [],
      roleAssignments,
      participantSummary,
      messages: [openingMsg],
      roundCount: 0,
      roundtableRunning: false,
      activeSpeakerId: null,
      pendingReplies: [],
    };

    this.saveState();
    this.emitSnapshot();

    // If role-based squad meeting with autoStartRound enabled, kick off a 2-phase ClawChat-style
    // Roundtable (Round 1: Proposals -> Round 2: Cross-Critique & Corrections)
    if (
      Array.isArray(params.roles) &&
      params.roles.length > 0 &&
      params.autoStartRound !== false &&
      validParticipants.length > 0
    ) {
      const initialDirective = [
        `Task / Problem: ${this.meeting.topic}`,
        this.meeting.agenda ? `Requirements / Context: ${this.meeting.agenda}` : '',
        'Share your initial solution from your role. Be specific (schemas, APIs, UX flows, edge cases) and @mention teammates when your piece connects to theirs.',
      ]
        .filter(Boolean)
        .join('\n');

      void this.startMeetingRoundtable({
        message: initialDirective,
        targetIds: validParticipants,
        rounds: params.dryRun ? 1 : 2,
        dryRun: Boolean(params.dryRun),
      }).catch(() => {});
    }

    return this.meeting;
  }

  toggleMuteParticipant(agentId: string): MeetingSession | null {
    if (!this.meeting || !this.meeting.active) return null;
    const current = new Set(this.meeting.mutedIds || []);
    if (current.has(agentId)) {
      current.delete(agentId);
    } else {
      current.add(agentId);
    }
    this.meeting.mutedIds = Array.from(current);
    this.saveState();
    this.emitSnapshot();
    return this.meeting;
  }

  updateMeetingParticipants(participantIds: string[]): MeetingSession | null {
    if (!this.meeting || !this.meeting.active) return null;
    const agents = this.getAgents();
    const valid = Array.from(new Set(participantIds)).filter((id) =>
      agents.some((a) => a.id === id)
    );
    this.meeting.participantIds = valid;
    this.saveState();
    this.emitSnapshot();
    return this.meeting;
  }

  private buildSharedMeetingPrompt(
    target: AgentSession,
    directive: string,
    allAgents: AgentSession[],
    roundNumber?: number
  ): string {
    if (!this.meeting) return directive;

    const participantRoster = this.meeting.participantIds
      .map((pid) => {
        const a = allAgents.find((x) => x.id === pid);
        if (!a) return null;
        const r = this.meeting?.roleAssignments?.[pid] || a.role;
        const marker = pid === target.id ? ' [YOU]' : '';
        return `- ${a.name} (${a.provider.toUpperCase()} · ${r} · repo: ${a.repoName})${marker}`;
      })
      .filter(Boolean);

    // Include up to the last 12 substantive shared messages so every agent stays on the same page
    const recentThread: string[] = [];
    let charBudget = 5500;
    const candidates = this.meeting.messages.filter(
      (m) =>
        m.senderId !== 'system' &&
        m.deliveryStatus !== 'dry_run' &&
        m.deliveryStatus !== 'error' &&
        !m.content.startsWith('Directive delivered (') &&
        !m.content.startsWith('Preview prepared for ')
    );

    for (let i = candidates.length - 1; i >= 0 && recentThread.length < 12; i--) {
      const m = candidates[i];
      const tag =
        m.senderId === 'user'
          ? 'GM (User)'
          : `${m.senderName}${m.provider ? ` (${m.provider.toUpperCase()})` : ''}`;
      const line = `[${tag}]: ${truncate(m.content, 650)}`;
      if (charBudget - line.length < 0 && recentThread.length > 0) break;
      charBudget -= line.length;
      recentThread.unshift(line);
    }

    const assignedRole = this.meeting.roleAssignments?.[target.id] || target.role;
    const meetingCwd = this.meeting.cwd || target.cwd || process.cwd();
    const meetingRepo = this.meeting.repoName || repoNameFromPath(meetingCwd);
    const sections = [
      `[Group Meeting Chat — ${this.meeting.mode.toUpperCase()}${
        roundNumber ? ` · Round ${roundNumber}` : ''
      }]`,
      `Working Directory: ${meetingCwd} (repo: ${meetingRepo})`,
      `Topic: ${this.meeting.topic}`,
      this.meeting.agenda ? `Context: ${this.meeting.agenda}` : '',
      `You are @${target.name} (${assignedRole}).`,
      '',
      'People in this room:',
      '- @GM (Project Owner / Host)',
      ...participantRoster,
    ].filter((s) => s !== '');

    if (recentThread.length > 0) {
      sections.push('', 'Group Chat History:', ...recentThread);
    }

    sections.push(
      '',
      `Current Prompt for @${target.name}:`,
      directive,
      '',
      'Group Chat Rules (follow strictly):',
      '1. Talk naturally to teammates using @Name (e.g. @Cory, @Maya) when building on an idea, asking a question, or directly correcting a flaw/risk in what they proposed.',
      '2. Do NOT repeat what another teammate already said. Add new value from your role, challenge weak assumptions, or propose a concrete fix.',
      '3. Format cleanly for easy reading: short paragraphs or crisp bullet points, **bold** key decisions, and `code` for files/endpoints/tables. Keep it concise (under ~180 words unless giving a schema/plan).',
      '4. If you fully agree with the latest consensus and have nothing new to add or correct, reply with exactly: [PASS]'
    );

    return sections.join('\n');
  }

  private addPendingReply(agent: AgentSession, status: string) {
    if (!this.meeting) return;
    const list = this.meeting.pendingReplies ?? [];
    const filtered = list.filter((p) => p.agentId !== agent.id);
    filtered.push({
      agentId: agent.id,
      agentName: agent.name,
      provider: agent.provider,
      status,
      startedAt: new Date().toISOString(),
    });
    this.meeting.pendingReplies = filtered;
    this.emitSnapshot();
  }

  private removePendingReply(agentId: string) {
    if (!this.meeting || !this.meeting.pendingReplies) return;
    this.meeting.pendingReplies = this.meeting.pendingReplies.filter((p) => p.agentId !== agentId);
    this.emitSnapshot();
  }

  private watchBackgroundReply(
    meetingId: string,
    agent: AgentSession,
    assignedRole: string,
    msgId?: string,
    queuedItem?: string
  ) {
    if (!msgId || !this.meeting || this.meeting.id !== meetingId) return;
    const signal = this.meetingAbort?.signal;
    this.addPendingReply(agent, 'waiting for reply');

    waitForExternalReply(agent, {
      msgId,
      queuedItem,
      timeoutMs: 180_000,
      signal,
    })
      .then((res) => {
        if (!this.meeting || this.meeting.id !== meetingId) return;
        this.removePendingReply(agent.id);
        if (res.status === 'replied' && res.reply) {
          const replyMsg: MeetingMessage = {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            senderId: agent.id,
            senderName: agent.name,
            provider: agent.provider,
            role: assignedRole,
            content: res.reply,
            deliveryStatus: 'replied',
            detail: res.detail,
          };
          this.meeting.messages.push(replyMsg);
          this.emitMeetingMessage(replyMsg);
          this.saveState();
          this.emitSnapshot();
        }
      })
      .catch(() => {
        if (this.meeting?.id === meetingId) {
          this.removePendingReply(agent.id);
        }
      });
  }

  async broadcastToMeeting(params: {
    message: string;
    targetIds?: string[];
    dryRun?: boolean;
    expectReply?: boolean;
    createTasks?: boolean;
  }): Promise<{ message: MeetingMessage; dispatches: DispatchResult[] }> {
    if (!this.meeting || !this.meeting.active) {
      throw new Error('No active meeting in the conference room');
    }

    const meetingId = this.meeting.id;
    const targets =
      params.targetIds && params.targetIds.length > 0
        ? params.targetIds
        : this.meeting.participantIds;

    const userMsg: MeetingMessage = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      senderId: 'user',
      senderName: 'GM (You)',
      content: params.message,
      deliveryStatus: params.dryRun ? 'dry_run' : 'sent',
      detail: `${params.dryRun ? 'Dry-run preview' : 'Shared broadcast'} to ${targets.length} agent${
        targets.length === 1 ? '' : 's'
      }`,
    };
    this.meeting.messages.push(userMsg);
    this.emitMeetingMessage(userMsg);

    const agents = this.getAgents();

    const dispatches = await Promise.all(
      targets.map(async (targetId) => {
        const agent = agents.find((a) => a.id === targetId);
        if (!agent) {
          return {
            ok: false,
            agentId: targetId,
            status: 'error',
            detail: 'Agent not found',
          } satisfies DispatchResult;
        }
        const assignedRole = this.meeting?.roleAssignments?.[targetId] || agent.role;
        const composed = this.buildSharedMeetingPrompt(agent, params.message, agents);

        // For managed agents when watching replies, start the turn and collect reply asynchronously in background
        let res: DispatchResult;
        if (agent.isManaged && !params.dryRun && (params.expectReply ?? true)) {
          this.addPendingReply(agent, 'working');
          res = {
            ok: true,
            agentId: agent.id,
            status: 'working',
            detail: `Dispatched to managed ${agent.provider} session — watching for reply`,
          };
          void this.pool
            .sendMessageAndWait(agent.id, composed, {
              timeoutMs: 120_000,
              signal: this.meetingAbort?.signal,
            })
            .then((replyRes) => {
              if (!this.meeting || this.meeting.id !== meetingId) return;
              this.removePendingReply(agent.id);
              if (replyRes.reply) {
                const replyMsg: MeetingMessage = {
                  id: crypto.randomUUID(),
                  timestamp: new Date().toISOString(),
                  senderId: agent.id,
                  senderName: agent.name,
                  provider: agent.provider,
                  role: assignedRole,
                  content: replyRes.reply,
                  deliveryStatus: replyRes.status,
                  detail: replyRes.detail,
                };
                this.meeting.messages.push(replyMsg);
                this.emitMeetingMessage(replyMsg);
                this.saveState();
                this.emitSnapshot();
              }
            })
            .catch(() => {
              if (this.meeting?.id === meetingId) this.removePendingReply(agent.id);
            });
        } else {
          res = await this.dispatchMessage({
            agentId: targetId,
            message: composed,
            dryRun: params.dryRun,
            expectReply: params.expectReply ?? true,
            waitSeconds: params.expectReply && !params.dryRun ? 6 : 0,
          });
        }

        const needsBackgroundWatch =
          !params.dryRun &&
          (params.expectReply ?? true) &&
          !agent.isManaged &&
          res.ok &&
          res.status !== 'replied' &&
          Boolean(res.msgId);

        const statusMsg: MeetingMessage = {
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          senderId: agent.id,
          senderName: agent.name,
          provider: agent.provider,
          role: assignedRole,
          content: res.reply
            ? res.reply
            : params.dryRun
              ? `Shared-context preview prepared for ${agent.name} (${agent.sourceLabel}). ${res.detail || ''}`
              : res.ok
                ? needsBackgroundWatch
                  ? `Delivered (${res.status}) with shared meeting context — watching live for reply…`
                  : `Directive delivered (${res.status}). ${res.detail || ''}`
                : `Delivery issue (${res.status}): ${res.detail || 'Unknown error'}`,
          deliveryStatus: res.status,
          detail: res.detail,
        };

        this.meeting?.messages.push(statusMsg);
        this.emitMeetingMessage(statusMsg);

        if (needsBackgroundWatch) {
          this.watchBackgroundReply(meetingId, agent, assignedRole, res.msgId, res.queuedItem);
        }

        if (params.createTasks && !params.dryRun && res.ok) {
          this.createTask({
            title: `${this.meeting?.topic || 'Meeting'}: ${truncate(params.message, 60)}`,
            description: params.message,
            assigneeId: agent.id,
            priority: 'medium',
            status: 'in_progress',
          });
        }

        return res;
      })
    );

    this.saveState();
    this.emitSnapshot();
    return { message: userMsg, dispatches };
  }

  /**
   * Turn-by-turn Roundtable: agents speak one after another, each receiving the updated
   * shared thread containing what previous agents just replied!
   */
  async startMeetingRoundtable(params: {
    message?: string;
    targetIds?: string[];
    rounds?: number;
    dryRun?: boolean;
    createTasks?: boolean;
    perSpeakerTimeoutSec?: number;
  }): Promise<{ ok: boolean; started: boolean; round: number; detail: string }> {
    if (!this.meeting || !this.meeting.active) {
      throw new Error('No active meeting in the conference room');
    }
    if (this.meeting.roundtableRunning) {
      return {
        ok: false,
        started: false,
        round: this.meeting.roundCount || 0,
        detail: 'A live discussion round is already in progress.',
      };
    }

    const meetingId = this.meeting.id;
    const allAgents = this.getAgents();
    const mutedSet = new Set(this.meeting.mutedIds || []);
    const baseParticipants = (
      params.targetIds && params.targetIds.length > 0
        ? params.targetIds
        : this.meeting.participantIds
    ).filter((id) => !mutedSet.has(id));

    const seatedList = baseParticipants
      .map((id) => allAgents.find((a) => a.id === id))
      .filter((a): a is AgentSession => Boolean(a));

    if (seatedList.length === 0) {
      throw new Error('No unmuted participants seated in the meeting room');
    }

    const rawMessage = (params.message || '').trim();
    // ClawChat-style @mention routing: if GM explicitly @mentions specific teammate(s), address them directly!
    const explicitlyMentioned = extractMentionedAgents(rawMessage, seatedList);
    const targets =
      explicitlyMentioned.length > 0
        ? explicitlyMentioned.map((a) => a.id)
        : baseParticipants;

    const totalRounds =
      explicitlyMentioned.length > 0
        ? 1
        : Math.max(1, Math.min(3, params.rounds ?? 1));

    const startRoundNumber = (this.meeting.roundCount || 0) + 1;
    this.meeting.roundCount = startRoundNumber;

    const directive =
      rawMessage ||
      (startRoundNumber === 1
        ? `Share your proposal for "${this.meeting.topic}" from your role.`
        : 'Review what your teammates just proposed above: @mention anyone to correct flaws, resolve trade-offs, or refine the plan — or reply [PASS] if aligned.');

    const gmMsg: MeetingMessage = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      senderId: 'user',
      senderName: 'GM (You)',
      content: directive,
      mentions: explicitlyMentioned.map((a) => a.name),
      kind: 'chat',
      round: startRoundNumber,
      deliveryStatus: params.dryRun ? 'dry_run' : 'sent',
      detail:
        explicitlyMentioned.length > 0
          ? `Direct @mention to ${explicitlyMentioned.map((a) => '@' + a.name).join(', ')}`
          : `Round #${startRoundNumber}${totalRounds > 1 ? `–#${startRoundNumber + totalRounds - 1} (Propose → Critique)` : ''}`,
    };
    this.meeting.messages.push(gmMsg);
    this.emitMeetingMessage(gmMsg);

    const perSpeakerMs = Math.min(180, Math.max(15, params.perSpeakerTimeoutSec ?? 75)) * 1000;

    // Dry-run executes immediately so the GM sees the turn-by-turn plan cleanly
    if (params.dryRun) {
      for (const targetId of targets) {
        const agent = allAgents.find((a) => a.id === targetId);
        if (!agent) continue;
        const assignedRole = this.meeting.roleAssignments?.[targetId] || agent.role;
        const composed = this.buildSharedMeetingPrompt(agent, directive, allAgents, startRoundNumber);
        const res = await this.dispatchMessage({
          agentId: targetId,
          message: composed,
          dryRun: true,
          expectReply: true,
        });
        const previewMsg: MeetingMessage = {
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          senderId: agent.id,
          senderName: agent.name,
          provider: agent.provider,
          role: assignedRole,
          content: `[Round #${startRoundNumber} Dry-Run] @${agent.name} (${assignedRole}) would read the shared thread, propose ideas or @mention teammates to correct points, or reply [PASS].`,
          kind: 'proposal',
          round: startRoundNumber,
          deliveryStatus: 'dry_run',
          detail: res.detail,
        };
        this.meeting.messages.push(previewMsg);
        this.emitMeetingMessage(previewMsg);
      }
      this.saveState();
      this.emitSnapshot();
      return {
        ok: true,
        started: true,
        round: startRoundNumber,
        detail: `Dry-run round #${startRoundNumber} prepared for ${targets.length} speakers`,
      };
    }

    // Live multi-round ClawChat-style discussion (Propose -> Critique & Correct -> Converge)
    this.roundtableAbort = new AbortController();
    const signal = this.roundtableAbort.signal;
    this.meeting.roundtableRunning = true;
    this.saveState();
    this.emitSnapshot();

    void (async () => {
      try {
        for (let r = 0; r < totalRounds; r++) {
          if (signal.aborted || !this.meeting || this.meeting.id !== meetingId) break;
          const currentRound = startRoundNumber + r;
          this.meeting.roundCount = currentRound;

          let passCountThisRound = 0;
          const roundTargets = [...targets];
          const extraFollowUps: string[] = [];
          const spokeInRound = new Set<string>();

          for (let idx = 0; idx < roundTargets.length; idx++) {
            if (signal.aborted || !this.meeting || this.meeting.id !== meetingId) break;
            const targetId = roundTargets[idx];
            const currentMuted = new Set(this.meeting.mutedIds || []);
            if (currentMuted.has(targetId)) continue;

            const agents = this.getAgents();
            const agent = agents.find((a) => a.id === targetId);
            if (!agent) continue;

            spokeInRound.add(agent.id);
            const assignedRole = this.meeting.roleAssignments?.[targetId] || agent.role;
            this.meeting.activeSpeakerId = agent.id;
            this.addPendingReply(agent, `typing (round ${currentRound})`);
            this.emitSnapshot();

            const turnDirective =
              r > 0
                ? 'Cross-review round: read every teammate’s proposal in Group Chat History above. Directly @mention teammates to correct mistakes, flag integration gaps, or refine the design — or reply [PASS] if you fully agree.'
                : idx === 0
                  ? directive
                  : `${directive}\n\nBuild on or directly @mention teammates who just spoke above if you see a better approach or flaw to correct.`;

            const composed = this.buildSharedMeetingPrompt(
              agent,
              turnDirective,
              agents,
              currentRound
            );

            let finalRes: DispatchResult;
            if (agent.isManaged) {
              finalRes = await this.pool.sendMessageAndWait(agent.id, composed, {
                timeoutMs: perSpeakerMs,
                signal,
              });
            } else {
              const sentRes = await dispatchToExternalAgent(agent, {
                agentId: agent.id,
                message: composed,
                dryRun: false,
                expectReply: true,
                waitSeconds: 8,
              });
              if (
                sentRes.ok &&
                sentRes.status !== 'replied' &&
                sentRes.msgId &&
                (agent.provider === 'claude' || agent.provider === 'codex')
              ) {
                finalRes = await waitForExternalReply(agent, {
                  msgId: sentRes.msgId,
                  queuedItem: sentRes.queuedItem,
                  timeoutMs: perSpeakerMs,
                  signal,
                });
              } else {
                finalRes = sentRes;
              }
            }

            if (!this.meeting || this.meeting.id !== meetingId) break;
            this.removePendingReply(agent.id);

            const replyRaw = (finalRes.reply || '').trim();
            const passed = finalRes.ok && Boolean(replyRaw) && isPassOrSilentReply(replyRaw);

            if (passed) {
              passCountThisRound += 1;
              const passMsg: MeetingMessage = {
                id: crypto.randomUUID(),
                timestamp: new Date().toISOString(),
                senderId: agent.id,
                senderName: agent.name,
                provider: agent.provider,
                role: assignedRole,
                content: 'Agrees with current consensus — nothing further to add.',
                kind: 'pass',
                round: currentRound,
                deliveryStatus: 'replied',
              };
              this.meeting.messages.push(passMsg);
              this.emitMeetingMessage(passMsg);
            } else {
              const mentionedPeers = extractMentionedAgents(
                replyRaw,
                agents.filter((a) => this.meeting?.participantIds.includes(a.id) && a.id !== agent.id)
              );
              const speakerMsg: MeetingMessage = {
                id: crypto.randomUUID(),
                timestamp: new Date().toISOString(),
                senderId: agent.id,
                senderName: agent.name,
                provider: agent.provider,
                role: assignedRole,
                content: replyRaw
                  ? replyRaw
                  : finalRes.ok
                    ? `Still processing in ${agent.sourceLabel} (${finalRes.status}). ${finalRes.detail || ''}`
                    : `Could not complete turn (${finalRes.status}): ${finalRes.detail || 'Error'}`,
                mentions: mentionedPeers.map((m) => m.name),
                kind: r > 0 || mentionedPeers.length > 0 ? 'critique' : 'proposal',
                round: currentRound,
                deliveryStatus: finalRes.status,
                detail: finalRes.detail,
              };
              this.meeting.messages.push(speakerMsg);
              this.emitMeetingMessage(speakerMsg);

              // If an agent directly @mentioned a teammate who already spoke earlier in this single round,
              // allow 1 targeted response so the mentioned teammate can answer/correct back!
              if (totalRounds === 1 && extraFollowUps.length < 2) {
                for (const peer of mentionedPeers) {
                  if (
                    spokeInRound.has(peer.id) &&
                    !extraFollowUps.includes(peer.id) &&
                    !currentMuted.has(peer.id)
                  ) {
                    extraFollowUps.push(peer.id);
                    roundTargets.push(peer.id);
                    break;
                  }
                }
              }

              if (params.createTasks && finalRes.ok && replyRaw) {
                this.createTask({
                  title: `${this.meeting.topic}: ${agent.name} (${assignedRole})`,
                  description: truncate(replyRaw, 260),
                  assigneeId: agent.id,
                  priority: 'medium',
                  status: 'in_progress',
                });
              }
            }

            this.saveState();
            this.emitSnapshot();
          }

          // Stop early if everyone passed (full consensus reached!)
          if (passCountThisRound >= targets.length) {
            break;
          }
        }
      } finally {
        if (this.meeting && this.meeting.id === meetingId) {
          this.meeting.roundtableRunning = false;
          this.meeting.activeSpeakerId = null;
          this.saveState();
          this.emitSnapshot();
        }
        this.roundtableAbort = null;
      }
    })();

    return {
      ok: true,
      started: true,
      round: startRoundNumber,
      detail: `Live discussion round #${startRoundNumber} started (${targets.length} speakers)`,
    };
  }

  stopMeetingRoundtable(): boolean {
    if (!this.roundtableAbort) return false;
    this.roundtableAbort.abort();
    this.roundtableAbort = null;
    if (this.meeting) {
      this.meeting.roundtableRunning = false;
      this.meeting.activeSpeakerId = null;
      this.meeting.pendingReplies = [];
      this.meeting.messages.push({
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        senderId: 'system',
        senderName: 'Room Coordinator',
        content: 'Roundtable paused by GM.',
        deliveryStatus: 'local',
      });
      this.saveState();
      this.emitSnapshot();
    }
    return true;
  }

  generateMeetingConclusionDraft(): string {
    if (!this.meeting) return '';
    const m = this.meeting;
    const agents = this.getAgents();
    const participants =
      m.participantSummary && m.participantSummary.length > 0
        ? m.participantSummary
        : m.participantIds
            .map((id) => agents.find((a) => a.id === id))
            .filter((a): a is AgentSession => Boolean(a))
            .map((a) => ({
              name: a.name,
              role: m.roleAssignments?.[a.id] || a.role,
              provider: a.provider,
            }));

    const substantive = m.messages.filter(
      (msg) =>
        msg.senderId !== 'system' &&
        msg.deliveryStatus !== 'dry_run' &&
        !msg.content.startsWith('Delivered (') &&
        !msg.content.startsWith('Directive delivered (') &&
        !msg.content.startsWith('Preview prepared for ') &&
        !msg.content.startsWith('[Roundtable #')
    );

    // Group latest contribution per specialist for a clean structured conclusion
    const latestByAgent = new Map<string, MeetingMessage>();
    const gmInputs: string[] = [];
    for (const msg of substantive) {
      if (msg.senderId === 'user') {
        gmInputs.push(truncate(msg.content, 220));
      } else {
        latestByAgent.set(msg.senderId, msg);
      }
    }

    const lines: string[] = [
      `Topic: ${m.topic}`,
      m.cwd ? `Working Directory: ${m.cwd} (${m.repoName || ''})` : '',
      `Participants: GM (Host)${
        participants.length > 0
          ? ', ' + participants.map((p) => `${p.name} (${p.role} · ${p.provider})`).join(', ')
          : ''
      }`,
      '',
    ].filter((l) => l !== '');

    if (gmInputs.length > 0) {
      lines.push('Key Questions / Directives:');
      for (const q of gmInputs.slice(-4)) {
        lines.push(`- ${q}`);
      }
      lines.push('');
    }

    if (latestByAgent.size > 0) {
      lines.push('Specialist Conclusions & Proposals:');
      for (const msg of latestByAgent.values()) {
        const roleTag = msg.role ? ` (${msg.role})` : '';
        lines.push(`- ${msg.senderName}${roleTag}: ${truncate(msg.content, 360)}`);
      }
    } else {
      lines.push('Conclusion:');
      lines.push(
        '- Meeting concluded by GM (no live model replies recorded in this session; add your final decisions here).'
      );
    }

    return lines.join('\n');
  }

  private writeMeetingNoteFile(ended: MeetingSession): string | undefined {
    try {
      fs.mkdirSync(NOTES_DIR, { recursive: true });
      const stamp = ended.endedAt
        ? ended.endedAt.slice(0, 16).replace(/[:T]/g, '-')
        : new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const fileName = `${stamp}_${slugify(ended.topic)}.md`;
      const fullPath = path.join(NOTES_DIR, fileName);

      const participants = ended.participantSummary || [];
      const mdLines: string[] = [
        `# Meeting Record: ${ended.topic}`,
        '',
        `- **Mode:** ${ended.mode.toUpperCase()}`,
        `- **Started:** ${ended.startedAt}`,
        `- **Ended:** ${ended.endedAt || new Date().toISOString()}`,
        ended.cwd ? `- **Working Directory:** \`${ended.cwd}\` (${ended.repoName || ''})` : '',
        `- **Participants:** GM (Host)${
          participants.length > 0
            ? ', ' + participants.map((p) => `${p.name} (${p.role} · ${p.provider})`).join(', ')
            : ''
        }`,
        '',
        '## Conclusion Summary',
        '',
        ended.conclusion || 'No conclusion summary recorded.',
        '',
        '## Full Discussion Transcript',
        '',
      ].filter((l) => l !== undefined);

      for (const msg of ended.messages) {
        const who = msg.role ? `${msg.senderName} (${msg.role})` : msg.senderName;
        mdLines.push(`### ${who} — ${msg.timestamp}`);
        mdLines.push('');
        mdLines.push(msg.content);
        mdLines.push('');
      }

      fs.writeFileSync(fullPath, mdLines.join('\n'), 'utf8');
      return fullPath;
    } catch {
      return undefined;
    }
  }

  endMeeting(opts?: { conclusion?: string }): MeetingSession | null {
    if (!this.meeting) return null;
    this.roundtableAbort?.abort();
    this.roundtableAbort = null;
    this.meetingAbort?.abort();
    this.meetingAbort = null;

    const finalConclusion =
      opts?.conclusion?.trim() || this.generateMeetingConclusionDraft();
    const endedAt = new Date().toISOString();

    const ended: MeetingSession = {
      ...this.meeting,
      active: false,
      roundtableRunning: false,
      activeSpeakerId: null,
      pendingReplies: [],
      conclusion: finalConclusion,
      endedAt,
    };
    ended.messages.push({
      id: crypto.randomUUID(),
      timestamp: endedAt,
      senderId: 'system',
      senderName: 'Meeting Room',
      content: 'Meeting marked as ended by GM. Conclusion saved to Meeting Records.',
      deliveryStatus: 'local',
    });

    const noteFilePath = this.writeMeetingNoteFile(ended);
    if (noteFilePath) {
      ended.noteFilePath = noteFilePath;
    }

    this.meetingHistory = [
      ended,
      ...this.meetingHistory.filter((m) => m.id !== ended.id),
    ].slice(0, 30);
    this.meeting = null;
    this.pool.removeMeetingOnlyAgents();
    this.saveState();
    this.emitSnapshot();
    return ended;
  }

  /**
   * Re-open a concluded meeting from history, re-gathering its participants to the
   * 3D Meeting Room table while preserving the full prior conversation transcript.
   */
  resumeMeeting(meetingId: string): MeetingSession {
    if (this.meeting?.active) {
      if (this.meeting.id === meetingId) {
        return this.meeting;
      }
      throw new MeetingAlreadyActiveError(this.meeting.topic);
    }

    const record = this.meetingHistory.find((m) => m.id === meetingId);
    if (!record) {
      throw new Error('Meeting record not found');
    }

    const now = new Date().toISOString();
    const workdir = record.cwd && fs.existsSync(record.cwd) ? record.cwd : process.cwd();
    const repoName = record.repoName || repoNameFromPath(workdir);
    const liveAgents = this.getAgents();

    const gatheredIds: string[] = [];
    const roleAssignments: Record<string, string> = {};
    const matchedKeys = new Set<string>();

    // 1. Re-seat any original participants whose sessions are still live in the room
    for (const pid of record.participantIds || []) {
      const existing = liveAgents.find((a) => a.id === pid);
      if (existing && !gatheredIds.includes(existing.id)) {
        const assignedRole = record.roleAssignments?.[pid] || existing.role;
        gatheredIds.push(existing.id);
        roleAssignments[existing.id] = assignedRole;
        matchedKeys.add(`${existing.provider}:${existing.name.toLowerCase()}`);
      }
    }

    // 2. Re-spawn fresh dedicated meeting specialists for any archived participants
    const summaryList = record.participantSummary || [];
    for (const p of summaryList) {
      const key = `${p.provider}:${p.name.toLowerCase()}`;
      if (matchedKeys.has(key)) continue;
      const created = this.pool.createStandbyAgent({
        provider: p.provider,
        name: p.name,
        role: p.role,
        cwd: workdir,
        isMeetingOnly: true,
      });
      gatheredIds.push(created.id);
      roleAssignments[created.id] = p.role;
      matchedKeys.add(key);
    }

    const finalAgents = this.getAgents().filter((a) => gatheredIds.includes(a.id));
    const finalSummary = finalAgents.map((a) => ({
      name: a.name,
      role: roleAssignments[a.id] || a.role,
      provider: a.provider,
    }));

    const resumeNotice: MeetingMessage = {
      id: crypto.randomUUID(),
      timestamp: now,
      senderId: 'system',
      senderName: 'Meeting Room',
      content: `Meeting resumed by GM — gathered ${
        finalSummary.length > 0
          ? finalSummary.map((p) => `${p.name} (${p.role})`).join(', ')
          : 'participants'
      } back to the Meeting Room for follow-up.`,
      deliveryStatus: 'local',
    };

    this.meetingAbort = new AbortController();
    this.meeting = {
      ...record,
      active: true,
      endedAt: undefined,
      cwd: workdir,
      repoName,
      participantIds: gatheredIds,
      mutedIds: [],
      roleAssignments,
      participantSummary: finalSummary.length > 0 ? finalSummary : record.participantSummary,
      messages: [...record.messages, resumeNotice],
      roundtableRunning: false,
      activeSpeakerId: null,
      pendingReplies: [],
    };

    // Remove temporarily from ended history while active so it appears once as Live
    this.meetingHistory = this.meetingHistory.filter((m) => m.id !== meetingId);
    this.saveState();
    this.emitSnapshot();
    return this.meeting;
  }

  // --- Sprint Task Board ---

  createTask(input: {
    title: string;
    description?: string;
    assigneeId?: string;
    priority?: 'low' | 'medium' | 'high';
    status?: TaskStatus;
  }): SprintTask {
    const now = new Date().toISOString();
    const assignee = input.assigneeId ? this.getAgent(input.assigneeId) : undefined;
    const task: SprintTask = {
      id: crypto.randomUUID(),
      title: input.title.trim(),
      description: (input.description || '').trim(),
      status: input.status || 'backlog',
      assigneeId: assignee?.id,
      assigneeName: assignee?.name,
      provider: assignee?.provider,
      priority: input.priority || 'medium',
      createdAt: now,
      updatedAt: now,
    };
    this.tasks = [task, ...this.tasks];
    this.saveState();
    this.emitSnapshot();
    return task;
  }

  updateTask(
    taskId: string,
    patch: Partial<Pick<SprintTask, 'title' | 'description' | 'status' | 'priority' | 'assigneeId'>>
  ): SprintTask | null {
    const idx = this.tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return null;
    const existing = this.tasks[idx];
    const assignee =
      patch.assigneeId !== undefined
        ? patch.assigneeId
          ? this.getAgent(patch.assigneeId)
          : undefined
        : undefined;

    const updated: SprintTask = {
      ...existing,
      ...patch,
      assigneeId: patch.assigneeId !== undefined ? assignee?.id : existing.assigneeId,
      assigneeName: patch.assigneeId !== undefined ? assignee?.name : existing.assigneeName,
      provider: patch.assigneeId !== undefined ? assignee?.provider : existing.provider,
      updatedAt: new Date().toISOString(),
    };
    this.tasks[idx] = updated;
    this.saveState();
    this.emitSnapshot();
    return updated;
  }

  deleteTask(taskId: string): boolean {
    const before = this.tasks.length;
    this.tasks = this.tasks.filter((t) => t.id !== taskId);
    if (this.tasks.length === before) return false;
    this.saveState();
    this.emitSnapshot();
    return true;
  }
}
