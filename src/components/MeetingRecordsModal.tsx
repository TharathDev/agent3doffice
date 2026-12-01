import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  FileText,
  FolderGit2,
  Loader2,
  MessageSquare,
  RotateCcw,
  Users,
} from 'lucide-react';
import type { MeetingSession } from '../../shared/types';
import { PROVIDER_COLORS } from '../scene/roomLayout';
import { ChatMessageBody } from './ChatMessageBody';
import { ModalDialog } from './ModalDialog';

interface MeetingRecordsModalProps {
  open: boolean;
  records: MeetingSession[];
  initialRecordId?: string | null;
  hasActiveMeeting?: boolean;
  resumingMeetingId?: string | null;
  onResumeMeeting?: (meetingId: string) => void;
  onClose: () => void;
}

function stripRoundPrefix(text: string): string {
  return text.replace(/^\s*\[Round(?:table)?\s*#\d+(?:\s+Dry-Run)?\]\s*/i, '');
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'AI';
}

export const MeetingRecordsModal: React.FC<MeetingRecordsModalProps> = ({
  open,
  records,
  initialRecordId,
  hasActiveMeeting = false,
  resumingMeetingId = null,
  onResumeMeeting,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<'chat' | 'notes'>('chat');

  useEffect(() => {
    if (!open || records.length === 0) return;
    if (initialRecordId && records.some((r) => r.id === initialRecordId)) {
      setSelectedId(initialRecordId);
      setViewTab('chat');
      return;
    }
    if (!selectedId || !records.some((r) => r.id === selectedId)) {
      setSelectedId(records[0].id);
    }
  }, [open, records, initialRecordId, selectedId]);

  const activeRecord = records.find((r) => r.id === selectedId) || records[0] || null;
  const isResumingThis = Boolean(activeRecord && resumingMeetingId === activeRecord.id);

  const knownMentionNames = useMemo(() => {
    if (!activeRecord) return ['GM'];
    const names = new Set<string>(['GM']);
    for (const p of activeRecord.participantSummary || []) {
      if (p.name) names.add(p.name);
    }
    for (const m of activeRecord.messages || []) {
      if (m.senderId !== 'system' && m.senderName) names.add(m.senderName);
    }
    return Array.from(names);
  }, [activeRecord]);

  const chatMessageCount = useMemo(() => {
    if (!activeRecord) return 0;
    return (activeRecord.messages || []).filter((m) => m.senderId !== 'system').length;
  }, [activeRecord]);

  return (
    <ModalDialog
      open={open}
      wide
      title="Meeting Chat History"
      subtitle="Concluded group meeting conversations — read full threads or gather participants back into the Meeting Room to follow up"
      onClose={onClose}
    >
      {records.length === 0 ? (
        <div className="empty-state">
          <p>No concluded meetings yet</p>
          <span>
            When you end a meeting, its full group conversation and conclusion summary are stored
            here and in the left sidebar.
          </span>
        </div>
      ) : (
        <div className="records-layout">
          {/* Left Meeting History List */}
          <div className="records-list scroller">
            {records.map((rec) => {
              const isSelected = rec.id === activeRecord?.id;
              const msgCount = (rec.messages || []).filter((m) => m.senderId !== 'system').length;
              return (
                <button
                  key={rec.id}
                  type="button"
                  className={`record-item ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    setSelectedId(rec.id);
                    setViewTab('chat');
                  }}
                >
                  <strong className="record-title">{rec.topic}</strong>
                  <div className="record-meta">
                    <span>{rec.repoName || 'workspace'}</span>
                    <span>·</span>
                    <span>{msgCount} msgs</span>
                    <span>·</span>
                    <span>
                      {rec.endedAt
                        ? new Date(rec.endedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Conversation Column (matching live Group Meeting Chat format) */}
          {activeRecord && (
            <div className="record-chat-shell">
              {/* Compact Header + Tabs */}
              <div className="record-chat-header">
                <div className="record-detail-top">
                  <div className="record-title-block">
                    <h2>{activeRecord.topic}</h2>
                    <div className="record-inline-facts">
                      <span>
                        <Clock size={11} />
                        {activeRecord.endedAt
                          ? new Date(activeRecord.endedAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : activeRecord.startedAt}
                      </span>
                      {activeRecord.repoName && (
                        <>
                          <span>·</span>
                          <span className="mono">
                            <FolderGit2 size={11} />
                            {activeRecord.repoName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="record-view-tabs" role="tablist" aria-label="Meeting record view">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewTab === 'chat'}
                      className={`record-view-tab ${viewTab === 'chat' ? 'is-active' : ''}`}
                      onClick={() => setViewTab('chat')}
                    >
                      <MessageSquare size={12} />
                      Conversation
                      <span>{chatMessageCount}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewTab === 'notes'}
                      className={`record-view-tab ${viewTab === 'notes' ? 'is-active' : ''}`}
                      onClick={() => setViewTab('notes')}
                    >
                      <FileText size={12} />
                      Conclusion
                    </button>
                  </div>
                </div>

                <div className="record-participants">
                  <Users size={11} />
                  <span className="pill mini">
                    <span className="dot" style={{ background: '#d4a146' }} />
                    GM (Host)
                  </span>
                  {(activeRecord.participantSummary || []).map((p, idx) => {
                    const pal = PROVIDER_COLORS[p.provider];
                    return (
                      <span key={`${p.name}-${idx}`} className="pill mini">
                        <span className="dot" style={{ background: pal.primary }} />
                        {p.name} · {p.role}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Primary Group Conversation Feed (identical ClawChat format) */}
              {viewTab === 'chat' ? (
                <div className="claw-chat-feed scroller" aria-label="Archived meeting conversation">
                  {activeRecord.messages.map((msg) => {
                    if (msg.senderId === 'system') {
                      return (
                        <div key={msg.id} className="chat-system-divider">
                          <span>{msg.content}</span>
                        </div>
                      );
                    }
                    if (msg.kind === 'pass') {
                      return (
                        <div key={msg.id} className="chat-pass-row">
                          <Check size={12} />
                          <strong>{msg.senderName}</strong>
                          <span>agreed with the discussion — no extra edits.</span>
                          <time>
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </time>
                        </div>
                      );
                    }

                    const isUser = msg.senderId === 'user';
                    const palette = msg.provider ? PROVIDER_COLORS[msg.provider] : null;
                    return (
                      <article
                        key={msg.id}
                        className={`claw-msg ${isUser ? 'is-gm' : 'is-agent'}`}
                      >
                        <div
                          className="chat-avatar"
                          style={
                            isUser
                              ? {
                                  background: '#d4a146',
                                  color: '#111112',
                                  borderColor: 'transparent',
                                }
                              : palette
                                ? {
                                    background: palette.primary,
                                    color: '#111112',
                                    borderColor: 'transparent',
                                  }
                                : undefined
                          }
                        >
                          {isUser ? 'GM' : initialsFor(msg.senderName)}
                        </div>
                        <div className="claw-msg-content">
                          <div className="claw-msg-head">
                            <strong className="claw-author">{msg.senderName}</strong>
                            {isUser && (
                              <span
                                className="claw-engine-tag"
                                style={{ background: '#d4a146', color: '#111112' }}
                              >
                                You
                              </span>
                            )}
                            {msg.role && <span className="claw-role-tag">{msg.role}</span>}
                            {palette && (
                              <span
                                className="claw-engine-tag"
                                style={{ background: palette.primary, color: '#111112' }}
                              >
                                {palette.label}
                              </span>
                            )}
                            {msg.round && <span className="claw-round-tag">R{msg.round}</span>}
                            {msg.executionStep && (
                              <span
                                className={`claw-exec-tag is-${msg.executionStep.status}`}
                              >
                                Step {msg.executionStep.index}/{msg.executionStep.total} ·{' '}
                                {msg.executionStep.status}
                              </span>
                            )}
                            {msg.deliveryStatus === 'dry_run' && (
                              <span className="pill mini muted-pill">dry-run</span>
                            )}
                            <time className="claw-time">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </time>
                          </div>
                          <div className="claw-msg-bubble">
                            <ChatMessageBody
                              text={stripRoundPrefix(msg.content)}
                              mentionNames={knownMentionNames}
                            />
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="record-notes-pane scroller">
                  <section className="record-section">
                    <h3 className="section-heading">Conclusion Summary</h3>
                    <div className="conclusion-box">
                      <ChatMessageBody
                        text={activeRecord.conclusion || 'No conclusion summary recorded.'}
                        mentionNames={knownMentionNames}
                      />
                    </div>
                  </section>
                  {activeRecord.noteFilePath && (
                    <div className="record-note-path mono">
                      <FileText size={12} />
                      Saved Markdown note: {activeRecord.noteFilePath.replace(/^.*\/data\//, 'data/')}
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Archived Banner with One-Click Gather & Resume */}
              {onResumeMeeting && (
                <div className="record-resume-bar">
                  <div className="record-resume-copy">
                    <strong>Ended meeting</strong>
                    <span>Gather participants back to the table to follow up with full context.</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={hasActiveMeeting || Boolean(resumingMeetingId)}
                    title={
                      hasActiveMeeting
                        ? 'End the current active meeting first before resuming another'
                        : 'Gather these participants back to the Meeting Room and continue chatting'
                    }
                    onClick={() => onResumeMeeting(activeRecord.id)}
                  >
                    {isResumingThis ? (
                      <Loader2 size={13} className="spin" />
                    ) : (
                      <RotateCcw size={13} />
                    )}
                    {isResumingThis ? 'Gathering…' : 'Gather & Resume Chat'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </ModalDialog>
  );
};
