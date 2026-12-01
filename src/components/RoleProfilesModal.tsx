import React, { useState } from 'react';
import { Flame, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { AgentProvider, ReasoningEffort } from '../../shared/types';
import {
  DEFAULT_ROLE_PROFILES,
  MODEL_SUGGESTIONS,
  type RoleProfile,
} from '../config/roleProfiles';
import { PROVIDER_COLORS } from '../scene/roomLayout';
import { ModalDialog } from './ModalDialog';

interface RoleProfilesModalProps {
  open: boolean;
  profiles: RoleProfile[];
  onChange: (next: RoleProfile[]) => void;
  onClose: () => void;
  onNotify: (level: 'info' | 'success' | 'warn' | 'error', text: string) => void;
}

const EFFORT_LEVELS: ReasoningEffort[] = ['low', 'medium', 'high'];

export const RoleProfilesModal: React.FC<RoleProfilesModalProps> = ({
  open,
  profiles,
  onChange,
  onClose,
  onNotify,
}) => {
  const [newRoleName, setNewRoleName] = useState('');
  const [newProvider, setNewProvider] = useState<AgentProvider>('claude');
  const [newModel, setNewModel] = useState('sonnet');
  const [newEffort, setNewEffort] = useState<ReasoningEffort>('medium');

  const updateProfile = (id: string, patch: Partial<RoleProfile>) => {
    onChange(
      profiles.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...patch };
        // When switching provider, pick a sensible default model for the new provider
        if (patch.provider && patch.provider !== p.provider && patch.model === undefined) {
          next.model = MODEL_SUGGESTIONS[patch.provider][1]?.value || '';
        }
        return next;
      })
    );
  };

  const removeProfile = (id: string) => {
    if (profiles.length <= 1) {
      onNotify('warn', 'Keep at least one role configured.');
      return;
    }
    onChange(profiles.filter((p) => p.id !== id));
  };

  const handleAddRole = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newRoleName.trim();
    if (!clean) return;
    const created: RoleProfile = {
      id: `role-${Date.now()}`,
      role: clean,
      provider: newProvider,
      model: newModel.trim(),
      effort: newEffort,
      persona: `Focus on ${clean} best practices, correctness, and clear actionable results.`,
    };
    onChange([...profiles, created]);
    setNewRoleName('');
    onNotify('success', `Added role "${clean}" mapped to ${PROVIDER_COLORS[newProvider].label}`);
  };

  const handleReset = () => {
    onChange(DEFAULT_ROLE_PROFILES);
    onNotify('info', 'Reset all role model mappings to defaults.');
  };

  return (
    <ModalDialog
      open={open}
      wide
      title="Role & Model Setup"
      subtitle="Map each office role to its AI engine, exact model, reasoning effort, and role focus — used automatically whenever you assign a task"
      onClose={onClose}
    >
      <div className="role-profiles-body">
        {/* Shared datalists for provider model suggestions */}
        {(['claude', 'codex', 'gemini'] as AgentProvider[]).map((prov) => (
          <datalist key={prov} id={`model-list-${prov}`}>
            {MODEL_SUGGESTIONS[prov]
              .filter((m) => m.value)
              .map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
          </datalist>
        ))}

        {/* Existing Role Mapping Cards */}
        <div className="role-profile-list scroller">
          {profiles.map((p) => {
            const pal = PROVIDER_COLORS[p.provider];
            return (
              <div key={p.id} className="role-profile-card">
                <div className="role-profile-top">
                  <span className="dot" style={{ background: pal.primary }} />
                  <input
                    type="text"
                    className="role-name-input"
                    value={p.role}
                    aria-label="Role name"
                    onChange={(e) => updateProfile(p.id, { role: e.target.value })}
                  />

                  <select
                    className="role-engine-select"
                    aria-label={`${p.role} AI engine`}
                    value={p.provider}
                    style={{ borderColor: pal.primary, color: pal.primary }}
                    onChange={(e) =>
                      updateProfile(p.id, { provider: e.target.value as AgentProvider })
                    }
                  >
                    <option value="claude">Claude</option>
                    <option value="codex">Codex</option>
                    <option value="gemini">Gemini / Agy</option>
                  </select>

                  <input
                    type="text"
                    className="role-model-input mono"
                    list={`model-list-${p.provider}`}
                    value={p.model}
                    placeholder="CLI default model"
                    aria-label={`${p.role} model`}
                    onChange={(e) => updateProfile(p.id, { model: e.target.value })}
                  />

                  <div className="effort-seg" role="group" aria-label={`${p.role} reasoning effort`}>
                    <Flame size={12} className="effort-icon" />
                    {EFFORT_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        className={`effort-btn ${p.effort === lvl ? 'is-active' : ''}`}
                        onClick={() => updateProfile(p.id, { effort: lvl })}
                      >
                        {lvl[0].toUpperCase() + lvl.slice(1)}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="icon-btn-sm"
                    title={`Remove ${p.role}`}
                    aria-label={`Remove ${p.role}`}
                    onClick={() => removeProfile(p.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <input
                  type="text"
                  className="role-persona-input"
                  value={p.persona}
                  placeholder="Role focus / instructions (optional)…"
                  aria-label={`${p.role} focus instructions`}
                  onChange={(e) => updateProfile(p.id, { persona: e.target.value })}
                />
              </div>
            );
          })}
        </div>

        {/* Add Custom Role Row */}
        <form className="role-add-bar" onSubmit={handleAddRole}>
          <input
            type="text"
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            placeholder="New role (e.g. Mobile iOS, Reviewer, Data)…"
          />
          <select
            value={newProvider}
            onChange={(e) => {
              const prov = e.target.value as AgentProvider;
              setNewProvider(prov);
              setNewModel(MODEL_SUGGESTIONS[prov][1]?.value || '');
            }}
          >
            <option value="claude">Claude</option>
            <option value="codex">Codex</option>
            <option value="gemini">Gemini / Agy</option>
          </select>
          <input
            type="text"
            className="mono"
            list={`model-list-${newProvider}`}
            value={newModel}
            onChange={(e) => setNewModel(e.target.value)}
            placeholder="Model (e.g. opus, o3)…"
          />
          <select
            value={newEffort}
            onChange={(e) => setNewEffort(e.target.value as ReasoningEffort)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
          <button type="submit" className="btn btn-secondary btn-sm" disabled={!newRoleName.trim()}>
            <Plus size={13} /> Add Role
          </button>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={handleReset}>
            <RotateCcw size={13} /> Reset Defaults
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
