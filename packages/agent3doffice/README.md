# Agent 3D Office (`agent3doffice`)

**Watch your local Claude Code, Codex, and Gemini / Antigravity agents come alive in a 3D isometric office — customize your room colors, lighting & pixel-art wall memes, and gather multi-agent specialists into a live ClawChat-style Meeting Room.**

**Zero cloud backend.** One command connects the hosted 3D studio directly to your own machine over `127.0.0.1` with a one-time pairing token.

```bash
npx agent3doffice
```

> **Live Web Studio:** [https://agent3doffice.space](https://agent3doffice.space) · **Source:** [github.com/TharathDev/agent3doffice](https://github.com/TharathDev/agent3doffice)

---

### Live 3D Isometric AI Office

See every active **Claude Code**, **Codex**, and **Gemini / Antigravity** session across VS Code, Terminal CLI, Codex App, and Antigravity IDE working at their own desks, waving in the **Attention Corner (`??!!!`)** when they need your input, or relaxing in the **Rest Lounge** when idle. Customize room palettes, lighting & wall sconces, and framed pixel-art memes & famous portraits live via **Room Style**.

![Agent 3D Office Preview](https://raw.githubusercontent.com/TharathDev/agent3doffice/main/assets/preview-office.png?v=2)

---

### Multi-Agent ClawChat Meeting Room

Pick specialists by role (**Tech Lead**, **Backend**, **DB Architect**, **UI/UX Designer**, **Frontend**, **QA / Security**, or custom roles), set the target repo folder, and watch them propose ideas, `@mention` and correct each other's architecture across structured debate rounds, `[PASS]` when aligned, and save a permanent Markdown conclusion record — **without disturbing your active desk sessions**.

![Agent 3D Office Multi-Agent ClawChat Meeting Room Preview](https://raw.githubusercontent.com/TharathDev/agent3doffice/main/assets/preview-meeting.png)

---

## Why Developers Use Agent3DOffice

- **Instant Visibility Across All AI Tools:** Automatically discovers live **Claude Code**, **Codex**, and **Gemini / Antigravity** sessions on your machine with hover cards showing role, repo folder, provider, and live task.
- **Attention Corner (`??!!!`):** Agents waiting for a decision walk to the front corner and wave with a clickable `??!!!` alert so blocked terminals never get buried.
- **ClawChat-Style Multi-Agent Debates:** 2-round `Propose → Cross-Critique & Correct` flow, clickable `@Name` direct routing, `[PASS]` quiet consensus rows, per-agent Mute controls, and Markdown meeting conclusion notes saved locally.
- **100% Local & Private:** Your code, prompts, sessions, and meeting notes never touch a cloud server. `npx agent3doffice` binds to `127.0.0.1:4310`, generates a one-time 32-char pairing token in the URL `#hash` (never sent to Vercel), and stores state cleanly in `~/.agent3doffice/`.

## Quick Start

Run from **any directory** (no repo clone required):

```bash
npx agent3doffice
```

### CLI Options

| Flag | Description |
| :--- | :--- |
| `--port <number>` | Local bridge port (default: `4310`) |
| `--no-open` | Print the paired browser URL without auto-opening |
| `--token <secret>` | Use a fixed pairing token instead of auto-generating |
| `--ui <url>` | Pair with a custom hosted frontend URL |
| `--allow-origin <origins>` | Extra comma-separated CORS origins |
| `-h, --help` | Show help message |

### Requirements

- **Node.js `>= 22.5.0`**
- **Chrome, Edge, Arc, or Brave** for direct `https://` → `http://127.0.0.1` loopback connections *(for Safari or remote devices, connect through a private Tailscale Serve or Cloudflare Tunnel URL inside the **Local Bridge Connection** modal).*

---

## Terms of Use & Privacy

- **Privacy:** Agent 3D Office collects nothing. No accounts, analytics or telemetry; no data is sent to any server we operate. The bridge listens only on `127.0.0.1`, and state is stored on your own machine (`data/`) and in your browser's local storage.
- **AI tools:** the CLI you choose (Claude Code, Codex, Antigravity/Gemini) sends your prompts and files to its own provider under that provider's terms. This app does not see or forward that traffic.
- **Your responsibility:** the **Edits** and **Auto** switches let agents modify files and run commands without asking. Use version control and review changes.
- **License & warranty:** MIT licensed, provided "as is" without warranty.

Full text: [LEGAL.md](https://github.com/TharathDev/agent3doffice/blob/main/LEGAL.md) (or run `npx agent3doffice --legal`). License: [MIT](https://github.com/TharathDev/agent3doffice/blob/main/LICENSE) © TharathDev.
