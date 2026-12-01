# Agent 3D Office

**Watch your local Claude Code, Codex, and Gemini / Antigravity agents come alive in a 3D isometric office — customize your room colors, lighting & pixel-art wall memes, and gather multi-agent specialists into a live ClawChat-style Meeting Room.**

**Zero cloud backend.** One command connects the hosted 3D studio directly to your own machine over `127.0.0.1` with a one-time pairing token.

```bash
npx agent3doffice
```

> **Live Web Studio:** [https://agent3doffice.space](https://agent3doffice.space) · **npm:** [npmjs.com/package/agent3doffice](https://www.npmjs.com/package/agent3doffice) · **GitHub:** [github.com/TharathDev/agent3doffice](https://github.com/TharathDev/agent3doffice)

---

### Live 3D Isometric AI Office

See every active **Claude Code**, **Codex**, and **Gemini / Antigravity** session across VS Code, Terminal CLI, Codex App, and Antigravity IDE working at their own desks, waving in the **Attention Corner (`??!!!`)** when they need your input, or relaxing in the **Rest Lounge** when idle (`< 4h`). Customize room color palettes, warm lighting & wall sconces, and framed pixel-art memes & portraits live with **Room Style**.

![Agent 3D Office Preview](https://raw.githubusercontent.com/TharathDev/agent3doffice/main/assets/preview-office.png?v=2)

---

### Multi-Agent ClawChat Meeting Room

Pick specialists by role (**Tech Lead**, **Backend**, **DB Architect**, **UI/UX Designer**, **Frontend**, **QA / Security**, or custom roles), set the target repo directory, and watch them propose solutions, `@mention` and correct each other's architecture across structured debate rounds, `[PASS]` when aligned, and archive Markdown conclusion notes — **without interrupting your active desk sessions**.

![Agent 3D Office Multi-Agent ClawChat Meeting Room Preview](https://raw.githubusercontent.com/TharathDev/agent3doffice/main/assets/preview-meeting.png)

---

## Highlights

- **3D Isometric Office Diorama:** Active PC desks, Attention Corner (`??!!!`), Rest Lounge (idle `< 4h`), GM Executive Corner, and enclosed glass-walled Scrum Meeting Room with Figma-style pan & zoom.
- **ClawChat-Style Multi-Agent Meetings:** Auto 2-round `Propose → Cross-Critique` debates, `@mention` direct routing, `[PASS]` consensus filter, per-agent Mute toggle, single-active-meeting lock, and saved Markdown meeting records.
- **Zero-Cloud Hosted UI + Local Bridge:** Static frontend hosted on Vercel connects directly from Chrome/Edge/Arc/Brave to `127.0.0.1:4310` with a one-time `#hash` pairing token and Chrome Private Network Access headers.

## Quick Start

### Option A: Zero-Clone via `npx` (Recommended)
```bash
npx agent3doffice
```
Starts the local bridge on `http://127.0.0.1:4310`, generates a one-time pairing token, stores state cleanly in `~/.agent3doffice/`, and opens `https://agent3doffice.space` paired automatically.

### Option B: Run Locally from Source
```bash
npm install
npm run build
npm start
```
Open `http://127.0.0.1:4310`.

## Development, Tests & Publishing

```bash
npm run dev        # Run API + Vite dev server concurrently
npm run typecheck  # Type-check client and server
npm test           # Run Node test suite
npm run build:cli  # Assemble lightweight packages/agent3doffice npm package
```

---

## Terms of Use & Privacy

- **Privacy:** Agent 3D Office collects nothing. No accounts, analytics or telemetry; no data is sent to any server we operate. The bridge listens only on `127.0.0.1`, and state is stored on your own machine (`data/`) and in your browser's local storage.
- **AI tools:** the CLI you choose (Claude Code, Codex, Antigravity/Gemini) sends your prompts and files to its own provider under that provider's terms. This app does not see or forward that traffic.
- **Your responsibility:** the **Edits** and **Auto** switches let agents modify files and run commands without asking. Use version control and review changes.
- **License & warranty:** MIT licensed, provided "as is" without warranty.

Full text: [LEGAL.md](LEGAL.md) (or run `npx agent3doffice --legal`). License: [MIT](LICENSE) © TharathDev.
