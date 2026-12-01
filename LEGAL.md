# Terms of Use & Privacy Policy

_Last updated: December 1, 2026_

Agent 3D Office (`agent3doffice`) is open-source software by **TharathDev**, released under the
[MIT License](LICENSE).

## Privacy Policy

**Short version:** Agent 3D Office does not collect, store or send your data to any server operated
by us. Everything stays on your computer.

### 1. What we collect
Nothing. There are no accounts, no analytics, no telemetry, no tracking and no advertising. We have no
server that receives your tasks, prompts, files, agent conversations or meeting notes.

### 2. How it works
- The **Local Bridge** (`npx agent3doffice`) runs on your PC and listens only on `127.0.0.1`. Your
  browser talks directly to it; nothing is relayed through the cloud.
- If you open the app from a hosted web address, that site only serves the static page. Your data
  still flows between your browser and your local bridge. Like any website, the host may record
  standard request details (such as IP address and browser type) when the page loads; we do not
  receive or use them for tracking.
- The app reads session information that Claude Code, Codex and Antigravity already keep on your
  computer so it can show your agents. It is not uploaded anywhere by this app.

### 3. What is stored, and where
- **On your PC (bridge data folder):** room state, tasks, custom names/roles, meeting history and
  meeting notes (`~/.agent3doffice/` when started with `npx agent3doffice`, `data/` when run from source, or `AGENT_ROOMS_DATA_DIR`).
- **In your browser (local storage):** UI preferences, saved workspace folders, the bridge pairing
  token, and your acceptance of these terms.

To delete everything, remove the data folder and clear the site's data in your browser.

### 4. AI tools you choose to use
When you send a task or message, the AI command-line tool you selected (Claude Code, Codex or
Antigravity/Gemini) runs on your computer and sends your prompt and any files it reads to its own
provider, under that provider's terms and privacy policy. Agent 3D Office does not intercept, copy or
forward that traffic and has no access to it.

### 5. Security
The bridge accepts connections only from your own machine and from approved app origins, and can
require a pairing token. Keep your token private. Anyone with access to your computer account can
access the local data folder.

### 6. Children
This is a developer tool and is not directed at children.

## Terms of Use

1. **Acceptance.** By using Agent 3D Office you agree to these terms.
2. **License.** The software is released under the MIT License (see `LICENSE`).
3. **What it does.** A visual workspace that launches and coordinates third-party AI coding agents
   (Claude Code, Codex, Antigravity) on your own computer.
4. **Your responsibility for agent actions.** The **Edits** and **Auto** switches let agents change
   files and run commands in the folder you choose without asking each time. Agents can make mistakes,
   including deleting or overwriting files. Use version control, keep backups, and review changes. You
   are responsible for your prompts, the folders you expose, and the results of running agent-generated
   code or commands.
5. **Third-party services.** Claude Code, Codex, Antigravity/Gemini and any model provider are governed
   by their own terms, usage policies, pricing and privacy policies. You are responsible for
   complying with them and for any usage costs.
6. **Acceptable use.** Do not use the app to break the law, infringe others' rights, attack systems you
   do not own or have permission to test, or generate malware or other harmful content.
7. **No warranty.** The software is provided "as is" and "as available", without warranties of any
   kind, express or implied.
8. **Limitation of liability.** To the maximum extent permitted by law, the authors and contributors
   are not liable for any damages, including lost data, corrupted files, security incidents or costs
   arising from your use of the app or from actions taken by AI agents.
9. **Changes.** These terms may be updated. Continued use means you accept the updated terms.

Questions or feedback: open an issue at <https://github.com/TharathDev/agent3doffice>.
