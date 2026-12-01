import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AgentProvider,
  ProviderModelCatalog,
  ProviderModelOption,
  ReasoningEffort,
} from '../../shared/types.js';
import { execFileAsync } from './helpers.js';
import { getAgyBin } from './geminiAdapter.js';

const CACHE_TTL_MS = 60_000;
let cachedCatalog: { data: ProviderModelCatalog; at: number } | null = null;

const FALLBACK_MODELS: Record<AgentProvider, ProviderModelOption[]> = {
  claude: [
    { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', supportsEffort: true, section: 'main' },
    { id: 'claude-opus-5-5', label: 'Opus 5.5', supportsEffort: true, section: 'main' },
    { id: 'claude-fable-5-2', label: 'Fable 5.2', supportsEffort: true, section: 'main' },
    { id: 'claude-haiku-5-5', label: 'Haiku 5.5', supportsEffort: true, section: 'main' },
    { id: 'sonnet', label: 'sonnet (CLI alias)', supportsEffort: true, section: 'more' },
    { id: 'opus', label: 'opus (CLI alias)', supportsEffort: true, section: 'more' },
  ],
  codex: [
    { id: 'gpt-6.2-sol', label: 'GPT-6.2-Sol', supportsEffort: true, section: 'main' },
    { id: 'gpt-6.2-astra', label: 'GPT-6.2-Astra', supportsEffort: true, section: 'main' },
    { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra', supportsEffort: true, section: 'main' },
    { id: 'gpt-6.1-sol', label: 'GPT-6.1-Sol', supportsEffort: true, section: 'main' },
  ],
  gemini: [
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon', supportsEffort: true, section: 'main' },
    { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon', supportsEffort: true, section: 'main' },
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', supportsEffort: true, section: 'main' },
  ],
};

function discoverClaudeModels(): { models: ProviderModelOption[]; source: string } {
  const catalogDir = path.join(os.homedir(), '.claude', 'cache', 'model-catalog');
  try {
    if (!fs.existsSync(catalogDir)) {
      return { models: FALLBACK_MODELS.claude, source: 'fallback (cache not found)' };
    }
    const files = fs
      .readdirSync(catalogDir)
      .filter((f) => f.endsWith('-cc.json'))
      .map((f) => ({
        full: path.join(catalogDir, f),
        mtime: fs.statSync(path.join(catalogDir, f)).mtimeMs,
      }))
      .sort((a, b) => b.mtime - a.mtime);

    if (files.length === 0) {
      return { models: FALLBACK_MODELS.claude, source: 'fallback (no cc catalog)' };
    }

    const parsed = JSON.parse(fs.readFileSync(files[0].full, 'utf8')) as {
      catalog?: {
        config?: {
          models?: Array<{
            id?: string;
            name?: string;
            section?: string;
            runtime?: { effort_levels?: string[] };
          }>;
        };
      };
    };

    const rawModels = parsed?.catalog?.config?.models || [];
    const seen = new Set<string>();
    const main: ProviderModelOption[] = [];
    const more: ProviderModelOption[] = [];

    for (const m of rawModels) {
      const id = typeof m.id === 'string' ? m.id.trim() : '';
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const option: ProviderModelOption = {
        id,
        label: (m.name || id).trim(),
        supportsEffort: Array.isArray(m.runtime?.effort_levels) && m.runtime.effort_levels.length > 0,
        section: m.section === 'main' ? 'main' : 'more',
      };
      if (option.section === 'main') main.push(option);
      else more.push(option);
    }

    const combined = [...main, ...more];
    if (combined.length === 0) {
      return { models: FALLBACK_MODELS.claude, source: 'fallback (empty catalog)' };
    }
    return { models: combined, source: 'Claude Code live catalog' };
  } catch {
    return { models: FALLBACK_MODELS.claude, source: 'fallback (read error)' };
  }
}

function discoverCodexModels(): { models: ProviderModelOption[]; source: string } {
  const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  const cachePath = path.join(codexHome, 'models_cache.json');
  try {
    if (!fs.existsSync(cachePath)) {
      return { models: FALLBACK_MODELS.codex, source: 'fallback (cache not found)' };
    }
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8')) as
      | Array<Record<string, unknown>>
      | { models?: Array<Record<string, unknown>> };
    const rawModels = Array.isArray(parsed) ? parsed : parsed?.models || [];
    const seen = new Set<string>();
    const list: ProviderModelOption[] = [];

    for (const m of rawModels) {
      const slug = typeof m.slug === 'string' ? m.slug.trim() : '';
      const visibility = typeof m.visibility === 'string' ? m.visibility : 'list';
      if (!slug || seen.has(slug) || visibility === 'hide' || visibility === 'hidden') continue;
      seen.add(slug);
      const displayName =
        typeof m.display_name === 'string' && m.display_name.trim() ? m.display_name.trim() : slug;
      const levels = Array.isArray(m.supported_reasoning_levels)
        ? m.supported_reasoning_levels
        : [];
      list.push({
        id: slug,
        label: displayName,
        supportsEffort: levels.length > 0,
        section: list.length < 6 ? 'main' : 'more',
      });
    }

    if (list.length === 0) {
      return { models: FALLBACK_MODELS.codex, source: 'fallback (empty cache)' };
    }
    return { models: list, source: 'Codex CLI live catalog' };
  } catch {
    return { models: FALLBACK_MODELS.codex, source: 'fallback (read error)' };
  }
}

const EFFORT_SUFFIX_RE = /-(low|medium|high|xhigh|max)$/i;
const DISPLAY_EFFORT_PARENS_RE = /\s*\((Low|Medium|High|XHigh|Max)\)\s*$/i;

/**
 * Parse `agy models` stdout into clean, deduplicated base models:
 * - Effort-suffixed variants (e.g. `gemini-4-neon-low/medium/high/xhigh`) collapse to
 *   a single base model (`gemini-4-neon`, `supportsEffort: true`), which works cleanly
 *   with `agy --model gemini-4-neon --effort <low|medium|high>`.
 * - Non-effort models (e.g. `gemini-pro-orchestrator-neon`) remain exact IDs with
 *   `supportsEffort: false` so we never pass a disallowed `--effort` flag.
 */
export function parseAgyModelsOutput(stdout: string): ProviderModelOption[] {
  const cleaned = stdout
    // eslint-disable-next-line no-control-regex
    .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
    .replace(/\r/g, '\n');

  const lines = cleaned.split('\n');
  const byId = new Map<string, ProviderModelOption>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.includes('Fetching available models')) continue;
    const match = /^([a-z0-9][a-z0-9._-]+)(?:\t+|\s{2,})(.+)$/i.exec(line);
    if (!match) continue;
    const rawId = match[1].trim();
    const rawLabel = match[2].trim();

    if (EFFORT_SUFFIX_RE.test(rawId)) {
      const baseId = rawId.replace(EFFORT_SUFFIX_RE, '');
      const baseLabel = rawLabel.replace(DISPLAY_EFFORT_PARENS_RE, '').trim() || baseId;
      if (!byId.has(baseId)) {
        byId.set(baseId, {
          id: baseId,
          label: baseLabel,
          supportsEffort: true,
          section: baseId.startsWith('gemini-') ? 'main' : 'more',
        });
      }
    } else if (!byId.has(rawId)) {
      byId.set(rawId, {
        id: rawId,
        label: rawLabel,
        supportsEffort: false,
        section: rawId.startsWith('gemini-') ? 'main' : 'more',
      });
    }
  }

  return Array.from(byId.values());
}

/**
 * Normalize an Agy model + effort pair so CLI execution never hits
 * `--model ... conflicts with --effort=...` or `--effort is not supported`.
 */
export function resolveAgyModelArgs(
  requestedModel?: string,
  requestedEffort?: ReasoningEffort
): string[] {
  const rawModel = requestedModel?.trim() || '';
  if (!rawModel) {
    return requestedEffort ? ['--effort', requestedEffort] : [];
  }
  // Orchestrator models reject --effort completely
  if (/^gemini-pro-orchestrator/i.test(rawModel)) {
    return ['--model', rawModel];
  }
  // Effort-suffixed models conflict with --effort; strip suffix when an explicit effort is chosen
  if (EFFORT_SUFFIX_RE.test(rawModel)) {
    if (requestedEffort) {
      return ['--model', rawModel.replace(EFFORT_SUFFIX_RE, ''), '--effort', requestedEffort];
    }
    return ['--model', rawModel];
  }
  return requestedEffort
    ? ['--model', rawModel, '--effort', requestedEffort]
    : ['--model', rawModel];
}

async function discoverAgyModels(): Promise<{ models: ProviderModelOption[]; source: string }> {
  const bin = getAgyBin();
  if (!bin) {
    return { models: FALLBACK_MODELS.gemini, source: 'fallback (agy CLI not found)' };
  }
  try {
    const out = await execFileAsync(bin, ['models'], { timeout: 10_000, encoding: 'utf8' });
    const stdout = typeof out.stdout === 'string' ? out.stdout : String(out.stdout || '');
    if (!stdout) {
      return { models: FALLBACK_MODELS.gemini, source: 'fallback (agy models unavailable)' };
    }
    const parsed = parseAgyModelsOutput(stdout);
    if (parsed.length === 0) {
      return { models: FALLBACK_MODELS.gemini, source: 'fallback (empty agy list)' };
    }
    return { models: parsed, source: 'Antigravity (agy) live CLI' };
  } catch {
    return { models: FALLBACK_MODELS.gemini, source: 'fallback (agy error)' };
  }
}

export async function discoverProviderModels(forceRefresh = false): Promise<ProviderModelCatalog> {
  if (!forceRefresh && cachedCatalog && Date.now() - cachedCatalog.at < CACHE_TTL_MS) {
    return cachedCatalog.data;
  }

  const claude = discoverClaudeModels();
  const codex = discoverCodexModels();
  const gemini = await discoverAgyModels();

  const data: ProviderModelCatalog = {
    claude: claude.models,
    codex: codex.models,
    gemini: gemini.models,
    sources: {
      claude: claude.source,
      codex: codex.source,
      gemini: gemini.source,
    },
    refreshedAt: new Date().toISOString(),
  };

  cachedCatalog = { data, at: Date.now() };
  return data;
}
