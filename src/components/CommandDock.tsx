import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Briefcase,
  Cpu,
  FolderGit2,
  MessageSquare,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { AgentProvider, AgentSession } from '../../shared/types';
import { PROVIDER_COLORS } from '../scene/roomLayout';
import { roomApi } from '../api/roomClient';

interface CommandDockProps {
  selectedAgent: AgentSession | null;
  hasRightDrawer?: boolean;
  defaultCwd: string;
  recentWorkspaces: string[];
  onAgentSpawned: (agent: AgentSession) => void;
  onOpenAgentChat: (agentId: string) => void;
  onClearSelection: () => void;
  onNotify: (level: 'info' | 'success' | 'warn' | 'error', text: string) => void;
}

const ROLE_OPTIONS = [
  'Backend',
  'Frontend',
  'Tech Lead',
  'DB Architect',
  'UI/UX Designer',
  'QA / Security',
  'DevOps',
  'Full-Stack',
];

const MODEL_PRESETS: Record<AgentProvider, Array<{ value: string; label: string }>> = {
  claude: [
    { value: '', label: 'Default Model' },
    { value: 'sonnet', label: 'Claude Sonnet' },
    { value: 'opus', label: 'Claude Opus' },
    { value: 'haiku', label: 'Claude Haiku' },
  ],
  codex: [
    { value: '', label: 'Default Model' },
    { value: 'gpt-5-codex', label: 'GPT-5 Codex' },
    { value: 'o3', label: 'o3' },
    { value: 'o4-mini', label: 'o4-mini' },
  ],
  gemini: [
    { value: '', label: 'Default Model' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  ],
};

function shortRepoLabel(cwd: string): string {
  const parts = cwd.replace(/\/+$/, '').split('/').filter(Boolean);
  return parts[parts.length - 1] || cwd || '~';
}

export const CommandDock: React.FC<CommandDockProps> = ({
  selectedAgent,
  hasRightDrawer = false,
  defaultCwd,
  recentWorkspaces,
  onAgentSpawned,
  onOpenAgentChat,
  onClearSelection,
  onNotify,
}) => {
  const [mode, setMode] = useState<'new' | 'chat'>('new');
  const [provider, setProvider] = useState<AgentProvider>('claude');
  const [model, setModel] = useState('');
  const [role, setRole] = useState('Backend');
  const [cwd, setCwd] = useState(defaultCwd);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!cwd && defaultCwd) setCwd(defaultCwd);
  }, [defaultCwd, cwd]);

  // When an agent is selected (e.g. just launched or clicked), offer seamless chat continuity
  useEffect(() => {
    if (selectedAgent && selectedAgent.canReceiveMessages) {
      setMode('chat');
    } else if (!selectedAgent && mode === 'chat') {
      setMode('new');
    }
  }, [selectedAgent, mode]);

  const workspaceChoices = useMemo(() => {
    const set = new Set<string>(recentWorkspaces.filter(Boolean));
    if (defaultCwd) set.add(defaultCwd);
    if (cwd) set.add(cwd);
    return Array.from(set);
  }, [recentWorkspaces, defaultCwd, cwd]);

  const handleProviderChange = (next: AgentProvider) => {
    setProvider(next);
    setModel('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || busy) return;

    // Mode B: Continue chatting directly with the active selected agent
    if (mode === 'chat' && selectedAgent && selectedAgent.canReceiveMessages) {
      setBusy(true);
      try {
        const res = await roomApi.dispatch({
          agentId: selectedAgent.id,
          message: cleanPrompt,
          expectReply: true,
          waitSeconds: 8,
        });
        if (res.ok) {
          setPrompt('');
          onOpenAgentChat(selectedAgent.id);
          onNotify('success', `${selectedAgent.name}: ${res.status}`);
        } else {
          onNotify('warn', res.detail || `Could not message ${selectedAgent.name}`);
        }
      } catch (err) {
        onNotify('error', err instanceof Error ? err.message : 'Failed to send message');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Mode A: Spawn a brand-new specialist — door swings open and agent runs to a working desk!
    setBusy(true);
    try {
      const res = await roomApi.spawnAgent({
        provider,
        model: model.trim() || undefined,
        role,
        name: '',
        cwd: cwd || defaultCwd,
        prompt: cleanPrompt,
        launchMode: 'managed',
      });
      if (res.ok && res.agent) {
        setPrompt('');
        onAgentSpawned(res.agent);
        setMode('chat');
      } else {
        onNotify('warn', res.detail || 'Could not launch new agent session');
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to start new session');
    } finally {
      setBusy(false);
    }
  };

  const isChatMode = mode === 'chat' && Boolean(selectedAgent);
  const activePalette = selectedAgent
    ? PROVIDER_COLORS[selectedAgent.provider]
    : PROVIDER_COLORS[provider];

  return (
    <section
      className={`command-dock ${hasRightDrawer ? 'has-right-drawer' : ''}`}
      aria-label="Start New Agent Session or Chat"
    >
      {/* Top Compact Config / Mode Strip */}
      <div className="command-dock-bar">
        {isChatMode && selectedAgent ? (
          <>
            <div className="dock-chat-target">
              <span className="dot" style={{ background: activePalette.primary }} />
              <strong>{selectedAgent.name}</strong>
              <span className="dock-meta-pill">{selectedAgent.role}</span>
              <span className="dock-meta-pill">{activePalette.label}</span>
            </div>
            <div className="dock-mode-actions">
              <button
                type="button"
                className="dock-mini-btn"
                onClick={() => onOpenAgentChat(selectedAgent.id)}
              >
                <MessageSquare size={12} /> Transcript
              </button>
              <button
                type="button"
                className="dock-mini-btn is-accent"
                onClick={() => {
                  onClearSelection();
                  setMode('new');
                  window.setTimeout(() => inputRef.current?.focus(), 0);
                }}
              >
                <Plus size={12} /> New Agent
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Engine Selector Pills */}
            <div className="dock-provider-group" role="group" aria-label="Agent Engine">
              {(['claude', 'codex', 'gemini'] as AgentProvider[]).map((p) => {
                const pal = PROVIDER_COLORS[p];
                const active = provider === p;
                return (
                  <button
                    key={p}
                    type="button"
                    className={`dock-provider-pill ${active ? 'is-active' : ''}`}
                    style={
                      active
                        ? { borderColor: pal.primary, color: pal.primary, background: pal.dark }
                        : undefined
                    }
                    onClick={() => handleProviderChange(p)}
                  >
                    <span className="dot" style={{ background: pal.primary }} />
                    {pal.label}
                  </button>
                );
              })}
            </div>

            {/* Model Picker */}
            <label className="dock-select-chip" title="Select model">
              <Cpu size={12} />
              <select
                aria-label="Model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {MODEL_PRESETS[provider].map((m) => (
                  <option key={m.value || 'default'} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            {/* Role Picker */}
            <label className="dock-select-chip" title="Select specialist role">
              <Briefcase size={12} />
              <select
                aria-label="Role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            {/* Folder Picker */}
            <label className="dock-select-chip dock-folder-chip" title={cwd || defaultCwd}>
              <FolderGit2 size={12} />
              <select
                aria-label="Workspace Folder"
                value={cwd}
                onChange={(e) => setCwd(e.target.value)}
              >
                {workspaceChoices.map((dir) => (
                  <option key={dir} value={dir}>
                    {shortRepoLabel(dir)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>

      {/* Prompt Composer Row */}
      <form className="command-dock-form" onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          rows={1}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSubmit(e);
            }
          }}
          placeholder={
            isChatMode && selectedAgent
              ? `Chat with ${selectedAgent.name} (${selectedAgent.role})… Enter to send`
              : `Assign a task to spawn a new ${role} (${PROVIDER_COLORS[provider].label}) into the office…`
          }
          disabled={busy}
        />
        <button
          type="submit"
          className="dock-send-btn"
          disabled={busy || !prompt.trim()}
          title={isChatMode ? 'Send message' : 'Spawn agent & run to desk'}
        >
          {busy ? (
            <Sparkles size={15} className="spin" />
          ) : (
            <ArrowUp size={16} />
          )}
          <span>{busy ? 'Starting…' : isChatMode ? 'Send' : 'Run'}</span>
        </button>
      </form>
    </section>
  );
};
