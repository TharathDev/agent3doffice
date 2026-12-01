import React from 'react';
import { Flame, RotateCcw } from 'lucide-react';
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
  const updateProfile = (
    id: string,
    patch: Partial<Pick<RoleProfile, 'provider' | 'model' | 'effort'>>
  ) => {
    onChange(
      profiles.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...patch };
        if (patch.provider && patch.provider !== p.provider && patch.model === undefined) {
          next.model = MODEL_SUGGESTIONS[patch.provider][1]?.value || '';
        }
        return next;
      })
    );
  };

  const handleReset = () => {
    onChange(DEFAULT_ROLE_PROFILES);
    onNotify('info', 'Reset role model & effort preferences to defaults.');
  };

  return (
    <ModalDialog
      open={open}
      wide
      title="Development Roles & Model Preferences"
      subtitle="Built-in role introductions and skills — customize the AI engine, model, and effort level for each role"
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

        {/* 5 Built-In Dev Roles with Fixed Intros/Skills + Editable AI Engine / Model / Effort */}
        <div className="role-profile-list scroller">
          {profiles.map((p) => {
            const pal = PROVIDER_COLORS[p.provider];
            return (
              <div key={p.id} className="role-profile-card">
                <div className="role-profile-top">
                  <div className="role-title-badge">
                    <span className="dot" style={{ background: pal.primary }} />
                    <strong>{p.role}</strong>
                    <span className="role-sub-label">{p.shortLabel}</span>
                  </div>

                  <div className="role-config-controls">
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

                    <div
                      className="effort-seg"
                      role="group"
                      aria-label={`${p.role} reasoning effort`}
                    >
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
                  </div>
                </div>

                <p className="role-intro-text">{p.intro}</p>

                <div className="role-skills-row">
                  {p.skills.map((skill) => (
                    <span key={skill} className="role-skill-pill">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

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
