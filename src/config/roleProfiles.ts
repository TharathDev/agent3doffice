import type { AgentProvider, ReasoningEffort } from '../../shared/types';

export interface RoleProfile {
  id: string;
  role: string;
  provider: AgentProvider;
  /** Exact CLI model alias or ID; empty string uses the CLI default model */
  model: string;
  effort: ReasoningEffort;
  /** Short role focus / hat prepended when launching a task */
  persona: string;
}

export const MODEL_SUGGESTIONS: Record<AgentProvider, Array<{ value: string; label: string }>> = {
  claude: [
    { value: '', label: 'CLI Default' },
    { value: 'sonnet', label: 'sonnet (Balanced)' },
    { value: 'opus', label: 'opus (Deep Reasoning)' },
    { value: 'haiku', label: 'haiku (Fast)' },
  ],
  codex: [
    { value: '', label: 'CLI Default' },
    { value: 'gpt-5-codex', label: 'gpt-5-codex' },
    { value: 'o3', label: 'o3 (Deep Reasoning)' },
    { value: 'o4-mini', label: 'o4-mini (Fast)' },
  ],
  gemini: [
    { value: '', label: 'CLI Default' },
    { value: 'gemini-4-neon-high', label: 'gemini-4-neon-high' },
    { value: 'gemini-4-neon-medium', label: 'gemini-4-neon-medium' },
    { value: 'gemini-4-carbon-medium', label: 'gemini-4-carbon-medium' },
    { value: 'gemini-4-hydrogen-high', label: 'gemini-4-hydrogen-high' },
  ],
};

export const DEFAULT_ROLE_PROFILES: RoleProfile[] = [
  {
    id: 'role-backend',
    role: 'Backend',
    provider: 'claude',
    model: 'sonnet',
    effort: 'medium',
    persona: 'Focus on API correctness, clean service boundaries, error handling, and tests.',
  },
  {
    id: 'role-tech-lead',
    role: 'Tech Lead',
    provider: 'claude',
    model: 'opus',
    effort: 'high',
    persona: 'Focus on system architecture, trade-offs, code review rigor, and clear execution plans.',
  },
  {
    id: 'role-frontend',
    role: 'Frontend',
    provider: 'gemini',
    model: 'gemini-4-neon-medium',
    effort: 'medium',
    persona: 'Focus on clean React/CSS UI craft, responsive layout, accessibility, and zero regressions.',
  },
  {
    id: 'role-db-arch',
    role: 'DB Architect',
    provider: 'codex',
    model: 'o3',
    effort: 'high',
    persona: 'Focus on schema normalization, indexes, migrations, query performance, and data integrity.',
  },
  {
    id: 'role-ui-ux',
    role: 'UI/UX Designer',
    provider: 'gemini',
    model: 'gemini-4-neon-high',
    effort: 'medium',
    persona: 'Focus on visual hierarchy, interaction flow, typography, and uncluttered user experience.',
  },
  {
    id: 'role-qa-sec',
    role: 'QA / Security',
    provider: 'codex',
    model: 'gpt-5-codex',
    effort: 'high',
    persona: 'Focus on edge cases, security vulnerabilities, race conditions, and automated test coverage.',
  },
  {
    id: 'role-devops',
    role: 'DevOps',
    provider: 'claude',
    model: 'sonnet',
    effort: 'medium',
    persona: 'Focus on CI/CD reliability, Docker/deployments, observability, and safe infrastructure config.',
  },
];

const STORAGE_KEY = 'agent-rooms-role-profiles-v1';

export function loadRoleProfiles(): RoleProfile[] {
  if (typeof window === 'undefined') return DEFAULT_ROLE_PROFILES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROLE_PROFILES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_ROLE_PROFILES;
    return parsed.filter(
      (p): p is RoleProfile =>
        Boolean(p && typeof p.id === 'string' && typeof p.role === 'string' && typeof p.provider === 'string')
    );
  } catch {
    return DEFAULT_ROLE_PROFILES;
  }
}

export function saveRoleProfiles(profiles: RoleProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // ignore storage errors
  }
}

export function formatRoleModelLabel(profile: RoleProfile): string {
  return profile.model.trim() || 'Default';
}
