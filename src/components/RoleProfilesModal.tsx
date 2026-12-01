import React, { useCallback, useEffect, useState } from 'react';
import { Flame, RefreshCw, RotateCcw } from 'lucide-react';
import type {
  AgentProvider,
  ProviderModelCatalog,
  ProviderModelOption,
  ReasoningEffort,
} from '../../shared/types';
import { roomApi } from '../api/roomClient';
import {
  DEFAULT_ROLE_PROFILES,
  FALLBACK_PROVIDER_MODELS,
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
  const [catalog, setCatalog] = useState<ProviderModelCatalog | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  const loadModels = useCallback(async (forceRefresh = false) => {
    setLoadingModels(true);
    try {
      const data = await roomApi.getProviderModels(forceRefresh);
      setCatalog(data);
    } catch {
      // Keep fallback models if bridge is offline
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    if (open && !catalog) {
      void loadModels(false);
    }
  }, [open, catalog, loadModels]);

  const getModelsForProvider = (provider: AgentProvider): ProviderModelOption[] => {
    const live = catalog?.[provider];
    return live && live.length > 0 ? live : FALLBACK_PROVIDER_MODELS[provider];
  };

  const updateProfile = (
    id: string,
    patch: Partial<Pick<RoleProfile, 'provider' | 'model' | 'effort'>>
  ) => {
    onChange(
      profiles.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...patch };
        if (patch.provider && patch.provider !== p.provider && patch.model === undefined) {
          const providerModels = getModelsForProvider(patch.provider);
          next.model = providerModels[0]?.id || '';
        }
        return next;
      })
    );
  };

  const handleReset = () => {
    onChange(DEFAULT_ROLE_PROFILES);
    onNotify('info', 'Reset role model & effort preferences to defaults.');
  };

  const handleRefreshCatalog = async () => {
    await loadModels(true);
    onNotify('success', 'Refreshed live models from local Claude, Codex, and Agy CLIs.');
  };

  return (
    <ModalDialog
      open={open}
      wide
      title="Development Roles & Model Preferences"
      subtitle="Built-in role introductions and skills — models are synced directly from your installed Claude, Codex, and Agy CLIs"
      onClose={onClose}
    >
      <div className="role-profiles-body">
        {/* 5 Built-In Dev Roles with Fixed Intros/Skills + Verified Provider Model & Effort Selectors */}
        <div className="role-profile-list scroller">
          {profiles.map((p) => {
            const pal = PROVIDER_COLORS[p.provider];
            const options = getModelsForProvider(p.provider);
            const selectedMeta = options.find((m) => m.id === p.model);
            const hasUnknownModel = Boolean(p.model && !selectedMeta);
            const effortSupported = selectedMeta ? selectedMeta.supportsEffort : true;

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

                    <select
                      className="role-model-select mono"
                      aria-label={`${p.role} model`}
                      value={p.model}
                      onChange={(e) => updateProfile(p.id, { model: e.target.value })}
                    >
                      <option value="">CLI Default</option>
                      {hasUnknownModel && (
                        <option value={p.model}>{p.model} (custom)</option>
                      )}
                      {options.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label === m.id ? m.id : `${m.label} (${m.id})`}
                        </option>
                      ))}
                    </select>

                    <div
                      className={`effort-seg ${!effortSupported ? 'is-disabled' : ''}`}
                      role="group"
                      aria-label={`${p.role} reasoning effort`}
                      title={
                        effortSupported
                          ? 'Reasoning effort passed to the provider CLI'
                          : 'This model uses fixed effort'
                      }
                    >
                      <Flame size={12} className="effort-icon" />
                      {EFFORT_LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          disabled={!effortSupported}
                          className={`effort-btn ${
                            effortSupported && p.effort === lvl ? 'is-active' : ''
                          }`}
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

        <div className="modal-footer role-modal-footer">
          <div className="role-catalog-meta">
            <button
              type="button"
              className="btn-ghost-sm"
              disabled={loadingModels}
              onClick={() => void handleRefreshCatalog()}
              title="Re-scan installed Claude, Codex, and Agy CLIs for available models"
            >
              <RefreshCw size={12} className={loadingModels ? 'spin' : ''} />
              {loadingModels ? 'Syncing…' : 'Sync Models'}
            </button>
            {catalog && (
              <span className="role-catalog-counts">
                Live CLI models: Claude {catalog.claude.length} · Codex {catalog.codex.length} · Agy{' '}
                {catalog.gemini.length}
              </span>
            )}
          </div>

          <div className="role-footer-actions">
            <button type="button" className="btn btn-secondary" onClick={handleReset}>
              <RotateCcw size={13} /> Reset Defaults
            </button>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
};
