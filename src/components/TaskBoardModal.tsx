import React, { useState } from 'react';
import { Plus, Trash2, Send, ArrowRight } from 'lucide-react';
import type { AgentSession, SprintTask, TaskStatus } from '../../shared/types';
import { PROVIDER_COLORS } from '../scene/roomLayout';
import { roomApi } from '../api/roomClient';
import { ModalDialog } from './ModalDialog';

interface TaskBoardModalProps {
  open: boolean;
  tasks: SprintTask[];
  agents: AgentSession[];
  onClose: () => void;
  onNotify: (level: 'info' | 'success' | 'warn' | 'error', text: string) => void;
}

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

export const TaskBoardModal: React.FC<TaskBoardModalProps> = ({
  open,
  tasks,
  agents,
  onClose,
  onNotify,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await roomApi.createTask({
      title: title.trim(),
      description: description.trim(),
      assigneeId: assigneeId || undefined,
      priority,
      status: 'backlog',
    });
    setTitle('');
    setDescription('');
    onNotify('success', 'Task added to Sprint Board');
  };

  const nextStatus = (s: TaskStatus): TaskStatus => {
    const order: TaskStatus[] = ['backlog', 'in_progress', 'review', 'done'];
    return order[(order.indexOf(s) + 1) % order.length];
  };

  const dispatchTask = async (task: SprintTask) => {
    if (!task.assigneeId) {
      onNotify('warn', 'Assign an agent to this task first.');
      return;
    }
    const res = await roomApi.dispatch({
      agentId: task.assigneeId,
      message: `Sprint Task Assigned: ${task.title}\n\n${task.description || 'Please work on this task and report progress.'}`,
      dryRun: false,
      expectReply: false,
    });
    if (res.ok) {
      await roomApi.updateTask(task.id, { status: 'in_progress' });
      onNotify('success', `Dispatched "${task.title}" to ${task.assigneeName} (${res.status})`);
    } else {
      onNotify('warn', `Could not dispatch: ${res.detail || res.status}`);
    }
  };

  return (
    <ModalDialog
      open={open}
      wide
      title="Sprint Task Board"
      subtitle="Organize development tasks and dispatch them straight to live Claude, Codex, or Gemini agents"
      onClose={onClose}
    >
      <form onSubmit={handleCreate} className="task-create-bar">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New sprint task title..."
          required
          autoFocus
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Details / acceptance criteria..."
        />
        <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
          <option value="">Unassigned</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              [{a.provider.toUpperCase()}] {a.name}
            </option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button type="submit" className="btn btn-primary btn-sm">
          <Plus size={14} /> Add Task
        </button>
      </form>

      <div className="kanban-grid">
        {COLUMNS.map((col) => {
          const items = tasks.filter((t) => t.status === col.id);
          return (
            <div key={col.id} className="kanban-col">
              <div className="kanban-col-head">
                <strong>{col.label}</strong>
                <span className="pill mini muted-pill">{items.length}</span>
              </div>
              <div className="kanban-cards scroller">
                {items.length === 0 && <p className="empty-hint">No tasks</p>}
                {items.map((task) => {
                  const palette = task.provider ? PROVIDER_COLORS[task.provider] : null;
                  return (
                    <div key={task.id} className={`kanban-card prio-${task.priority}`}>
                      <div className="kanban-card-top">
                        <strong>{task.title}</strong>
                        <span className={`prio-tag prio-${task.priority}`}>{task.priority}</span>
                      </div>
                      {task.description && <p className="kanban-desc">{task.description}</p>}
                      <div className="kanban-card-foot">
                        {task.assigneeName ? (
                          <span
                            className="pill mini"
                            style={
                              palette
                                ? { color: palette.primary, borderColor: palette.primary }
                                : undefined
                            }
                          >
                            {task.assigneeName}
                          </span>
                        ) : (
                          <span className="pill mini muted-pill">Unassigned</span>
                        )}
                        <div className="kanban-actions">
                          {task.assigneeId && task.status !== 'done' && (
                            <button
                              type="button"
                              className="icon-btn-sm"
                              title="Send task live to assigned agent"
                              onClick={() => dispatchTask(task)}
                            >
                              <Send size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-btn-sm"
                            title={`Move to ${nextStatus(task.status)}`}
                            onClick={() =>
                              roomApi.updateTask(task.id, { status: nextStatus(task.status) })
                            }
                          >
                            <ArrowRight size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn-sm"
                            title="Delete task"
                            onClick={() => roomApi.deleteTask(task.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </ModalDialog>
  );
};
