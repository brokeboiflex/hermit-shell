# Devices: linking your computers and your phone

Hermit links the computers you own so agents on one can use the others: hand
over a task, move files, generate images with ComfyUI on the machine that has
the GPU, and wake a sleeping machine. Your phone follows and steers all of it.

Two programs are involved on each computer:

- **Hermit Agent** is the background service that does the work. The code and
  its command are still named `happy-agent`.
- **Hermit Desktop** is this app. It talks to the Hermit Agent on the same
  computer.

Everything below was built and checked on one Mac, between two Hermit Agents
on the same machine. See [What has not been tested](#what-has-not-been-tested)
before trusting a step on real hardware, and
[section 9](#9-test-it-on-the-mac-and-the-pc) for the checklist that tests it
on your own Mac, PC and phone.

## 1. The Mac

### Build and install Hermit

This makes `/Applications/Hermit.app`, which starts Hermit Agent by itself.
It needs Node 24, pnpm 10, a Rust toolchain, cmake and the Xcode command-line
tools, and the agent repository checked out beside this one as `hermit-agent`.

1. Build the agent's two native parts. Once is enough; it takes a few minutes.

    ```sh
    cd ~/programming/hermit-agent
    pnpm install && pnpm build
    pnpm --filter @slopus/happy-agent build:native:libsql
    pnpm --filter @slopus/happy-agent build:native:monty
    ```

2. Build the agent as one binary. It takes seconds. The version must not be
   lower than the one in `~/.happy/agent/data-version.json`.

    ```sh
    cd packages/happy-agent
    HAPPY_AGENT_RELEASE_VERSION=2026.11.11-hermit.1 pnpm build:bun --target darwin-arm64
    ```

3. Build the app. It takes a few minutes.

    ```sh
    cd ~/programming/hermit.bot
    pnpm install
    pnpm desktop:mac:local
    ```

4. Install both.

    ```sh
    bash scripts/install-hermit-local.sh
    ```

The installer backs up `~/.happy/agent` to a dated folder beside it, registers
the agent under `~/.happy/dist/version/<version>+local.N` and selects it, and
copies `Hermit.app` to `/Applications`. It uses no sudo, never launches the
app, and prints how to undo what it did. Running it again after a rebuild
replaces the app and registers the new agent as the next `+local.N`.

An agent that is already running keeps running, and Hermit connects to it. To
have Hermit start the installed one, stop the running agent first, or pass
`--stop-running-daemon` to the installer.

A local build is signed ad hoc: fine on the Mac that built it, not for giving
to someone else. Hermit looks for updates in `brokeboiflex/hermit-shell` and
for agent updates in `brokeboiflex/happy-agent`; while those have no releases
it reports that it is up to date.

### Run from source instead

Start Hermit Agent first, then the app. If the app finds no agent running, it
starts the one selected in `~/.happy/dist`.

```sh
cd ~/programming/hermit-agent
pnpm install && pnpm build
node packages/happy-agent/dist/cli.js start
node packages/happy-agent/dist/cli.js status

cd ~/programming/hermit.bot
pnpm install && pnpm dev
```

### Your existing data

The fork's agent upgrades `~/.happy` the first time it runs, and the released
Happy Agent then refuses that folder ("written by a newer Happy Agent"). To
try the fork without touching it, set a separate home before starting either
program:

```sh
export HAPPY_HOME_DIR=$HOME/hermit-dev/.happy
```

## 2. The Windows PC

### Hermit Agent

**From the built executable.** The agent repository has an on-demand workflow
that builds one unsigned `happy-agent-win32-x64.exe` with everything inside it.

1. Open <https://github.com/brokeboiflex/happy-agent/actions>, choose **Verify
   happy-agent-supervisor**, **Run workflow**, tick **windows_only**. It takes
   about half an hour.
2. When the run finishes, download its `happy-agent-win32-x64` artifact. Inside
   the zip is `happy-agent-<version>-win32-x64.tar.gz` and its checksum.
3. In PowerShell, unpack it somewhere permanent and start it:

    ```powershell
    mkdir C:\Hermit
    tar -xzf happy-agent-<version>-win32-x64.tar.gz -C C:\Hermit
    cd C:\Hermit
    .\happy-agent-win32-x64.exe start
    .\happy-agent-win32-x64.exe status
    ```

The run of 2026-11-29 built version `0.4.48-windows-ci.1` from commit
`8139b59c2` and passed the workflow's own checks on a Windows machine. That
build predates the Bible, project folders, hooks and the startup fixes: run the
workflow again, or build from source, for a current agent.

Windows SmartScreen warns about an unsigned program: **More info**, then **Run
anyway**. The agent's command sandbox needs a one-time
`.\happy-agent-win32-x64.exe sandbox setup`, which asks for administrator
approval.

**From source.** Needs Git, Node 24 and pnpm 10.

```powershell
git clone https://github.com/brokeboiflex/happy-agent
cd happy-agent
pnpm install
pnpm build
node packages\happy-agent\dist\cli.js start
```

Nothing starts the agent at sign-in. Start it again after a restart, or add the
`start` command to Task Scheduler.

Settings live in `%USERPROFILE%\happy\config\happy.toml` on Windows and
`~/Happy/Config/happy.toml` on macOS.

### Hermit Desktop

```powershell
git clone https://github.com/brokeboiflex/hermit-shell
cd hermit-shell
pnpm install
pnpm dev
```

Start Hermit Agent before the app here too.

## 3. Link your computers and manage who controls whom

Both computers must be on the same network, or both on your Tailscale network.

### Add a computer using your phone (default)

1. On the new computer: **Settings › Devices › Add device**. It opens on **Use
   your phone** and shows a QR code.
2. In Hermit on your phone: **Start › Scan QR code** (or **Settings › Devices ›
   Add a computer**).
3. Both screens show four emoji. If they match, confirm on both.
4. If the phone already knows other computers, it asks once: **Phone only** or
   **Phone and my other computers** (both ways, with every computer on the
   phone).
5. The desktop says **Phone connected. Finish on your phone.** The device map
   updates by itself.

### Manage links on the device map

**Settings › Devices** opens on the **device map** (with the detailed list
underneath): this computer sits at the centre, paired phones above, and linked
computers around it. Arrows show who can control whom: two arrowheads for both
ways, one arrowhead for one way, and no line for not linked. Known devices with
no arrow to this computer's group sit in the **Not linked** strip below the map.

Click an arrow (or two devices in turn) to change a pair: **Both ways**,
**Only A uses B**, **Only B uses A**, or **Not linked**. If another computer is
offline, the change shows as a dashed arrow with a clock and finishes by itself
once that computer comes back online. Click a tile's settings button to view
details, **Wake** a sleeping computer, **Remove phone**, or **Unlink from
everything**.

### Fallback: link with a one-time code

If two computers have no phone in common:

1. On the Mac: **Settings › Devices › Add device › Show a code**.
2. The first time, macOS asks whether to allow incoming connections. Allow it.
3. On the PC: **Settings › Devices › Add device › Enter a code**, paste, **Link**.
4. Each computer now shows the other on the map (both ways) and in the list,
   with its processor, memory and graphics.

A code works for ten minutes and for one computer. Closing the dialog cancels
it. If the PC has no Hermit Desktop, give the code to the admin bot in a chat
there ("link with this code: …").

Once a computer has shown a code, its agent listens on every network
interface. To restrict that, set the address in `happy.toml` and restart:

```toml
[peer_messaging]
host = "100.x.y.z"   # this computer's Tailscale address
```

If a computer's address changes, remove the link and add it again.

## 4. Generate images on the PC with ComfyUI

1. Run ComfyUI on the PC as usual, listening on `127.0.0.1`. Port 8188
   (portable install) and 8000 (desktop app) are found without configuration.
2. On another port, tell the agent on the PC and restart it:

    ```toml
    [comfyui]
    url = "http://127.0.0.1:9000"
    ```

3. On the Mac, the PC's row under **Settings › Devices** gains an **Images**
   line: the ComfyUI version and how many models it has.
4. Ask any agent on the Mac for an image. It runs on the PC and the file comes
   back to the folder the agent names, or to `Happy/Generated`.

ComfyUI stays on `127.0.0.1`. Only the two agents talk across the network.

## 5. Tasks and files between computers

Agents get these tools once computers are linked:

| Tool | What it does |
| --- | --- |
| `list_nodes` | Every linked computer, whether it is online, what it offers |
| `delegate_to_node` | Run a task on another computer and get its answer back |
| `send_to_node`, `fetch_from_node` | Move a file or folder, verified and resumable |
| `comfyui_imagegen`, `comfyui_workflow` | Generate images where ComfyUI runs |
| `wake_node` | Wake a sleeping computer |

A linked computer is trusted: it can start agents here, and read and write
below your home folder. Credential folders (`.ssh`, `.aws`, `.claude`,
keychains, browser profiles and the like) are always refused. To narrow the
folders, on each computer:

```toml
[mesh]
transfer_roots = ["~/projects", "~/Happy"]
```

Running transfers show under **Settings › Devices › File transfers**.

## 6. Wake the PC

The PC must have been online and linked at least once, so the Mac knows its
network card. Then **Wake** on its row, or ask an agent.

On the PC, once:

1. Use Ethernet. Wake over Wi-Fi rarely works.
2. In the firmware (BIOS/UEFI) settings, enable Wake on LAN.
3. Device Manager › the network adapter › **Power Management**: allow it to
   wake the computer; **Advanced**: enable **Wake on Magic Packet**.
4. Turn off Fast Startup (Control Panel › Power Options › Choose what the power
   buttons do).
5. Put the PC to sleep or hibernate. A PC that was shut down usually does not
   wake.

`powercfg /a` shows which sleep states the PC supports and
`powercfg /devicequery wake_armed` shows which devices may wake it.

A wake signal only travels inside the home network. From outside, the phone
asks the Mac, and the Mac sends it. Tailscale cannot wake a sleeping computer.

## 7. The iPhone

### Install the app

With the iPhone connected to the Mac, unlocked, and Developer Mode on:

```sh
cd ~/programming/hermit-mobile/packages/happy-ios
xcodegen generate
xcodebuild -project Happy.xcodeproj -scheme Happy -configuration Debug \
  -destination 'platform=iOS,name=iPhone' -derivedDataPath .build-device \
  -skipPackagePluginValidation -skipMacroValidation -allowProvisioningUpdates \
  DEVELOPMENT_TEAM=<your team id> build
xcrun devicectl device install app --device <device id> \
  .build-device/Build/Products/Debug-iphoneos/Hermit.app
```

`xcrun devicectl list devices` shows the device id. With a free Personal Team
the app stops opening after seven days and must be installed again; the first
time, trust the developer on the phone under **Settings › General › VPN &
Device Management**. The App Store needs a paid Apple Developer Program team in
**Xcode › Settings › Accounts**.

### Pair it with a computer

Direct phone connection is enabled by default under **Mobile access**,
onboarding, and **Settings › Devices › Add device** (Relay stays as the second
option under **Mobile access** and onboarding for older phone apps).

1. In Hermit Desktop: open **Settings › Devices › Add device** (opens on **Use
   your phone**) or **Settings › Mobile access › Connect a phone** (opens on
   **Direct**). A QR code appears.
2. In Hermit on the phone: **Start**, then **Scan QR code**.
3. Both screens show four emoji. If they match, confirm on both.
4. When pairing a second computer, choose **Phone only** or **Phone and my
   other computers** on your phone to link your computers automatically.

**Settings › Devices** on the phone and desktop both show the device map, with
arrows for who can control whom, **Wake**, and pair settings.

How the phone reaches the computer depends on the agent's settings:

- **Nothing configured.** The connection is relayed through servers at
  `tailcat.dev`, run by the makers of Happy. Nothing to set up, and it works
  from anywhere. It needs the network helper that is inside the built agent
  (the installed Hermit and the Windows executable have it); an agent run from
  source may not.
- **Over your own Tailscale network.** Nothing passes through anyone else's
  servers, and the phone must have Tailscale on. On each computer:

    ```toml
    [api]
    public_url = "https://<machine>.<tailnet>.ts.net"
    ```

    ```sh
    tailscale serve --bg --tls-terminated-tcp=443 tcp://localhost:24782
    ```

    Turn on MagicDNS and HTTPS certificates in the Tailscale admin console
    first, then restart the agent and pair again.

## 8. The Bible: one knowledge base for every agent

The Bible is one git repository that Hermit Agent on every computer clones
into `~/Happy/Bible` (`%USERPROFILE%\happy\Bible` on Windows) and keeps in
sync. Every agent is told where it is and reads its `RULES.md` before writing
there, so a note saved on one computer, or from the phone, reaches every agent
on every computer.

### Set it up

1. The repository: <https://github.com/brokeboiflex/hermit-bible> (private).
   It starts with a `RULES.md` that says how notes are named and sorted.
   Change that file to change how every agent keeps the Bible.
2. On each computer, make sure git can reach it: `git clone` of that URL in
   a terminal must work without asking for a password. Hermit uses the same
   sign-in and never stores one. On the Mac this is already set up through
   `gh`.
3. In Hermit Desktop on each computer: **Settings › Bible**, paste
   `https://github.com/brokeboiflex/hermit-bible.git`, **Connect**. Or put it
   in `happy.toml` and restart the agent:

    ```toml
    [bible]
    remote = "https://github.com/brokeboiflex/hermit-bible.git"
    ```

### How it behaves

- A change is committed and pushed about two seconds after it is written:
  by an agent, from the app, or from the phone. The other computers fetch at
  once when they are linked (section 3), otherwise within a minute.
- Files over 50 MB are not synced. They stay where they are, and
  **Settings › Bible** lists them; agents leave a note saying where they are.
- When two computers change the same lines before syncing, a task named
  **Merge Bible changes** appears on the computer that found the conflict.
  Its agent merges both sides and pushes. Open the task to follow or steer it.
- In Hermit Desktop, **Bible** in the sidebar shows the files and reads a
  note as a document; **New note** starts one in `inbox/`, and files dropped
  on the page or picked with **Add files** are copied there. It stays current
  by itself, also with changes made on other computers.
- On the phone, the computer's **Bible** screen shows its files, adds a note,
  and adds a photo or file to `inbox/`.

## 9. Test it on the Mac and the PC

Run these in order; each needs the ones before it. Every step says what you
should see when it works. Most of the time goes into the PC's first build.

### Before you start

- The PC runs a current Hermit Agent, from source (section 2) on the latest
  `main`. The executable from 2026-11-29 is too old for steps 6 and 8.
- The PC runs Hermit Desktop from source (section 2), so it has
  **Settings › Devices** too.
- Both computers are on the same home network, the PC on Ethernet (step 7
  needs it), and Hermit is open on the Mac.

### The checklist

1. **The agent on the PC.** In the agent's folder on the PC:
   `node packages\happy-agent\dist\cli.js status`.
   Works if: it says the agent is running.
2. **Link the two computers.** Section 3.
   Works if: **Settings › Devices** on each computer lists the other as online,
   with its processor, memory and graphics. If Windows or macOS asks whether to
   allow network connections, allow it (on Windows, for private networks).
3. **A task on the other computer.** In a chat on the Mac: "Ask the PC which
   graphics card it has and how much free disk space."
   Works if: the answer names the PC's card, not the Mac's.
4. **Files both ways.** In a chat on the Mac: "Send `~/Desktop/<a file>` to the
   PC's Downloads folder", then "Fetch it back from the PC as `<name>-back`".
   Works if: the file opens on the PC, the copy back opens on the Mac, and both
   show under **Settings › Devices › File transfers**. To test resuming, send a
   folder of a few gigabytes and unplug the PC's network cable for ten seconds
   halfway: the transfer finishes without starting over.
5. **Images from ComfyUI on the PC.** Start ComfyUI on the PC with at least one
   checkpoint model (section 4).
   Works if: the PC's row on the Mac shows an **Images** line with the ComfyUI
   version and a model count, and "Generate a 1024×1024 image of a red hermit
   crab on the PC" puts a PNG in `~/Happy/Generated` on the Mac. Then attach a
   picture and ask "Make this a watercolor on the PC".
6. **The Bible on both.** On the PC, sign git in first (`gh auth login`, then
   `gh auth setup-git`), then section 8.
   Works if: a note made with **New note** on the Mac appears on the PC's Bible
   page within a few seconds, and one made on the PC appears on the Mac.
7. **Wake the PC.** Set it up once (section 6), then put the PC to sleep.
   Works if: **Wake** on the PC's row on the Mac wakes it, and the row turns
   online again.
8. **The phone.** Pair it directly with each computer (section 7).
   Works if: the phone shows each computer's projects, **New Project** browses
   the PC's folders, **Settings › Devices** on the phone lists both computers,
   and **Wake** there wakes the sleeping PC.

### When a step fails

Write down the step number and the exact message on screen. The agent's log
is `~/.happy/agent/observation/agent.log` on the Mac; on the PC, use the log
paths that the agent's `start` command prints. Paste the message and the end of
both logs into a Claude session in this repository with "devices test step N
failed".

## What has not been tested

- On Windows: linking, file transfer, ComfyUI and wake. The executable itself
  was built and smoke-tested by the workflow on a Windows machine; running the
  agent from source, Hermit Desktop, and the firewall dialogs were not tried.
- Linking two physical machines. Every link so far joined two agents on one
  Mac over the loopback address.
- Waking a computer that is really asleep. Wake signals were sent and
  received, nothing more.
- ComfyUI with a model and a GPU. The whole path ran against a real ComfyUI
  server with no model installed, so no image was ever sampled.
- A real iPhone and real Tailscale. Pairing, chat and Devices ran in the
  simulator through a local stand-in for `tailscale serve`.
- The Bible on Windows, and between two physical machines. Syncing, the
  50 MB limit, the hint between linked agents, and a conflict merged by an
  agent (driven by a scripted model, not a real one) ran between two agents
  on one Mac sharing a local repository; cloning
  and pushing to the private GitHub repository ran from the Mac.
- Hermit Desktop's window itself, apart from the Bible. The Devices page was
  checked as rendered screens and against real agents, never in the running
  app. The Bible page and **Settings › Bible** ran in the app, in a hidden
  window, against an agent built from source and a local repository:
  connecting, a new note and a dropped file reaching the repository, a change
  pushed from elsewhere appearing on the page, a failed sync, and the agent
  going away. A real sign-in failure was not tried. The installed
  `Hermit.app` was built, verified and installed, but its first launch was not
  observed.
