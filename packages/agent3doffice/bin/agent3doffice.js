#!/usr/bin/env node
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const DEFAULT_UI_URL = 'https://agent3doffice.space';
const rawArgs = process.argv.slice(2);

if (rawArgs.includes('--legal') || rawArgs.includes('--terms') || rawArgs.includes('--privacy')) {
  const legalPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'LEGAL.md');
  try {
    console.log(fs.readFileSync(legalPath, 'utf8'));
  } catch {
    console.log('Terms & Privacy: https://github.com/TharathDev/agent3doffice/blob/main/LEGAL.md');
  }
  process.exit(0);
}

if (rawArgs.includes('--help') || rawArgs.includes('-h')) {
  console.log(`
Agent3DOffice — Local Bridge CLI

Usage:
  npx agent3doffice [options]

Starts the local bridge on http://127.0.0.1:4310 with a one-time pairing token
and automatically opens the 3D AI Office in your browser. Zero cloud server —
all Claude, Codex, and Gemini sessions stay strictly on your machine.

Options:
  --port <number>          Local bridge port (default: 4310)
  --ui <url>               Hosted UI URL (default: ${DEFAULT_UI_URL})
  --token <secret>         Use a fixed pairing token instead of auto-generating
  --no-auth                Disable pairing token auth (localhost-only dev)
  --no-open                Do not automatically open the browser
  --allow-origin <origins> Extra comma-separated CORS origins
  --legal                  Print the Terms of Use & Privacy Policy
  -h, --help               Show this help message

Privacy: no data is collected or sent to any server operated by the authors.
MIT licensed. Run with --legal for the full Terms of Use & Privacy Policy.
`);
  process.exit(0);
}

// Keep state and meeting notes cleanly in ~/.agent3doffice so running npx inside
// any project repository never pollutes the user's workspace.
if (!process.env.AGENT_ROOMS_DATA_DIR) {
  process.env.AGENT_ROOMS_DATA_DIR = path.join(os.homedir(), '.agent3doffice');
}

const injected = [];
if (!rawArgs.includes('--bridge')) injected.push('--bridge');
if (!rawArgs.includes('--ui')) injected.push('--ui', DEFAULT_UI_URL);
if (!rawArgs.includes('--open') && !rawArgs.includes('--no-open')) {
  injected.push('--open');
}

process.argv = [process.argv[0], process.argv[1], ...injected, ...rawArgs];

await import('../dist/server/index.js');
