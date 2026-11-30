# agent3doffice

Local bridge CLI for **Agent3DOffice** — view and coordinate your live **Claude Code**, **Codex**, and **Gemini / Antigravity** sessions in a 3D isometric office with multi-agent ClawChat meetings.

**Zero cloud server:** the hosted 3D web UI connects directly from your browser to `http://127.0.0.1:4310` on your own machine with a one-time pairing token.

## Quick Start

Run from **any directory** (no repo clone required):

```bash
npx agent3doffice
```

This will:
1. Start the local bridge on `http://127.0.0.1:4310` with a fresh random pairing token.
2. Open [https://agent-rooms-cyan.vercel.app](https://agent-rooms-cyan.vercel.app) automatically paired via the URL `#hash` fragment (never sent to Vercel).
3. Store room state and saved meeting notes cleanly in `~/.agent3doffice/`.

## Options

```bash
npx agent3doffice --port 4310           # Custom local port
npx agent3doffice --no-open             # Print paired URL without opening browser
npx agent3doffice --token my-secret     # Use a fixed pairing token
npx agent3doffice --ui https://...      # Pair with a custom hosted frontend
```

## Requirements

- Node.js `>= 22.5.0`
- Chrome, Edge, Arc, or Brave for direct `https://` → `http://127.0.0.1` loopback connections (for Safari or remote devices, expose your bridge via Tailscale Serve or Cloudflare Tunnel and enter the URL in the **Local Bridge Connection** modal).

## Source

https://github.com/TharathDev/ai-rooms
