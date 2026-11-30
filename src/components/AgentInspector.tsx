import React, { useEffect, useState } from 'react';
import {
  Send,
  X,
  FolderGit2,
  Cpu,
  Terminal,
  Users,
  ShieldAlert,
  CheckCircle2,
  Square,
  Trash2,
  Eye,
  Pencil,
  Check,
} from 'lucide-react';
import type { AgentSession, DispatchResult, MeetingSession } from '../../shared/types';
import { PROVIDER_COLORS, STATUS_COLORS } from '../scene/roomLayout';
import { roomApi } from '../api/roomClient';

interface AgentInspectorProps {
  agent: AgentSession;
  meeting: MeetingSession | null;
  onClose: () => void;
  onToggleMeeting: (agentId: string) => void;
  onNotify: (level: 'info' | 'success' | 'warn' | 'error', text: string) => void;
}

export const AgentInspector: React.FC<AgentInspectorProps> = ({
  agent,
  meeting,
  onClose,
  onToggleMeeting,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState('');
  const [dryRun, setDryRun] = useState(false);
  const [expectReply, setExpectReply] = useState(true);
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<DispatchResult | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(agent.name);
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    setDraftName(agent.name);
    setEditingName(false);
  }, [agent.id, agent.name]);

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

  const palette = PROVIDER_COLORS[agent.provider];
  const statusColor = STATUS_COLORS[agent.status] || '#64748b';

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || sending) return;
    setSending(true);
    setLastResult(null);
    try {
      const res = await roomApi.dispatch({
        agentId: agent.id,
        message: prompt.trim(),
        dryRun,
        expectReply,
        waitSeconds: expectReply && !dryRun ? 10 : 0,
      });
      setLastResult(res);
      if (res.ok) {
        onNotify('success', `${agent.name}: ${res.status} — ${res.detail || 'Dispatched'}`);
        if (!dryRun) setPrompt('');
      } else {
        onNotify('warn', `${agent.name}: ${res.status} — ${res.detail || 'Check policy'}`);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to dispatch');
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="inspector-drawer" aria-label="Selected Agent Inspector">
      <div className="inspector-header" style={{ borderLeft: `4px solid ${palette.primary}` }}>
        <div className="inspector-title-wrap">
          <div className="badge-row">
            <span className="pill" style={{ background: palette.dark, color: palette.primary, borderColor: palette.primary }}>
              {palette.label}
            </span>
            <span className="pill status-pill">
              <span className="dot" style={{ background: statusColor }} />
              {agent.status.toUpperCase()}
            </span>
            <span className="pill muted-pill">{agent.sourceLabel}</span>
          </div>
          {editingName ? (
            <form onSubmit={handleSaveName} className="rename-inline-form">
              <input
                type="text"
                className="rename-input"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Set display name (e.g. Cory, Ben)..."
                maxLength={32}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDraftName(agent.name);
                    setEditingName(false);
                  }
                }}
              />
              <button
                type="submit"
                className="icon-btn-sm"
                title="Save name"
                disabled={savingName}
              >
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
            <div className="inspector-name-row">
              <h2
                className="inspector-name"
                title="Click to set custom name"
                onClick={() => setEditingName(true)}
              >
                {agent.name}
              </h2>
              <button
                type="button"
                className="icon-btn-sm"
                aria-label="Set agent name"
                title="Set custom overhead name"
                onClick={() => setEditingName(true)}
              >
                <Pencil size={12} />
              </button>
            </div>
          )}
          <p className="inspector-role">
            {agent.role}
            {agent.originalName && <span className="orig-name"> · {agent.originalName}</span>}
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label="Close inspector" onClick={onClose}>
          <X size={18} />
        </button>
      </div>

      <div className="inspector-content scroller">
        {/* Quick Actions */}
        <div className="inspector-actions">
          <button
            type="button"
            className={`btn ${agent.inMeeting ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => onToggleMeeting(agent.id)}
          >
            <Users size={15} />
            {agent.inMeeting
              ? 'Return to Desk'
              : meeting?.active
                ? 'Pull into Meeting Room'
                : 'Start Meeting with Agent'}
          </button>

          {agent.isManaged && agent.status === 'working' && (
            <button
              type="button"
              className="btn btn-warn"
              onClick={async () => {
                await roomApi.stopAgent(agent.id);
                onNotify('info', `Stopped ${agent.name}`);
              }}
            >
              <Square size={14} /> Stop
            </button>
          )}
          {agent.isManaged && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await roomApi.removeAgent(agent.id);
                onClose();
                onNotify('info', `Removed managed agent ${agent.name}`);
              }}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {/* Metadata Grid */}
        <div className="meta-card">
          <div className="meta-row">
            <FolderGit2 size={14} />
            <span className="meta-label">Workspace</span>
            <span className="meta-val" title={agent.cwd}>
              {agent.cwd || 'Unknown'}
            </span>
          </div>
          <div className="meta-row">
            <Cpu size={14} />
            <span className="meta-label">Model</span>
            <span className="meta-val">{agent.model || 'Default'}</span>
          </div>
          <div className="meta-row">
            <Terminal size={14} />
            <span className="meta-label">Session</span>
            <span className="meta-val mono">
              {agent.rawId.slice(0, 18)}
              {agent.pid ? ` (PID ${agent.pid})` : ''}
            </span>
          </div>
          {agent.messagingNote && (
            <div className="meta-row">
              {agent.canReceiveMessages ? <CheckCircle2 size={14} className="text-ok" /> : <ShieldAlert size={14} className="text-warn" />}
              <span className="meta-label">Comms</span>
              <span className="meta-val">{agent.messagingNote}</span>
            </div>
          )}
        </div>

        {/* Current Working Task */}
        <section className="panel-section">
          <h3 className="section-heading">Active Task</h3>
          <div className="task-callout">{agent.currentTask || 'No active task reported'}</div>
          {agent.waitingFor && (
            <div className="alert-callout">
              Waiting for user: <strong>{agent.waitingFor}</strong>
            </div>
          )}
        </section>

        {/* Direct Prompt / Command */}
        <section className="panel-section">
          <h3 className="section-heading">Send Directive / Task to Live Session</h3>
          <form onSubmit={handleSend} className="dispatch-form">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={`Send a task, question, or scrum instruction to ${agent.name}...`}
              disabled={!agent.canReceiveMessages || sending}
            />
            <div className="dispatch-controls">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => setDryRun(e.target.checked)}
                />
                <span>Dry-run</span>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={expectReply}
                  onChange={(e) => setExpectReply(e.target.checked)}
                />
                <span>Wait for reply</span>
              </label>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!agent.canReceiveMessages || !prompt.trim() || sending}
              >
                {dryRun ? <Eye size={14} /> : <Send size={14} />}
                {sending ? 'Sending…' : dryRun ? 'Preview' : 'Send'}
              </button>
            </div>
          </form>

          {lastResult && (
            <div className={`dispatch-receipt ${lastResult.ok ? 'is-ok' : 'is-err'}`}>
              <div className="receipt-head">
                <strong>Status: {lastResult.status.toUpperCase()}</strong>
                {lastResult.msgId && <span className="mono">{lastResult.msgId.slice(0, 10)}</span>}
              </div>
              {lastResult.detail && <p className="receipt-detail">{lastResult.detail}</p>}
              {lastResult.reply && <pre className="receipt-reply scroller">{lastResult.reply}</pre>}
            </div>
          )}
        </section>

        {/* Live Activity / Transcript Feed */}
        <section className="panel-section">
          <h3 className="section-heading">
            Live Transcript Tail ({agent.recentActivity.length})
          </h3>
          {agent.recentActivity.length === 0 ? (
            <p className="empty-hint">No recent transcript entries available for this session.</p>
          ) : (
            <ul className="activity-feed">
              {[...agent.recentActivity].reverse().map((ev) => (
                <li key={ev.id} className={`activity-item kind-${ev.kind}`}>
                  <div className="activity-meta">
                    <span className="activity-label">{ev.label}</span>
                    <time>{new Date(ev.timestamp).toLocaleTimeString()}</time>
                  </div>
                  <p className="activity-text">{ev.text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
};
