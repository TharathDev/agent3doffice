export type AgentProvider = 'claude' | 'codex' | 'gemini';

export type AgentStatus =
  | 'working'
  | 'waiting'
  | 'idle'
  | 'offline'
  | 'error';

export type AgentSource =
  | 'vscode'
  | 'terminal'
  | 'claude-app'
  | 'codex-app'
  | 'antigravity-app'
  | 'sdk'
  | 'managed';

export interface ActivityEntry {
  id: string;
  timestamp: string;
  kind: 'user' | 'assistant' | 'tool' | 'system' | 'meeting';
  label: string;
  text: string;
}

export interface AgentSession {
  /** Stable unified ID, e.g. "claude:<sessionId>", "codex:<threadId>", "gemini:<conversationId>" */
  id: string;
  rawId: string;
  provider: AgentProvider;
  /** Managed sessions only: whether this session may edit files without approval */
  allowEdits?: boolean;
  /** Managed sessions: auto permission mode (also runs commands without prompts) */
  autoMode?: boolean;
  name: string;
  originalName?: string;
  role: string;
  status: AgentStatus;
  waitingFor?: string;
  source: AgentSource;
  sourceLabel: string;
  cwd: string;
  repoName: string;
  model?: string;
  pid?: number;
  updatedAt: string;
  startedAt?: string;
  currentTask: string;
  lastMessage?: string;
  /** Partial live stdout/token preview while an agent turn is actively streaming */
  streamingText?: string;
  canReceiveMessages: boolean;
  messagingNote?: string;
  inboundPolicy?: string;
  isLiveProcess: boolean;
  isManaged: boolean;
  isMeetingOnly?: boolean;
  inMeeting: boolean;
  zone: 'desk' | 'meeting' | 'rest' | 'attention';
  handoffTargetId?: string;
  handoffLabel?: string;
  inactiveHours: number;
  recentActivity: ActivityEntry[];
}

export type ReasoningEffort = 'low' | 'medium' | 'high';

export interface MeetingRoleSpec {
  role: string;
  provider: AgentProvider;
  model?: string;
  effort?: ReasoningEffort;
  persona?: string;
  name?: string;
}

export type MeetingMode = 'scrum' | 'planning' | 'review' | 'broadcast';

export interface MeetingMessage {
  id: string;
  timestamp: string;
  senderId: string; // 'user' | 'system' | AgentSession['id']
  senderName: string;
  provider?: AgentProvider;
  role?: string;
  content: string;
  mentions?: string[];
  kind?: 'chat' | 'proposal' | 'critique' | 'pass' | 'execution' | 'system';
  round?: number;
  executionStep?: {
    index: number;
    total: number;
    status: ExecutionStepStatus;
  };
  deliveryStatus?:
    | 'local'
    | 'dry_run'
    | 'sent'
    | 'queued'
    | 'working'
    | 'replied'
    | 'policy_blocked'
    | 'not_observed'
    | 'error';
  detail?: string;
}

export interface PendingReplyInfo {
  agentId: string;
  agentName: string;
  provider: AgentProvider;
  status: string;
  startedAt: string;
}

export type ExecutionStepStatus = 'queued' | 'running' | 'done' | 'failed' | 'skipped';

export interface MeetingExecutionStep {
  agentId: string;
  agentName: string;
  role: string;
  provider: AgentProvider;
  order: number;
  status: ExecutionStepStatus;
  customPrompt?: string;
  startedAt?: string;
  completedAt?: string;
  summary?: string;
}

export interface MeetingPlannedAction {
  agentId: string;
  agentName: string;
  role: string;
  provider: AgentProvider;
  order: number;
  summary: string;
  hasSpoken: boolean;
}

export interface MeetingExecutionState {
  running: boolean;
  startedAt: string;
  completedAt?: string;
  currentStepIndex: number;
  allowEdits: boolean;
  steps: MeetingExecutionStep[];
}

