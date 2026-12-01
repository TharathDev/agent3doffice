import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Briefcase,
  Check,
  Flame,
  FolderGit2,
  FolderOpen,
  FolderPlus,
  Loader2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { AgentProvider, AgentSession, ProviderCliStatus } from '../../shared/types';
import {
  buildRolePersonaPrompt,
  formatRoleModelLabel,
  type RoleProfile,
} from '../config/roleProfiles';
import { PROVIDER_COLORS } from '../scene/roomLayout';
import { roomApi } from '../api/roomClient';
import { AutoModeToggle, EditAccessToggle } from './EditAccessToggle';

interface CommandDockProps {
  roleProfiles: RoleProfile[];
  cliStatus?: Record<AgentProvider, ProviderCliStatus>;
  hasRightDrawer?: boolean;
  defaultCwd: string;
  recentWorkspaces: string[];
  onOpenRoleSetup: () => void;
  onAgentSpawned: (agent: AgentSession) => void;
  onNotify: (level: 'info' | 'success' | 'warn' | 'error', text: string) => void;
}

const CUSTOM_FOLDERS_KEY = 'agent-rooms-custom-folders-v1';
const ADD_FOLDER_SENTINEL = '__ADD_NEW_FOLDER__';

function loadSavedFolders(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function saveCustomFolders(list: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_FOLDERS_KEY, JSON.stringify(list.slice(0, 24)));
  } catch {
    // ignore storage errors
  }
}

function shortRepoLabel(cwd: string): string {
  const parts = cwd.replace(/\/+$/, '').split('/').filter(Boolean);
  return parts[parts.length - 1] || cwd || '~';
}

