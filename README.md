# Agent Rooms

3D Interactive AI Agent Office & Scrum Meeting Studio for monitoring and coordinating live **Claude Code**, **Codex**, and **Gemini / Antigravity** sessions on your machine.

## Highlights

- **3D Isometric Office Diorama**: Active desk sessions, Attention Corner (`??!!!` when an agent needs input), Rest Lounge (idle `< 4h`), GM Executive Corner, and an enclosed glass-walled Meeting Room.
- **ClawChat-Style Multi-Agent Meeting Room**: Gather dedicated role specialists (`Tech Lead`, `Backend`, `DB Architect`, `UI/UX Designer`, `Frontend`, `QA / Security`, or custom roles) scoped to a working directory without disturbing active desk sessions. Supports 2-round Propose → Cross-Critique debates, `@mention` direct routing, `[PASS]` consensus filtering, per-agent Mute toggles, single-active-meeting locking, and Markdown conclusion notes (`data/meeting-notes/`).
- **Zero-Cloud Hosted UI + Local Bridge**: Deploy the static frontend (`dist/`) to Vercel and connect directly from your browser to your own local machine over `127.0.0.1:4310` with a one-time pairing token and Chrome Private Network Access headers.

## Quick Start (Local)

```bash
npm install
npm run build
npm start
```

Open `http://127.0.0.1:4310`.

## Hosted on Vercel + Local Bridge (`npx agent3doffice`)

Live UI: https://agent-rooms-cyan.vercel.app

Run from **any folder** (no clone required once published to npm):
```bash
npx agent3doffice
```

Or run directly from this repo:
```bash
npm run bridge -- --ui https://agent-rooms-cyan.vercel.app --open
```

The pairing token is placed strictly in the URL `#hash` fragment (never sent to Vercel) and verified via `Authorization: Bearer <token>` on REST endpoints and `?token=` on WebSockets.

### Publishing the CLI Package (`packages/agent3doffice`)
```bash
npm run build:cli
cd packages/agent3doffice
npm login
npm publish
```

## Development & Tests

```bash
npm run dev        # Run API + Vite dev server concurrently
npm run typecheck  # Type-check client and server
npm test           # Run Node test suite
```
