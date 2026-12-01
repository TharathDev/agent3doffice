# Agent 3D Office

**Watch your local Claude Code, Codex, and Gemini / Antigravity agents come alive in a 3D isometric office — customize your room colors, lighting & pixel-art wall memes, and gather multi-agent specialists into a live ClawChat-style Meeting Room.**

**Zero cloud backend.** One command connects the hosted 3D studio directly to your own machine over `127.0.0.1` with a one-time pairing token.

```bash
npx agent3doffice
```

> **Live Web Studio:** [https://agent3doffice.space](https://agent3doffice.space) · **npm:** [npmjs.com/package/agent3doffice](https://www.npmjs.com/package/agent3doffice) · **GitHub:** [github.com/TharathDev/agent3doffice](https://github.com/TharathDev/agent3doffice)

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

See every active **Claude Code**, **Codex**, and **Gemini / Antigravity** session across VS Code, Terminal CLI, Codex App, and Antigravity IDE working at their own desks, waving in the **Attention Corner (`??!!!`)** when they need your input, or relaxing in the **Rest Lounge** when idle (`< 4h`). Customize room color palettes, warm lighting & wall sconces, and framed pixel-art memes & portraits live with **Room Style**.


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