export const CommandDock: React.FC<CommandDockProps> = ({
  roleProfiles,
  cliStatus,
  hasRightDrawer = false,
  defaultCwd,
  recentWorkspaces,
  onOpenRoleSetup,
  onAgentSpawned,
  onNotify,
}) => {
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    () => roleProfiles[0]?.id || ''
  );
  const [cwd, setCwd] = useState(defaultCwd);
  const [customFolders, setCustomFolders] = useState<string[]>(() => loadSavedFolders());
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderInput, setNewFolderInput] = useState('');
  const [createIfMissing, setCreateIfMissing] = useState(true);
  const [folderBusy, setFolderBusy] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Keep selectedRoleId valid if user deletes/resets role profiles
  const activeProfile = useMemo<RoleProfile>(
    () =>
      roleProfiles.find((p) => p.id === selectedRoleId) ||
      roleProfiles[0] || {
        id: 'role-dev',
        role: 'Dev',
        shortLabel: 'Developer',
        intro: 'Senior software developer focused on clean production code.',
        skills: ['Feature Implementation'],
        provider: 'claude',
        model: 'sonnet',
        effort: 'medium',
      },
    [roleProfiles, selectedRoleId]
  );

  useEffect(() => {
    if (!roleProfiles.some((p) => p.id === selectedRoleId) && roleProfiles[0]) {
      setSelectedRoleId(roleProfiles[0].id);
    }
  }, [roleProfiles, selectedRoleId]);

  useEffect(() => {
    if ((!cwd || cwd === '~') && defaultCwd && defaultCwd !== '~') {
      setCwd(defaultCwd);
    }
  }, [defaultCwd, cwd]);

  const workspaceChoices = useMemo(() => {
    const set = new Set<string>();
    for (const dir of customFolders) if (dir) set.add(dir);
    for (const dir of recentWorkspaces) if (dir) set.add(dir);
    if (defaultCwd) set.add(defaultCwd);
    if (cwd) set.add(cwd);
    return Array.from(set);
  }, [customFolders, recentWorkspaces, defaultCwd, cwd]);

  const rememberAndSelectFolder = (resolvedPath: string) => {
    setCwd(resolvedPath);
    setCustomFolders((prev) => {
      const next = [resolvedPath, ...prev.filter((p) => p !== resolvedPath)];
      saveCustomFolders(next);
      return next;
    });
    setNewFolderInput('');
    setAddingFolder(false);
  };

  const handleAddFolder = async () => {
    const raw = newFolderInput.trim();
    if (!raw || folderBusy) return;
    setFolderBusy(true);
    try {
      const res = await roomApi.ensureFolder(raw, createIfMissing);
      if (res.ok && res.path) {
        rememberAndSelectFolder(res.path);
        onNotify(
          'success',
          res.created
            ? `Created & selected folder ${shortRepoLabel(res.path)}`
            : `Added folder ${shortRepoLabel(res.path)}`
        );
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add folder');
    } finally {
      setFolderBusy(false);
    }
  };

  const handleBrowseFolder = async () => {
    if (folderBusy) return;
    setFolderBusy(true);
    try {
      const res = await roomApi.pickFolder();
      if (res.ok && res.path) {
        rememberAndSelectFolder(res.path);
        onNotify('success', `Selected folder ${shortRepoLabel(res.path)}`);
      } else if (!res.canceled && res.detail) {
        onNotify('warn', res.detail);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not open folder picker');
    } finally {
      setFolderBusy(false);
    }
  };

  const [allowEdits, setAllowEdits] = useState(true);
  const [autoMode, setAutoMode] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || busy) return;

    // Launch a brand-new specialist using the exact AI Engine, Model, Effort & Persona bound to the selected Role!
    setBusy(true);
    try {
      const res = await roomApi.spawnAgent({
        provider: activeProfile.provider,
        model: activeProfile.model.trim() || undefined,
        effort: activeProfile.effort,
        persona: buildRolePersonaPrompt(activeProfile),
        role: activeProfile.role,
        name: '',
        cwd: cwd || defaultCwd,
        prompt: cleanPrompt,
        launchMode: 'managed',
        allowEdits: allowEdits || autoMode,
        autoMode,
      });
      if (res.ok && res.agent) {
        setPrompt('');
        onAgentSpawned(res.agent);
      } else {
        onNotify('warn', res.detail || 'Could not launch new agent session');
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to start new session');
    } finally {
      setBusy(false);
    }
  };

  const activePalette = PROVIDER_COLORS[activeProfile.provider];
  const activeCli = cliStatus?.[activeProfile.provider];
  const activeCliUnavailable = Boolean(activeCli && (!activeCli.installed || !activeCli.runnable));
  const modelDisplay = formatRoleModelLabel(activeProfile);
  const effortDisplay =
    activeProfile.effort[0].toUpperCase() + activeProfile.effort.slice(1);

  const cliReadyCount = cliStatus
    ? (['claude', 'codex', 'gemini'] as AgentProvider[]).filter((p) => cliStatus[p]?.ready).length
    : null;
  const cliHealthTone =
    cliReadyCount === null
      ? ''
      : cliReadyCount === 3
        ? 'is-ok'
        : cliReadyCount > 0
          ? 'is-warn'
          : 'is-err';
  const cliHealthTitle = cliStatus
    ? `CLI Health: ${cliReadyCount}/3 ready (${(['claude', 'codex', 'gemini'] as AgentProvider[])
        .map((p) => `${cliStatus[p].label}: ${cliStatus[p].status.replace('_', ' ')}`)
        .join(' · ')}) — click to configure roles or run healthcheck`
    : 'Configure Roles, AI engines, models, and run CLI healthcheck';

  return (
    <section
      className={`command-dock ${hasRightDrawer ? 'has-right-drawer' : ''}`}
      aria-label="Start New Agent Session or Chat"
    >
      {/* Top Role-First Selector Bar */}
      <div className="command-dock-bar">
        {/* Primary Role Selector */}
        <label className="dock-select-chip dock-role-primary" title="Select specialist role">
          <Briefcase size={12} />
          <select
            aria-label="Role"
            value={activeProfile.id}
            onChange={(e) => setSelectedRoleId(e.target.value)}
          >
            {roleProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.role}
              </option>
            ))}
          </select>
        </label>

        {/* Auto-Bound AI Engine + Exact Model + Effort Badge (click to customize role mapping) */}
        <button
          type="button"
          className={`dock-bound-model-pill ${activeCliUnavailable ? 'is-unavailable' : ''}`}
          title={
            activeCliUnavailable
              ? `${activeCli?.detail} — click to switch AI engine or run healthcheck`
              : `${activeProfile.role} runs on ${activePalette.label} (${modelDisplay}, ${effortDisplay} effort) — click to edit role models`
          }
          onClick={onOpenRoleSetup}
        >
          {activeCliUnavailable ? (
            <>
              <AlertTriangle size={11} />
              <strong>{activePalette.label}</strong>
              <span className="dock-bound-sep">·</span>
              <span>Not installed</span>
            </>
          ) : (
            <>
              <span className="dot" style={{ background: activePalette.primary }} />
              <strong>{activePalette.label}</strong>
              <span className="dock-bound-sep">·</span>
              <span className="dock-bound-model mono">{modelDisplay}</span>
              <span className="dock-bound-sep">·</span>
              <span className="dock-bound-effort">
                <Flame size={10} />
                {effortDisplay}
              </span>
            </>
          )}
        </button>

        {/* Configure Role-Model Mappings & CLI Healthcheck */}
        <button
          type="button"
          className="dock-mini-btn"
          title={cliHealthTitle}
          onClick={onOpenRoleSetup}
        >
          <SlidersHorizontal size={12} />
          <span>Roles</span>
          {cliReadyCount !== null && (
            <span className={`roles-health-dot ${cliHealthTone}`} aria-label={`${cliReadyCount} of 3 CLIs ready`} />
          )}
        </button>

        <EditAccessToggle allowed={allowEdits || autoMode} onChange={(v) => { setAllowEdits(v); if (!v) setAutoMode(false); }} compact scope="the next session" />
        <AutoModeToggle allowed={autoMode} onChange={(v) => { setAutoMode(v); if (v) setAllowEdits(true); }} scope="the next session" />

        {/* Folder Picker + Quick Add New Folder */}
        <div className="dock-folder-group">
          <label className="dock-select-chip" title={cwd || defaultCwd}>
            <FolderGit2 size={12} />
            <select
              aria-label="Workspace Folder"
              value={cwd}
              onChange={(e) => {
                if (e.target.value === ADD_FOLDER_SENTINEL) {
                  setAddingFolder(true);
                  window.setTimeout(() => folderInputRef.current?.focus(), 0);
                  return;
                }
                setCwd(e.target.value);
              }}
            >
              {workspaceChoices.map((dir) => (
                <option key={dir} value={dir}>
                  {shortRepoLabel(dir)}
                </option>
              ))}
              <option value={ADD_FOLDER_SENTINEL}>+ Add / Browse Folder…</option>
            </select>
          </label>
          <button
            type="button"
            className={`dock-folder-add-btn ${addingFolder ? 'is-active' : ''}`}
            title="Add or create a new working folder"
            aria-label="Add working folder"
            onClick={() => {
              setAddingFolder((v) => !v);
              window.setTimeout(() => folderInputRef.current?.focus(), 0);
            }}
          >
            <FolderPlus size={12} />
          </button>
        </div>
      </div>

      {/* Inline Add / Create / Browse Working Folder Row */}
      {addingFolder && (
        <div className="dock-add-folder-row">
          <input
            ref={folderInputRef}
            type="text"
            className="dock-folder-input mono"
            value={newFolderInput}
            onChange={(e) => setNewFolderInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleAddFolder();
              } else if (e.key === 'Escape') {
                setAddingFolder(false);
              }
            }}
            placeholder="Type folder path (e.g. ~/projects/new-app)…"
            disabled={folderBusy}
          />
          <label
            className="dock-create-toggle"
            title="Create the directory on disk if it does not exist yet"
          >
            <input
              type="checkbox"
              checked={createIfMissing}
              onChange={(e) => setCreateIfMissing(e.target.checked)}
            />
            <span>Create if new</span>
          </label>
          <button
            type="button"
            className="dock-mini-btn"
            disabled={folderBusy}
            title="Pick a folder using native Finder dialog"
            onClick={() => void handleBrowseFolder()}
          >
            <FolderOpen size={12} /> Browse
          </button>
          <button
            type="button"
            className="dock-mini-btn is-accent"
            disabled={folderBusy || !newFolderInput.trim()}
            onClick={() => void handleAddFolder()}
          >
            <Check size={12} /> Add
          </button>
          <button
            type="button"
            className="dock-folder-close-btn"
            aria-label="Cancel add folder"
            onClick={() => setAddingFolder(false)}
          >
            <X size={12} />
          </button>
        </div>
      )}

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
            activeCliUnavailable
              ? `${activePalette.label} CLI is not installed on this PC — click Roles to switch AI engine…`
              : `Ask ${activeProfile.role} (${activePalette.label} · ${modelDisplay}) to start a task in ${shortRepoLabel(cwd || defaultCwd)}…`
          }
          disabled={busy || activeCliUnavailable}
        />
        <button
          type="submit"
          className="dock-send-btn"
          disabled={busy || activeCliUnavailable || !prompt.trim()}
          title={
            activeCliUnavailable
              ? `${activePalette.label} CLI is not installed on this PC`
              : `Launch ${activeProfile.role} using ${activePalette.label} (${modelDisplay})`
          }
        >
          {busy ? <Loader2 size={15} className="spin" /> : <ArrowUp size={15} />}
          <span>{busy ? 'Starting…' : 'Run'}</span>
        </button>
      </form>
    </section>
  );
};
