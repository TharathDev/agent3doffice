# Agent 3D Office (`agent3doffice`)

**Watch your local Claude Code, Codex, and Gemini / Antigravity agents come alive in a 3D isometric office — customize your room colors, lighting & pixel-art wall memes, and gather multi-agent specialists into a live ClawChat-style Meeting Room.**

**Zero cloud backend.** One command connects the hosted 3D studio directly to your own machine over `127.0.0.1` with a one-time pairing token.

```bash
npx agent3doffice
```

> **Live Web Studio:** [https://agent3doffice.space](https://agent3doffice.space) · **Source:** [github.com/TharathDev/agent3doffice](https://github.com/TharathDev/agent3doffice)

---

## The Website — [agent3doffice.space](https://agent3doffice.space)

The production site is the **hosted 3D studio**: a static web app (served from Vercel) that you pair with a small **Local Bridge** running on your own computer. The site itself has no backend and no database — it is only the interface.

```
 Browser (agent3doffice.space)  ──►  Local Bridge (127.0.0.1:4310)  ──►  Claude Code · Codex · Antigravity
        static UI only                    runs on YOUR PC                    CLIs already on your PC
```

**How to use it**

1. Run `npx agent3doffice` — it starts the bridge, creates a one-time pairing token, and opens the site already paired. (The token travels in the URL `#hash`, so it is never sent to any server.)
2. Your live agents appear in the 3D office, or click **New Session** / use the command dock to launch one.
3. Click the **Local Bridge** status pill (top left) any time to re-pair or change the connection.

**What you can do on the site (v2.0)**

| Feature | What it does |
| :--- | :--- |
| **Live 3D office** | Every active Claude / Codex / Gemini session at its own desk; waiting agents wave from the **Attention Corner**; idle ones relax in the **Rest Lounge** (`< 4h`). |
| **Command dock** | Pick a role, engine, model and effort, choose the repo folder, and launch a managed agent in one line. |
| **Per-session Edits & Auto switches** | Allow an agent to edit files (**Edits**) or also run commands such as type-checks and tests (**Auto**), per session and changeable any time. Maps to each CLI's own permission mode. |
| **Meeting Room** | Gather role-based specialists for structured debate rounds, `@mention` routing, per-agent mute, live streaming output and saved Markdown conclusions. |
| **Task board** | Backlog → assign role/agent → **Do It** → auto-Review → Revise → Approve to Done, with action items created straight from meetings. |
| **Room Style** | Color palettes, lighting, wall sconces and framed pixel-art memes and portraits, live. |
| **Alerts** | Optional studio chimes and desktop notifications when an agent is waiting or a schedule finishes. |
| **Terms & Privacy** | Built-in policy (top bar) — opens on first launch. |

![Agent 3D Office — production site, live 3D office with command dock](https://raw.githubusercontent.com/TharathDev/agent3doffice/main/assets/preview-office.png?v=3)

**Requirements:** Node.js `>= 22.5.0`, and **Chrome, Edge, Arc or Brave** for the direct `https://` → `http://127.0.0.1` connection. For Safari or another device, expose the bridge through a private Tailscale Serve or Cloudflare Tunnel URL in the Local Bridge modal. You also need at least one agent CLI installed (Claude Code, Codex or Antigravity).

**Private by design.** The site collects nothing — no accounts, analytics or telemetry. Your sessions, prompts, files and meeting notes stay on your machine (`~/.agent3doffice/` and your browser's local storage). The one thing to be aware of: the AI CLI you choose sends your prompts to its own provider, as it always does. Read the full policy in-app or in [LEGAL.md](https://github.com/TharathDev/agent3doffice/blob/main/LEGAL.md).

![Terms of Use & Privacy dialog](https://raw.githubusercontent.com/TharathDev/agent3doffice/main/assets/preview-privacy.png)

**Troubleshooting**

- *"Connect Local Bridge" / offline pill* — start the bridge with `npx agent3doffice`, then click the pill.
- *"Pairing Token Required"* — reopen the URL the CLI printed (it includes the token), or paste the token in the Local Bridge modal.
- *Agent says it can't edit or run a command* — turn on **Edits** (and **Auto** for commands) for that session. Switches apply to sessions launched from the app; external sessions keep their own permissions.
- *Nothing shows up* — make sure an agent CLI is installed; use **Roles** in the dock to run the CLI health check.

---


### Live 3D Isometric AI Office

See every active **Claude Code**, **Codex**, and **Gemini / Antigravity** session across VS Code, Terminal CLI, Codex App, and Antigravity IDE working at their own desks, waving in the **Attention Corner (`??!!!`)** when they need your input, or relaxing in the **Rest Lounge** when idle. Customize room palettes, lighting & wall sconces, and framed pixel-art memes & famous portraits live via **Room Style**.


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
