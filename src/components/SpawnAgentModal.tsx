import React, { useEffect, useState } from 'react';
import { Bot, Terminal } from 'lucide-react';
import type { AgentProvider, AgentSession } from '../../shared/types';
import { roomApi } from '../api/roomClient';
import { ModalDialog } from './ModalDialog';

interface SpawnAgentModalProps {
  open: boolean;
  defaultCwd: string;
  recentWorkspaces: string[];
  onClose: () => void;
  onAgentSpawned?: (agent: AgentSession) => void;
  onNotify: (level: 'info' | 'success' | 'warn' | 'error', text: string) => void;
}

export const SpawnAgentModal: React.FC<SpawnAgentModalProps> = ({
  open,
  defaultCwd,
  recentWorkspaces,
  onClose,
  onAgentSpawned,
  onNotify,
}) => {
  const [provider, setProvider] = useState<AgentProvider>('claude');
  const [launchMode, setLaunchMode] = useState<'managed' | 'terminal'>('managed');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Software Engineer');
  const [cwd, setCwd] = useState(defaultCwd);
  const [prompt, setPrompt] = useState('');
  const [spawning, setSpawning] = useState(false);

  useEffect(() => {
    if (open && !cwd) {
      setCwd(defaultCwd);
    }
  }, [open, defaultCwd, cwd]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (spawning) return;
    if (launchMode === 'managed' && !prompt.trim()) {
      onNotify('warn', 'Enter an initial task/prompt for a managed session.');
      return;
    }
    setSpawning(true);
    try {
      const res = await roomApi.spawnAgent({
        provider,
        launchMode,
        name: name.trim() || `${provider}-agent`,
        role: role.trim() || 'Engineer',
        cwd: cwd.trim() || defaultCwd,
        prompt: prompt.trim(),
      });
      if (res.agent && onAgentSpawned) {
        onAgentSpawned(res.agent);
      } else {
        onNotify(
          'success',
          res.detail ||
            `Started new ${provider.toUpperCase()} session "${name.trim() || provider}"`
        );
      }
      setName('');
      setPrompt('');
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to create session');
    } finally {
      setSpawning(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      title="Create New AI Session"
      subtitle="Launch a named Claude Code, Codex, or Gemini/Antigravity session right into the office"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="spawn-form">
        <div className="provider-toggle">
          {(['claude', 'codex', 'gemini'] as AgentProvider[]).map((p) => (
            <button
              key={p}
              type="button"
              className={`provider-choice p-${p} ${provider === p ? 'is-active' : ''}`}
              onClick={() => setProvider(p)}
            >
              {p === 'claude' ? 'Claude Code' : p === 'codex' ? 'Codex' : 'Gemini / Antigravity'}
            </button>
          ))}
        </div>

        <div className="launch-mode-row">
          <button
            type="button"
            className={`mode-card ${launchMode === 'managed' ? 'is-active' : ''}`}
            onClick={() => setLaunchMode('managed')}
          >
            <strong>Inside Room (Managed)</strong>
            <span>Runs directly in Agent Rooms with multi-turn follow-ups & live transcript</span>
          </button>
          <button
            type="button"
            className={`mode-card ${launchMode === 'terminal' ? 'is-active' : ''}`}
            onClick={() => setLaunchMode('terminal')}
          >
            <strong>Open in Terminal (Interactive)</strong>
            <span>Opens a live macOS Terminal window that automatically appears in this room</span>
          </button>
        </div>

        <div className="two-col">
          <label className="field">
            <span>Display Name (Overhead Label)</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cory, Ben, API Lead"
              maxLength={32}
              autoFocus
            />
          </label>
          <label className="field">
            <span>Role</span>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Backend, Frontend, Reviewer"
            />
          </label>
        </div>

        <label className="field">
          <span>Workspace Directory</span>
          <input
            type="text"
            value={cwd}
            onChange={(e) => setCwd(e.target.value)}
            placeholder="/path/to/your/repo"
          />
        </label>

        {recentWorkspaces.length > 0 && (
          <div className="quick-prompts">
            {recentWorkspaces.slice(0, 5).map((dir) => {
              const label = dir.split('/').filter(Boolean).pop() || dir;
              return (
                <button
                  key={dir}
                  type="button"
                  className="chip"
                  title={dir}
                  onClick={() => setCwd(dir)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        <label className="field">
          <span>
            Initial Task / Prompt{launchMode === 'terminal' ? ' (optional)' : ''}
          </span>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              launchMode === 'terminal'
                ? 'Optional opening prompt — leave blank to open an interactive prompt...'
                : 'Describe what this session should investigate, review, or build...'
            }
            required={launchMode === 'managed'}
          />
        </label>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={spawning || (launchMode === 'managed' && !prompt.trim())}
          >
            {launchMode === 'terminal' ? <Terminal size={14} /> : <Bot size={14} />}
            {spawning
              ? 'Creating…'
              : launchMode === 'terminal'
                ? 'Open in Terminal'
                : 'Start Session at Desk'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
};
