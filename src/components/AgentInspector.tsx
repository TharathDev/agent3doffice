import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  FolderGit2,
  Info,
  LogOut,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  ShieldAlert,
  Square,
  Terminal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { AgentSession, MeetingSession } from '../../shared/types';
import { PROVIDER_COLORS, STATUS_COLORS } from '../scene/roomLayout';
import { roomApi } from '../api/roomClient';
import { ChatMessageBody } from './ChatMessageBody';
import { AutoModeToggle, EditAccessToggle } from './EditAccessToggle';

interface AgentInspectorProps {
  agent: AgentSession;
  meeting: MeetingSession | null;
  expanded: boolean;
  onToggleExpand: () => void;
  onFocusAgent?: () => void;
  onNewAgent: () => void;
  onSaidBye?: (agent: AgentSession) => void;
  onClose: () => void;
  onToggleMeeting: (agentId: string) => void;
  onNotify: (level: 'info' | 'success' | 'warn' | 'error', text: string) => void;
}

function initialsOf(name: string): string {
  const clean = name.trim();
  if (!clean) return 'AI';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function shortPath(cwd: string): string {
  if (!cwd) return 'Unknown';
  return cwd.replace(/^\/Users\/[^/]+/, '~');
}

export const AgentInspector: React.FC<AgentInspectorProps> = ({
  agent,
  meeting,
  expanded,
  onToggleExpand,
  onFocusAgent,
  onNewAgent,
  onSaidBye,
  onClose,
  onToggleMeeting,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(agent.name);
  const [savingName, setSavingName] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sayingBye, setSayingBye] = useState(false);

  const handleSayBye = async () => {
    if (sayingBye) return;
    setSayingBye(true);
    try {
      const res = await roomApi.removeAgent(agent.id);
      if (res.ok) {
        onNotify('info', `Said bye to ${agent.name} — walking out of the office.`);
        onSaidBye?.(agent);
        onClose();
      } else {
        onNotify('warn', `Could not dismiss ${agent.name}`);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to dismiss agent');
    } finally {
      setSayingBye(false);
    }
  };

  const feedRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraftName(agent.name);
    setEditingName(false);
    // Focus the chat composer immediately when opening or switching to an agent conversation
    if (agent.canReceiveMessages) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [agent.id, agent.name, agent.canReceiveMessages]);

  // Smoothly keep the newest message / live thinking bubble scrolled into view
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [agent.recentActivity.length, agent.status, sending, expanded]);

  const handleSaveName = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (savingName) return;
    setSavingName(true);
    try {
      await roomApi.renameAgent(agent.id, draftName.trim());
      setEditingName(false);
      onNotify(
        'success',
        draftName.trim() ? `Renamed to "${draftName.trim()}"` : 'Reset to original session name'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to rename');
    } finally {
      setSavingName(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onNotify('warn', 'Could not copy message');
    }
  };

  const handleToggleEdits = async (next: boolean) => {
    try {
      const res = await roomApi.setAgentAllowEdits(agent.id, next);
      if (!res.ok) onNotify('warn', 'Could not change edit permission');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to change edit permission');
    }
  };

  const handleToggleAuto = async (next: boolean) => {
    try {
      const res = await roomApi.setAgentAutoMode(agent.id, next);
      if (!res.ok) onNotify('warn', 'Could not change auto mode');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to change auto mode');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = prompt.trim();
    if (!clean || sending) return;
    if (agent.zone === 'rest' && /^(bye|goodbye|bye\s*bye|see\s*ya)[!.?]*$/i.test(clean)) {
      setPrompt('');
      await handleSayBye();
      return;
    }
    if (!agent.canReceiveMessages) return;
    onFocusAgent?.();
    setSending(true);
    setPrompt('');
    try {
      const res = await roomApi.dispatch({
        agentId: agent.id,
        message: clean,
        expectReply: true,
        waitSeconds: 0, // Return immediately; live WS snapshot streams the response as soon as it finishes!
      });
      if (!res.ok) {
        setPrompt(clean);
        onNotify('warn', `${agent.name}: ${res.detail || res.status}`);
      }
    } catch (err) {
      setPrompt(clean);
      onNotify('error', err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  };

  const palette = PROVIDER_COLORS[agent.provider];
  const statusColor = STATUS_COLORS[agent.status] || '#71717a';
  const isWorking = agent.status === 'working' || sending;

  return (
    <aside
      className={`agent-chat-drawer ${expanded ? 'is-expanded' : ''}`}
      aria-label={`Conversation with ${agent.name}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Compact Conversation Header */}
      <div className="agent-chat-head">
        <div className="agent-chat-identity">
          <div className="agent-chat-avatar" style={{ borderColor: palette.primary }}>
            {initialsOf(agent.name)}
          </div>
          <div className="agent-chat-title-col">
            {editingName ? (
              <form onSubmit={handleSaveName} className="rename-inline-form">
                <input
                  type="text"
                  className="rename-input"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Display name…"
                  maxLength={32}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setDraftName(agent.name);
                      setEditingName(false);
                    }
                  }}
                />
                <button type="submit" className="icon-btn-sm" title="Save name" disabled={savingName}>
                  <Check size={13} />
                </button>
                <button
                  type="button"
                  className="icon-btn-sm"
                  title="Cancel"
                  onClick={() => {
                    setDraftName(agent.name);
                    setEditingName(false);
                  }}
                >
                  <X size={13} />
                </button>
              </form>
            ) : (
              <div className="agent-chat-name-row">
                <h2 className="agent-chat-name" title="Click to rename" onClick={() => setEditingName(true)}>
                  {agent.name}
                </h2>
                <button
                  type="button"
                  className="icon-btn-sm"
                  aria-label="Rename agent"
                  title="Rename"
                  onClick={() => setEditingName(true)}
                >
                  <Pencil size={11} />
                </button>
                <span className="pill mini">
                  <span className="dot" style={{ background: palette.primary }} />
                  {palette.label}
                </span>
                <span className="pill mini status-pill">
                  <span className="dot" style={{ background: statusColor }} />
                  {isWorking ? 'Working' : agent.status}
                </span>
              </div>
            )}
            <div className="agent-chat-sub">
              <span>{agent.role}</span>
              <span>·</span>
              <span className="mono">{agent.repoName || shortPath(agent.cwd)}</span>
              {agent.model && (
                <>
                  <span>·</span>
                  <span>{agent.model}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="agent-chat-head-actions">
          {agent.zone === 'rest' && (
            <button
              type="button"
              className="dock-mini-btn dock-bye-btn"
              disabled={sayingBye}
              title={`Say bye to ${agent.name} — waves goodbye and walks out of the office`}
              onClick={() => void handleSayBye()}
            >
              <LogOut size={12} /> {sayingBye ? 'Leaving…' : 'Say Bye'}
            </button>
          )}
          <button
            type="button"
            className="dock-mini-btn is-accent"
            title="Start a new agent session from the bottom Command Dock"
            onClick={onNewAgent}
          >
            <Plus size={12} /> New
          </button>
          <button
            type="button"
            className={`icon-btn ${showInfo ? 'is-active' : ''}`}
            title="Session details & workspace info"
            aria-label="Toggle session details"
            onClick={() => setShowInfo((v) => !v)}
          >
            <Info size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title={expanded ? 'Dock to side panel' : 'Expand focused reading view'}
            aria-label={expanded ? 'Collapse chat' : 'Expand chat'}
            onClick={onToggleExpand}
          >
            {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
          <button type="button" className="icon-btn" aria-label="Close chat" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Collapsible Session Info & Quick Actions */}
      {showInfo && (
        <div className="agent-info-drawer">
          <div className="meta-card">
            <div className="meta-row">
              <FolderGit2 size={13} />
              <span className="meta-label">Folder</span>
              <span className="meta-val mono" title={agent.cwd}>
                {shortPath(agent.cwd)}
              </span>
            </div>
            <div className="meta-row">
              <Cpu size={13} />
              <span className="meta-label">Model</span>
              <span className="meta-val">{agent.model || 'Default'}</span>
            </div>
            <div className="meta-row">
              <Terminal size={13} />
              <span className="meta-label">Session</span>
              <span className="meta-val mono">
                {agent.rawId.slice(0, 18)}
                {agent.pid ? ` · PID ${agent.pid}` : ''}
              </span>
            </div>
            {agent.messagingNote && (
              <div className="meta-row">
                {agent.canReceiveMessages ? (
                  <CheckCircle2 size={13} className="text-ok" />
                ) : (
                  <ShieldAlert size={13} className="text-warn" />
                )}
                <span className="meta-label">Comms</span>
                <span className="meta-val">{agent.messagingNote}</span>
              </div>
            )}
          </div>
          <div className="inspector-actions">
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => onToggleMeeting(agent.id)}
            >
              <Users size={13} />
              {meeting?.active ? 'Open Meeting Room' : 'Gather Meeting'}
            </button>
            {agent.isManaged && (
              <button
                type="button"
                className="btn btn-danger btn-xs"
                onClick={async () => {
                  await roomApi.removeAgent(agent.id);
                  onClose();
                  onNotify('info', `Removed ${agent.name}`);
                }}
              >
                <Trash2 size={13} /> Remove Session
              </button>
            )}
          </div>
        </div>
      )}

      {/* Chronological Claude Code / Codex Conversation Thread */}
      <div ref={feedRef} className="agent-chat-feed scroller">
        {agent.waitingFor && (
          <div className="alert-callout">
            <strong>Waiting for your input:</strong> {agent.waitingFor}
          </div>
        )}

        {agent.recentActivity.length === 0 ? (
          <div className="agent-chat-empty">
            <p>
              Ready to chat with <strong>{agent.name}</strong> ({agent.role}).
            </p>
            <span>
              {agent.currentTask
                ? `Current task: ${agent.currentTask}`
                : 'Send a prompt below to inspect files, run checks, or ask questions.'}
            </span>
          </div>
        ) : (
          agent.recentActivity.map((ev) => {
            const isUser = ev.kind === 'user';
            const isSystem = ev.kind === 'system' || ev.kind === 'tool';
            const timeStr = new Date(ev.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            if (isSystem) {
              return (
                <div key={ev.id} className="agent-chat-system-row">
                  <span className="agent-sys-badge">{ev.label}</span>
                  <span className="agent-sys-text">{ev.text}</span>
                  <time>{timeStr}</time>
                </div>
              );
            }

            if (isUser) {
              return (
                <article key={ev.id} className="agent-bubble is-user">
                  <div className="agent-bubble-head">
                    <strong>You</strong>
                    <time>{timeStr}</time>
                  </div>
                  <ChatMessageBody text={ev.text} />
                </article>
              );
            }

            return (
              <article key={ev.id} className="agent-bubble is-assistant">
                <div className="agent-bubble-head">
                  <span className="dot" style={{ background: palette.primary }} />
                  <strong>{agent.name}</strong>
                  <span className="agent-bubble-engine" style={{ color: palette.primary }}>
                    {ev.label || palette.label}
                  </span>
                  <time>{timeStr}</time>
                  <button
                    type="button"
                    className="copy-msg-btn"
                    title="Copy response Markdown"
                    onClick={() => void handleCopy(ev.id, ev.text)}
                  >
                    {copiedId === ev.id ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                </div>
                <ChatMessageBody text={ev.text} />
              </article>
            );
          })
        )}

        {/* Live Streaming Output Preview while Working */}
        {isWorking && agent.streamingText && (
          <article className="agent-bubble is-assistant is-streaming">
            <div className="agent-bubble-head">
              <span className="dot" style={{ background: palette.primary }} />
              <strong>{agent.name}</strong>
              <span className="agent-bubble-engine" style={{ color: palette.primary }}>
                {palette.label}
              </span>
              <span className="streaming-live-pill">Live</span>
            </div>
            <ChatMessageBody text={agent.streamingText} />
            <span className="streaming-cursor" aria-hidden="true" />
          </article>
        )}

        {/* Live Animated Thinking / Working Bubble */}
        {isWorking && (
          <div className="agent-thinking-card">
            <span className="typing-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>
              <strong>{agent.name}</strong> is reading &amp; working in{' '}
              <code>{agent.repoName || shortPath(agent.cwd)}</code>…
            </span>
            {agent.isManaged && (
              <button
                type="button"
                className="btn btn-warn btn-xs"
                onClick={async () => {
                  await roomApi.stopAgent(agent.id);
                  onNotify('info', `Stopped ${agent.name}`);
                }}
              >
                <Square size={11} /> Stop
              </button>
            )}
          </div>
        )}
      </div>

      {/* Focused Bottom Chat Composer */}
      <form className="agent-chat-composer" onSubmit={handleSend}>
        <textarea
          ref={inputRef}
          rows={2}
          value={prompt}
          onFocus={() => onFocusAgent?.()}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend(e);
            }
          }}
          placeholder={
            agent.canReceiveMessages
              ? `Reply to ${agent.name}… (Enter to send, Shift+Enter for newline)`
              : `${agent.name} is read-only from this external app`
          }
          disabled={!agent.canReceiveMessages || isWorking}
        />
        <div className="agent-composer-foot">
          {agent.isManaged && (
            <EditAccessToggle
              allowed={Boolean(agent.allowEdits)}
              onChange={(v) => void handleToggleEdits(v)}
              scope={agent.name}
            />
          )}
          {agent.isManaged && (
            <AutoModeToggle
              allowed={Boolean(agent.autoMode)}
              onChange={(v) => void handleToggleAuto(v)}
              scope={agent.name}
            />
          )}
          <span className="agent-composer-hint">
            {isWorking
              ? 'Response will appear live here as soon as the turn finishes.'
              : 'Full Markdown, tables, and code blocks supported.'}
          </span>
          <button
            type="submit"
            className="dock-send-btn"
            disabled={!agent.canReceiveMessages || isWorking || !prompt.trim()}
          >
            <ArrowUp size={15} />
            <span>Send</span>
          </button>
        </div>
      </form>
    </aside>
  );
};
