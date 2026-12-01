import type { AgentProvider, ReasoningEffort } from '../../shared/types';

export interface RoleProfile {
  id: string;
  role: string;
  shortLabel: string;
  /** Built-in specialist introduction displayed in setup & injected into CLI role context */
  intro: string;
  /** Built-in domain skills for this role */
  skills: string[];
  /** User-configurable AI engine */
  provider: AgentProvider;
  /** User-configurable exact CLI model alias or ID; empty string uses CLI default */
  model: string;
  /** User-configurable reasoning effort */
  effort: ReasoningEffort;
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
    id: 'role-dev',
    role: 'Dev',
    shortLabel: 'Developer',
    intro:
      'Senior software developer who implements features end-to-end, writes clean maintainable code, debugs root causes, and delivers verified builds.',
    skills: ['Feature Implementation', 'API & UI Engineering', 'Refactoring', 'Root-Cause Debugging'],
    provider: 'claude',
    model: 'sonnet',
    effort: 'medium',
  },
  {
    id: 'role-qa',
    role: 'QA',
    shortLabel: 'QA Engineer',
    intro:
      'Quality assurance specialist who reviews changes against specs and coding standards, hunts regressions, and validates release readiness.',
    skills: ['Spec & Code Review', 'Regression Checks', 'Acceptance Criteria', 'Release Quality Gate'],
    provider: 'claude',
    model: 'opus',
    effort: 'high',
  },
  {
    id: 'role-tester',
    role: 'Tester',
    shortLabel: 'Test Engineer',
    intro:
      'Hands-on test engineer focused on writing unit, integration, and end-to-end tests, reproducing bugs reliably, and exercising tricky edge cases.',
    skills: ['Unit & Integration Tests', 'E2E Verification', 'Bug Reproduction', 'Edge-Case Coverage'],
    provider: 'codex',
    model: 'gpt-5-codex',
    effort: 'medium',
  },
  {
    id: 'role-devops',
    role: 'DevOps',
    shortLabel: 'DevOps Engineer',
    intro:
      'Infrastructure and delivery specialist managing CI/CD pipelines, Docker containers, cloud deployments, environment config, and reliability.',
    skills: ['CI/CD Pipelines', 'Docker & Build Infra', 'Cloud Deployment', 'Logging & Reliability'],
    provider: 'gemini',
    model: 'gemini-4-neon-medium',
    effort: 'medium',
  },
  {
    id: 'role-cybersec',
    role: 'Cyber Security',
    shortLabel: 'Security Specialist',
    intro:
      'Application security engineer auditing auth boundaries, injection & XSS vectors, secrets handling, dependency risks, and secure hardening.',
    skills: ['OWASP & Threat Audit', 'Auth & Access Control', 'Secrets & Injection Scan', 'Hardening Fixes'],
    provider: 'codex',
    model: 'o3',
    effort: 'high',
  },
];

interface SavedRolePreference {
  provider: AgentProvider;
  model: string;
  effort: ReasoningEffort;
}

const STORAGE_KEY = 'agent-rooms-role-prefs-v2';

export function loadRoleProfiles(): RoleProfile[] {
  if (typeof window === 'undefined') return DEFAULT_ROLE_PROFILES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROLE_PROFILES;
    const saved = JSON.parse(raw) as Record<string, Partial<SavedRolePreference>>;
    return DEFAULT_ROLE_PROFILES.map((base) => {
      const override = saved?.[base.id];
      if (!override) return base;
      return {
        ...base,
        provider: override.provider || base.provider,
        model: typeof override.model === 'string' ? override.model : base.model,
        effort: override.effort || base.effort,
      };
    });
  } catch {
    return DEFAULT_ROLE_PROFILES;
  }
}

export function saveRoleProfiles(profiles: RoleProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    const map: Record<string, SavedRolePreference> = {};
    for (const p of profiles) {
      map[p.id] = {
        provider: p.provider,
        model: p.model,
        effort: p.effort,
      };
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function buildRolePersonaPrompt(profile: RoleProfile): string {
  return `${profile.intro} Core skills: ${profile.skills.join(', ')}.`;
}

export function formatRoleModelLabel(profile: RoleProfile): string {
  return profile.model.trim() || 'Default';
}