export interface MeetingSession {
  id: string;
  active: boolean;
  mode: MeetingMode;
  topic: string;
  agenda: string;
  cwd?: string;
  repoName?: string;
  startedAt: string;
  endedAt?: string;
  participantIds: string[];
  mutedIds?: string[];
  roleAssignments: Record<string, string>;
  messages: MeetingMessage[];
  roundCount?: number;
  roundtableRunning?: boolean;
  execution?: MeetingExecutionState | null;
  activeSpeakerId?: string | null;
  pendingReplies?: PendingReplyInfo[];
  conclusion?: string;
  noteFilePath?: string;
  participantSummary?: Array<{ name: string; role: string; provider: AgentProvider }>;
}

export type TaskStatus = 'backlog' | 'in_progress' | 'review' | 'done';

export interface SprintTask {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  assigneeId?: string;
  assigneeName?: string;
  provider?: AgentProvider;
  assigneeRole?: string;
  assigneeModel?: string;
  assigneeEffort?: ReasoningEffort;
  assigneePersona?: string;
  cwd?: string;
  running?: boolean;
  resultSummary?: string;
  revisionNotes?: string[];
  revisionCount?: number;
  runError?: string;
  priority: 'low' | 'medium' | 'high';
  createdAt: string;
  updatedAt: string;
}

export interface DiscoveryHealth {
  claude: { ok: boolean; count: number; detail: string };
  codex: { ok: boolean; count: number; detail: string };
  gemini: { ok: boolean; count: number; detail: string };
  lastScanAt: string;
}

export interface RoomSnapshot {
  agents: AgentSession[];
  meeting: MeetingSession | null;
  meetingHistory: MeetingSession[];
  tasks: SprintTask[];
  health: DiscoveryHealth;
  dismissedCount?: number;
}

export interface DispatchRequest {
  agentId: string;
  message: string;
  dryRun?: boolean;
  expectReply?: boolean;
  waitSeconds?: number;
}

export interface DispatchResult {
  ok: boolean;
  agentId: string;
  status:
    | 'dry_run'
    | 'sent'
    | 'queued'
    | 'working'
    | 'replied'
    | 'policy_blocked'
    | 'not_observed'
    | 'error';
  reply?: string;
  msgId?: string;
  queuedItem?: string;
  detail?: string;
  inboundPolicy?: unknown;
}

export interface SpawnAgentRequest {
  provider: AgentProvider;
  name: string;
  role: string;
  cwd: string;
  prompt: string;
  model?: string;
  effort?: ReasoningEffort;
  persona?: string;
  launchMode?: 'managed' | 'terminal';
  /** Let this session edit files without approval prompts (default off) */
  allowEdits?: boolean;
  /** Auto permission mode (Claude auto / Codex --approve-for-me / Agy --mode auto): also runs commands */
  autoMode?: boolean;
}

export interface ProviderModelOption {
  /** Exact CLI model ID/slug passed to --model / -m */
  id: string;
  /** Human-friendly display name from the provider catalog */
  label: string;
  /** Whether the CLI accepts --effort / model_reasoning_effort for this model */
  supportsEffort: boolean;
  /** Optional group marker ('main' | 'more') */
  section?: 'main' | 'more';
}

export type ProviderCliHealthState = 'ready' | 'needs_auth' | 'broken' | 'not_installed';

export interface ProviderCliStatus {
  provider: AgentProvider;
  label: string;
  installed: boolean;
  runnable: boolean;
  ready: boolean;
  binaryPath: string | null;
  version: string | null;
  status: ProviderCliHealthState;
  detail: string;
  installHint: string;
}

export interface ProviderHealthReport {
  ok: boolean;
  allReady: boolean;
  readyCount: number;
  installedCount: number;
  totalCount: number;
  providers: Record<AgentProvider, ProviderCliStatus>;
  checkedAt: string;
}

export interface ProviderModelCatalog {
  claude: ProviderModelOption[];
  codex: ProviderModelOption[];
  gemini: ProviderModelOption[];
  cliStatus: Record<AgentProvider, ProviderCliStatus>;
  sources: Record<AgentProvider, string>;
  refreshedAt: string;
}

export type ServerWsEvent =
  | { type: 'snapshot'; payload: RoomSnapshot }
  | { type: 'meeting:message'; payload: MeetingMessage }
  | { type: 'agent:output'; payload: { agentId: string; entry: ActivityEntry } }
  | { type: 'toast'; payload: { level: 'info' | 'success' | 'warn' | 'error'; text: string } };
