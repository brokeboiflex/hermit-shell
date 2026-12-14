# Set up Hermit on a new computer

Open any coding agent (Claude Code, Codex, Cursor, Antigravity, etc.) on the Mac or Windows PC you want to set up, copy the prompt below, and paste it in.

```text
Set up Hermit (Hermit Agent + Hermit Desktop) on this computer, start and verify it, and walk me through linking it with my other devices.

Repositories (both public, default branch: main):
- Desktop & docs: https://github.com/brokeboiflex/hermit-shell
- Agent daemon:   https://github.com/brokeboiflex/happy-agent

Ground rules:
- Detect my OS (macOS or Windows), CPU architecture, and existing tools/checkouts first.
- As soon as you clone hermit-shell, read docs/devices.md and treat it as the source of truth if anything in the repo differs from this prompt.
- Run every non-interactive step yourself without asking for permission on routine commands. Only pause and ask me when a step genuinely needs my hands or a decision (e.g., OS firewall / UAC / SmartScreen prompts, signing into GitHub with `gh auth login`, scanning a QR code or pasting a link code, or picking optional extras).
- Never delete or overwrite existing ~/.happy data without backing it up first (or asking if I want an isolated HAPPY_HOME_DIR), and never discard uncommitted changes in any existing repo checkout.

Step 1 — Prerequisites & install folder
1. Check for git, node (need Node 24+), pnpm (need pnpm 10+), and gh (optional, needed for the shared Bible).
   - On macOS, if building /Applications/Hermit.app instead of running from source, also check for Rust (rustc/cargo), cmake, and Xcode Command Line Tools.
2. If git, Node 24+, or pnpm 10+ is missing, install or enable it using the standard tool for this OS (winget/fnm/nvm + corepack on Windows; Homebrew/fnm/nvm + corepack on macOS). Only stop and ask me if elevation or a manual installer is needed.
3. Choose a clean folder for the repos (reuse existing checkouts if I already have them; otherwise ~/programming on macOS or %USERPROFILE%\hermit on Windows).

Step 2 — Clone or update both repos on main
1. Clone (or fast-forward pull if clean) https://github.com/brokeboiflex/hermit-shell.
2. Read docs/devices.md in hermit-shell now.
3. Clone (or fast-forward pull if clean) https://github.com/brokeboiflex/happy-agent.
   - On macOS, clone it into a sibling folder named `hermit-agent` next to `hermit-shell` so scripts/install-hermit-local.sh finds it automatically without extra env vars.

Step 3 — Build and start Hermit Agent, then Hermit Desktop
Follow the branch for this OS:

If Windows:
1. Build and start Hermit Agent from source on latest main (do not use the old 2026-11-29 CI exe, which predates the Bible, hooks, and device map):
   - In happy-agent: `pnpm install && pnpm build`
   - Start: `node packages\happy-agent\dist\cli.js start`
   - Verify: `node packages\happy-agent\dist\cli.js status` (save the log paths printed by `start` in case we need them).
2. After the agent status confirms it is running, set up and launch Hermit Desktop from source:
   - In hermit-shell: `pnpm install`
   - Launch `pnpm dev` in a separate persistent terminal/process so the app stays open.
3. Ask me whether I want a Windows Task Scheduler entry to auto-start `happy-agent` at sign-in (nothing starts it automatically on Windows yet).

If macOS:
1. Check if ~/.happy already exists from upstream Happy. Warn me that Hermit upgrades ~/.happy so upstream Happy Agent will later refuse it; ask if I want to use the default ~/.happy or isolate with `export HAPPY_HOME_DIR=$HOME/hermit-dev/.happy`.
2. If Rust, cmake, and Xcode Command Line Tools are installed (default to the full app install unless I ask to run from source):
   - In hermit-agent:
     - `pnpm install && pnpm build`
     - `pnpm --filter @slopus/happy-agent build:native:libsql`
     - `pnpm --filter @slopus/happy-agent build:native:monty`
     - Check ~/.happy/agent/data-version.json if it exists; pick HAPPY_AGENT_RELEASE_VERSION >= minimumVersion (default 2026.11.11-hermit.1).
     - In packages/happy-agent: `HAPPY_AGENT_RELEASE_VERSION=<version> pnpm build:bun --target darwin-arm64` (use `darwin-x64` on Intel Mac, and set `HERMIT_APP_SOURCE` / `HERMIT_AGENT_BINARY` for the installer script below if needed).
   - In hermit-shell:
     - `pnpm install && pnpm desktop:mac:local`
     - `bash scripts/install-hermit-local.sh --stop-running-daemon` (backs up ~/.happy/agent, registers the agent under ~/.happy/dist, installs /Applications/Hermit.app without sudo).
   - Ask me to open /Applications/Hermit.app.
3. Otherwise (or if I prefer running from source):
   - In hermit-agent: `pnpm install && pnpm build`, `node packages/happy-agent/dist/cli.js start`, verify with `node packages/happy-agent/dist/cli.js status`.
   - In hermit-shell: `pnpm install && pnpm dev`.

Step 4 — Link this computer with my other devices
1. Confirm this computer and my other computer are on the same local network or both on Tailscale. Remind me to allow incoming connections when macOS or Windows Firewall prompts (Private networks on Windows).
2. Walk me through linking and wait for me to finish it:
   - Default (if I already have Hermit on my phone paired with another computer):
     1) On this computer, open Settings > Devices > Add device (opens on "Use your phone" with a QR code).
     2) On my phone, open Hermit -> Start > Scan QR code (or Settings > Devices > Add a computer).
     3) Confirm the 4 emoji match on both screens, then pick "Phone and my other computers" (links both ways with every computer on the phone) or "Phone only".
   - Fallback (no phone in common):
     1) On the other computer: Settings > Devices > Add device > Show a code.
     2) On this computer: Settings > Devices > Add device > Enter a code, paste the code, click Link. (If running headless without Hermit Desktop, tell the admin bot in chat: "link with this code: ...".)
3. Confirm the other computer appears online under Settings > Devices (with CPU, memory, and GPU). Mention that clicking any arrow (or two tiles) on the device map switches between Both ways, One way, and Not linked.
4. Note config path if I ever want to restrict peer listening to a Tailscale IP via `[peer_messaging]` `host = "100.x.y.z"`:
   - macOS:   ~/Happy/Config/happy.toml
   - Windows: %USERPROFILE%\happy\config\happy.toml

Step 5 — Optional extras (ask me once which ones I want on this computer, then configure them)
1. Shared Bible (private repo: https://github.com/brokeboiflex/hermit-bible.git):
   - Check `gh auth status`. If not signed in, ask me to run `gh auth login` and `gh auth setup-git`.
   - Verify git can reach the repo without prompting for a password.
   - Connect it via Settings > Bible, or add `[bible]` `remote = "https://github.com/brokeboiflex/hermit-bible.git"` to happy.toml and restart the agent.
2. ComfyUI (if this machine has a GPU and ComfyUI):
   - Check if ComfyUI is listening on 127.0.0.1:8188 or 127.0.0.1:8000 (auto-detected). If it uses another port, add `[comfyui]` `url = "http://127.0.0.1:<port>"` to happy.toml and restart the agent.
3. Wake on LAN (Windows PC on Ethernet):
   - Inspect `powercfg /a` and `powercfg /devicequery wake_armed`, tell me what is already enabled vs missing, and guide me through the manual toggles (Ethernet, BIOS/UEFI Wake on LAN, Device Manager adapter Power Management + Wake on Magic Packet, disable Fast Startup, use Sleep/Hibernate).
4. Direct phone access over my own Tailscale (instead of the default tailcat.dev relay):
   - Check `tailscale status`, add `[api]` `public_url = "https://<machine>.<tailnet>.ts.net"` to happy.toml, run `tailscale serve --bg --tls-terminated-tcp=443 tcp://localhost:24782`, restart the agent, and have me re-pair the phone.

Step 6 — Verify and summarize
Run a quick check (agent running, desktop open, linked peer online, any enabled extras working) and print:
- Where the repos were installed
- How to start/stop/check the agent later
- The happy.toml path and agent log path (~/.happy/agent/observation/agent.log on macOS, or the log paths printed by `start` on Windows)
```

For manual instructions, troubleshooting, and the real-hardware verification checklist, see [docs/devices.md](docs/devices.md).
