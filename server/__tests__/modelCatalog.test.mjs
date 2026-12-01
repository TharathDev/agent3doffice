import test from 'node:test';
import assert from 'node:assert/strict';
import {
  discoverProviderModels,
  parseAgyModelsOutput,
  resolveAgyModelArgs,
} from '../../dist-server/server/discovery/modelCatalog.js';

test('parseAgyModelsOutput strips ANSI spinner noise and collapses effort-suffixed variants', () => {
  const sample = [
    '\r\x1b[2K⠋ Fetching available models...\rgemini-4-neon-high\tGemini 4 Neon (High)',
    'gemini-4-neon-medium\tGemini 4 Neon (Medium)',
    'gemini-4-neon-low              Gemini 4 Neon (Low)',
    'gemini-pro-orchestrator-neon\tOrchestrator (Neon)',
    'claude-opus-5-5-high           Claude Opus 5.5 (High)',
  ].join('\n');

  const parsed = parseAgyModelsOutput(sample);
  assert.deepEqual(parsed, [
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon', supportsEffort: true, section: 'main' },
    {
      id: 'gemini-pro-orchestrator-neon',
      label: 'Orchestrator (Neon)',
      supportsEffort: false,
      section: 'main',
    },
    { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', supportsEffort: true, section: 'more' },
  ]);
});

test('resolveAgyModelArgs prevents conflicting effort flags and unsupported orchestrator effort', () => {
  assert.deepEqual(resolveAgyModelArgs('gemini-4-neon', 'high'), [
    '--model',
    'gemini-4-neon',
    '--effort',
    'high',
  ]);
  assert.deepEqual(resolveAgyModelArgs('gemini-4-neon-medium', 'low'), [
    '--model',
    'gemini-4-neon',
    '--effort',
    'low',
  ]);
  assert.deepEqual(resolveAgyModelArgs('gemini-4-neon-medium', undefined), [
    '--model',
    'gemini-4-neon-medium',
  ]);
  assert.deepEqual(resolveAgyModelArgs('gemini-pro-orchestrator-neon', 'high'), [
    '--model',
    'gemini-pro-orchestrator-neon',
  ]);
});

test('discoverProviderModels returns verified non-empty catalogs for Claude, Codex, and Gemini', async () => {
  const catalog = await discoverProviderModels(true);
  assert.ok(catalog.claude.length > 0, 'Claude models should be non-empty');
  assert.ok(catalog.codex.length > 0, 'Codex models should be non-empty');
  assert.ok(catalog.gemini.length > 0, 'Gemini / Agy models should be non-empty');
  assert.ok(catalog.refreshedAt, 'refreshedAt timestamp should be populated');
});
