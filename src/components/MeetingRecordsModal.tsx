import React, { useEffect, useState } from 'react';
import { FileText, FolderGit2, Users, Clock, RotateCcw, Loader2 } from 'lucide-react';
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

  useEffect(() => {
    if (!open || records.length === 0) return;
    if (initialRecordId && records.some((r) => r.id === initialRecordId)) {
      setSelectedId(initialRecordId);
      return;
    }
    if (!selectedId || !records.some((r) => r.id === selectedId)) {
      setSelectedId(records[0].id);
    }
  }, [open, records, initialRecordId, selectedId]);

  const activeRecord = records.find((r) => r.id === selectedId) || records[0] || null;
  const isResumingThis = Boolean(activeRecord && resumingMeetingId === activeRecord.id);

  return (
    <ModalDialog
      open={open}
      wide
      title="Meeting Chats & Conclusion Records"
      subtitle="Review full chat history from concluded meetings — gather participants back to the Meeting Room anytime to follow up"
      onClose={onClose}
    >
      {records.length === 0 ? (
        <div className="empty-state">
          <p>No concluded meetings yet</p>
          <span>
            When you mark a meeting as ended, its conclusion summary and full chat history will be
            saved here and in the left sidebar.
          </span>
        </div>
      ) : (
        <div className="records-layout">
          {/* Left Record List */}
          <div className="records-list scroller">
            {records.map((rec) => {
              const isSelected = rec.id === activeRecord?.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  className={`record-item ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelectedId(rec.id)}
                >
                  <strong className="record-title">{rec.topic}</strong>
                  <div className="record-meta">
                    <span>{rec.repoName || 'workspace'}</span>
                    <span>·</span>
                    <span>
                      {rec.endedAt
                        ? new Date(rec.endedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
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

          {/* Right Selected Record Detail */}
          {activeRecord && (
            <div className="record-detail scroller">
              <div className="record-detail-head">
                <div className="record-detail-top">
                  <h2>{activeRecord.topic}</h2>
                  {onResumeMeeting && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={hasActiveMeeting || Boolean(resumingMeetingId)}
                      title={
                        hasActiveMeeting
                          ? 'End the current active meeting first before resuming another'
                          : 'Gather these participants back to the Meeting Room and continue chatting with full history'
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
                  )}
                </div>

                <div className="record-facts">
                  <span>
                    <Clock size={12} />{' '}
                    {activeRecord.endedAt
                      ? new Date(activeRecord.endedAt).toLocaleString()
                      : activeRecord.startedAt}
                  </span>
                  {activeRecord.cwd && (
                    <span className="mono">
                      <FolderGit2 size={12} />{' '}
                      {activeRecord.cwd.replace(/^\/Users\/[^/]+/, '~')}
                    </span>
                  )}
                  {activeRecord.noteFilePath && (
                    <span className="mono">
                      <FileText size={12} />{' '}
                      {activeRecord.noteFilePath.replace(/^.*\/data\//, 'data/')}
                    </span>
                  )}
                </div>

                <div className="record-participants">
                  <Users size={12} />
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

              <section className="record-section">
                <h3 className="section-heading">Conclusion Summary</h3>
                <pre className="conclusion-box">{activeRecord.conclusion || 'No summary saved.'}</pre>
              </section>

              <details className="record-transcript-details" open>
                <summary>
                  Full Chat History ({activeRecord.messages.length} entries)
                </summary>
                <div className="record-transcript-list">
                  {activeRecord.messages.map((m) => (
                    <div key={m.id} className="record-transcript-msg">
                      <div className="record-msg-head">
                        <strong>
                          {m.senderName}
                          {m.role ? ` (${m.role})` : ''}
                        </strong>
                        <time>{new Date(m.timestamp).toLocaleTimeString()}</time>
                      </div>
                      <ChatMessageBody text={m.content} />
                    </div>
                  ))}
                </div>
              </details>
            </div>
          )}
        </div>
      )}
    </ModalDialog>
  );
};
