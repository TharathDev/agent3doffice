# Changelog

## Web app 2.0.0 (repo `agent-rooms`)

Major redesign of the 3D office and meeting experience.

### Added
- Task board (Backlog) with role/agent assignment, **Do It** execution, auto-Review, Revise and Approve to Done.
- Per-session **Edits** and **Auto** permission switches (command dock, agent chat, meeting composer) so
  managed agents can edit files and run commands without approval prompts. Auto maps to Claude
  `--permission-mode auto`, Codex `--approve-for-me` and Agy `--mode auto`.
- In-app **Terms of Use & Privacy** (first-run acceptance + top-bar link), MIT license.
- Lounge return: agents release to the Rest Lounge instead of being deleted.
- Redesigned group chat list, structured event cards and unified roster cards.

### Improved
- Durability: atomic debounced state saves with `.bak` recovery, graceful SIGTERM/SIGINT shutdown that
  stops agent processes, 30-minute turn timeout, stop no longer reported as an error.
- Performance: coalesced snapshot broadcasts, WebSocket heartbeat/backpressure, reconnect backoff,
  low-priority snapshot rendering, code-split vendor chunks and lazy modals.

## npm `agent3doffice` 1.1.1

- README now documents the production website, with new screenshots.

## npm `agent3doffice` 1.1.0

### Added
- `--legal` flag and bundled `LICENSE` / `LEGAL.md` (Terms of Use & Privacy Policy).
- Privacy and terms summary in the package README.

### Improved
- Bridge server hardening shipped from web app 2.0.0 (graceful shutdown, safer state persistence,
  WebSocket heartbeat).
