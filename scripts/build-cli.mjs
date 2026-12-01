import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcDist = path.join(root, 'dist-server');
const cliDir = path.join(root, 'packages', 'agent3doffice');
const cliDist = path.join(cliDir, 'dist');
const cliBin = path.join(cliDir, 'bin', 'agent3doffice.js');

if (!fs.existsSync(path.join(srcDist, 'server', 'index.js'))) {
  console.error('dist-server/server/index.js not found. Run `npm run build:server` first.');
  process.exit(1);
}

fs.rmSync(cliDist, { recursive: true, force: true });
fs.mkdirSync(cliDist, { recursive: true });

fs.cpSync(path.join(srcDist, 'server'), path.join(cliDist, 'server'), {
  recursive: true,
  filter: (src) => !src.includes('__tests__'),
});
fs.cpSync(path.join(srcDist, 'shared'), path.join(cliDist, 'shared'), {
  recursive: true,
});

// Ship license + legal text inside the npm tarball (single source of truth lives at repo root).
for (const file of ['LICENSE', 'LEGAL.md']) {
  fs.copyFileSync(path.join(root, file), path.join(cliDir, file));
}

fs.chmodSync(cliBin, 0o755);
console.log('[build:cli] Built lightweight npm package in packages/agent3doffice');
