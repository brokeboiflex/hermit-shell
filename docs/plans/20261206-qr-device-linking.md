# Device linking: one QR scan, and a device map you control from anywhere

Status: implemented 2026-12-13. Design by the main Claude session, built by Antigravity Gemini
Neon agents through Paseo: agent daemon `0c7106aca` (brokeboiflex/happy-agent), desktop in this
repository, iOS and Android in brokeboiflex/hermit-mobile. The real iPhone scan and a second
physical computer are still to be tried by the owner.

## Owner decisions (2026-12-13)

| # | Question | Decision |
| --- | --- | --- |
| 1 | May a paired phone create full trust between computers with no further check? | Yes. No device scope. |
| 2 | Direct phone connection experiment | Remove the switch. Direct is the default under Mobile access and onboarding; Relay stays as the second option. |
| 3 | What "my other computers" means | Every computer on the phone. |
| 4 | Managing links | A visual device map on every device (desktop, iPhone, Android). It shows the flow of control as arrows: both ways, one way, or none. Devices with no flow sit outside it and can be given one. "I can control everything from the device I currently work on." |
| 5 | Unlink | In the map: remove the one arrow, or the whole link, that you pick. |
| 6 | A computer is offline during a change | The change waits and is made once it is back online. No new infrastructure: no signalling server, no push service. |
| 7 | Android | Full parity, Devices screen included. |
| 8 | Translations | All 10 phone languages. |
| 9 | The four emoji | They stay. |
| 10 | Delivery | Close the shadcn gaps first, merge that to main, build this on main, sync everything to main when done. |

## End result

1. On a new computer, **Settings › Devices › Add device** opens on **Use your phone** and shows a
   QR. The phone scans it, both screens show four emoji, the person confirms.
2. If the phone knows other computers, it asks once: **Phone only** or **Phone and my other
   computers** (both ways, with every computer on the phone).
3. **Settings › Devices** on every device opens on the **device map**: each device as a tile with
   its picture and name, arrows between them for who can control whom. Tapping an arrow (or two
   devices in turn) changes it: both ways, one way, either way round, or not linked.
4. A change the device in front of you can make happens at once. A change it cannot make yet
   (the other side is offline, or only another device has the right) shows as a dashed arrow with
   what it waits for, and finishes by itself when that happens.

## The model

### Devices and arrows

- A **device** is a computer (one Hermit Agent installation, identified by its mesh `nodeId`) or a
  phone (identified by a new stable `phoneId`, see below).
- An **arrow** `X → Y` means *X can control Y*.
  - **Phone → computer**: the phone is paired with that computer (it holds a device credential).
    Computers never control phones; phones run no agents (decision of 2026-11-30).
  - **Computer → computer**: Y lets X's agents use it: start agents there (Full access included),
    read and write below the home folder (credential folders stay refused, `[mesh]
    transfer_roots` still narrows it), run its ComfyUI, hand it tasks, message its agents.
- A **link** between two computers carries zero, one or two arrows. Zero arrows means no link: it
  is removed. The link itself (the paired peer session) is transport; the arrows are policy.
- Every link that exists today becomes "both ways", which is what it means today.

### One rule for who may change what

> **A device can change the links of itself and of the devices it controls directly, and
> nothing else.**

- The phone controls every computer it is paired with, so from the phone everything is in reach.
- A desktop app is its own computer's owner. It reaches its own computer and every computer that
  computer controls. This adds no power: a computer that controls B can already run a Full access
  agent on B. (Longer chains, A → B → C, are left out to keep the API small.)
- Making an arrow *into* a device needs reach over that device. So B can never give itself
  control of A.
- Removing your own arrow, or giving up control you hold, is always allowed.

From any device the person can ask for any change in reach. It is done now, or, when an end is
offline, it becomes a **pending change**.

### Pending changes (the "sync once it's back online" rule)

- A pending change is a desired state for one pair of devices, for example
  `MacBook ↔ Studio PC: both ways`, never a script of steps. Making it twice is harmless.
- Only a device that has the reach may make one. A pending change never grants anything: it
  only waits for an end to come back online.
- **Asked on a desktop**: the computer's agent stores it durably and carries it out the moment
  the peer it waits for comes online (the peer session becoming ready is already an event in the
  agent). The desktop app does not need to be open.
- **Asked on a phone**: the phone keeps it in its own outbox and carries it out whenever the
  Hermit app is open and reaches both ends (owner decision: no new infrastructure). iOS does not
  run apps in the background reliably, so nothing happens while the app is closed.
- A newer change for the same pair replaces the older one. Asking for the current state cancels
  a pending one. A lost race ends in "already linked" (`409 connected`), which counts as done.
- A change the device in front of you has no reach for is not queued. The map says where to make
  it: "Change this on your iPhone or on Studio PC". The phone, paired with every computer, can
  always make it.

### Device facts: how every device learns the picture

- Each computer's mesh record (which every linked peer already receives and stores, also while
  the computer is offline) gains one optional `links` part: its peers with name, platform and
  whether each may control it; the phones paired with it and what each phone reported; and its
  pending changes.
- A phone reports to every computer it is paired with: a `phoneId` it generates once, its name
  and platform, and the computers it is paired with (node ID, the device ID that computer gave
  the phone, name, platform). No credentials. This is how a desktop learns about computers that
  are on the phone but not linked with it: the devices "outside the flow". It is also how every
  computer knows that two device rows are the same phone, without a pairing change.
- A device therefore sees its own links, its peers' links (two hops), and the phones' computers.
  That covers a home setup; deeper chains show only what the nearest computers report.
- Facts are for display. Every action is checked again by the device that carries it out.

## User flows

### A. New computer, one scan

Unchanged from design v1 apart from the map hand-off:

1. Desktop: **Settings › Devices › Add device** has three tabs and opens on the first:
   **Use your phone** | **Show a code** | **Enter a code**. Use your phone shows the direct
   pairing QR with the steps and the incoming-connections note from v1.
2. Phone: **Start › Scan QR code** (or **Settings › Devices › Add a computer**), four emoji,
   **They match**.
3. If the phone has other computers:

   > **Link "Studio PC" with your other computers?**
   >
   > **Phone only** — It connects to this phone. It is not linked with your other computers.
   >
   > **Phone and my other computers** — Also links it with MacBook and Mac mini, both ways.
   > Linked computers trust each other fully: agents on one can start agents on the other, with
   > full access too, read and write files in your home folder, and use its ComfyUI.

   Phone only is the default button; dismissing means Phone only.
4. Phone and my other computers makes one change per other computer (`both ways`). Offline ones
   become pending changes. The phone then opens the map with the new computer highlighted.
5. Desktop: after the emoji, "Phone connected. Finish on your phone." The map updates by itself.

### B. The device map

Same layout and behaviour on desktop, iPhone and Android.

**Layout**
- The device in front of the person sits at the centre, marked "This Mac" / "This iPhone".
  Phones in one row above, computers in a ring around the centre, ordered by when each was first
  seen, so a device keeps its place. A new device glides once into its slot; nothing else moves
  (the repo's "Nothing jumps" rule).
- Each device is a tile: its picture (platform icon), its name, and a status line ("Online",
  "Seen 3 min ago", "Offline").
- Arrows between tiles. One arrowhead per direction: two heads for both ways, one for one way,
  no line for none. A pending change is a dashed line in its wanted state, with a small clock.
- **Outside the flow**: a strip under the map, "Not linked", holds every known device with no
  arrow to or from the group of the device in front of you: computers on the phone but not
  linked, phones paired elsewhere. Each keeps its picture and its settings, and has **Link…**.
- Under the map, the existing list stays as the precise text view of the same state (and the
  path for keyboard and screen readers): each pair as one row, "MacBook → Studio PC" with its
  state and the same actions.

**Changing a pair**
- Click or tap an arrow, or a tile and then another tile. A popover (sheet on phones) offers:
  - **Both ways**
  - **Only MacBook uses Studio PC**
  - **Only Studio PC uses MacBook**
  - **Not linked**
  The current state is selected. For phone–computer pairs only **Linked** / **Not linked**.
- Choosing a state that adds an arrow shows the full-trust sentence before **Apply**.
- The popover says what will happen: "Done now", "Waits for MacBook to come online", or, out
  of reach, "Change this on your iPhone or on Studio PC" with **Apply** disabled.
- Unlink means **Not linked**: the link is removed on both ends. If the other end cannot be
  told, the map says so, and the pending change removes it there when it is back.

**Tile settings** (click or tap a tile): name, platform, last seen, **Wake** (when the agent can
wake it), file transfers (desktop, existing), **Remove phone** for a phone, **Unlink from
everything** for a computer.

**Phone arrows**: an arrow from a phone to a computer is made only by pairing: the computer
shows its QR (in Add device, or from **Link…** on the phone's tile in its map) and the phone scans
it. **Not linked** on a phone arrow revokes that phone on that computer: from the computer's
desktop as today, or from the phone itself, which may now revoke its own device.

**States the map must draw**: loading (tiles' space reserved, no spinner jump), only this device
("Add a device" call to action in the centre), agent cannot link (v1 message), agent
unreachable (existing unavailable banner, actions off), pending (dashed, "Waits for MacBook"),
out of reach (where to make it), failed change with its reason and **Try again** / **Cancel**.

### C. Fallback: the typed code

Unchanged: **Show a code** / **Enter a code**, 10 minutes, one computer, single use. It is the way
to link a computer with no phone in common. A link made this way
starts both ways and appears in the map.

## Agent daemon contract (`hermit-agent`), kept minimal

The owner authorized the API.md and API_P2P.md changes below on 2026-12-13, asking to keep them
minimal. Nothing beyond this list. The client goes out by vendoring
(`pnpm agent-client:vendor`), as with the Bible, not by npm publishing.

### Client API (`API.md`): four changes

1. **`GET /v0/mesh/nodes`**: each peer entry gains `peerControlsThis: boolean` (this computer
   lets that peer control it). The node record gains one optional part, `links`:

   ```ts
   type MeshLinks = {
       peers: { nodeId: string; name: string; platform: string; peerControlsThis: boolean }[];
       phones: { deviceId: string; phoneId: string | null; name: string; platform: string;
                 computers: { nodeId: string; deviceId: string; name: string; platform: string }[] }[];
       pending: { a: string; b: string; want: LinkWant; waitingFor: string[] }[];
   };
   type LinkWant = "both" | "aControlsB" | "bControlsA" | "none";
   ```

   Whether a peer lets *this* computer control it is read from that peer's `links`. The
   existing `mesh.updated` event covers every change; no new event.
2. **`PUT /v0/mesh/links { a, b, want, idempotencyKey }`** → per end
   `"done" | "pending" | "outOfReach"`, plus an overall `failed { reason }` with the mesh
   pairing reasons. The computer carries out what it has reach for (itself; a peer that lets it
   control it, through `links.apply`), creates the link with the existing invitation exchange
   when there is none, and stores the rest as pending when an end is offline. A newer `PUT` for
   the pair replaces a pending one; asking for the current state cancels it. `want: "none"`
   removes the link on both ends, as `DELETE /v0/mesh/nodes/:nodeId` does.
3. **`PUT /v0/mesh/phone { phoneId, name, platform, computers[] }`**, phone credentials only:
   the phone's own report (see Device facts). Kept per device row; shown in `links.phones`.
4. **Phones may revoke their own device** (`DELETE` of their own entry under
   `/v0/mobile-connector`); every other mobile-connector route stays refused to phones.

In team mode routes 2 and 3 are owner-only, as the mesh pairing routes are.

### Peer protocol (`API_P2P.md`): three changes

1. Every mesh procedure declares `access: "link" | "control"`. `MeshRpc` refuses a `control`
   procedure from a caller this node does not let control it, with the new error code
   `forbidden`. A procedure with no declaration is `control` (fail closed).
   - `link`: record exchange, `wake.send`, `pairing.forget`, the Bible change notice.
   - `control`: Mesh Delegation, Mesh Transfers, ComfyUI, `links.apply`, and every other entry
     point a peer can reach (Peer Messaging included). API_P2P.md lists each one.
2. The record gains the optional `links` part above.
3. `links.apply` (control): one step on the callee: `setControl { peer, peerControlsThis }`,
   `createInvitation`, `acceptInvitation { code }`, or `removePeer { peer }`.

Agent tools: `list_nodes` shows each direction; delegation, transfer and ComfyUI tools refuse
early with one sentence: "Studio PC does not let this computer use it. Change it in Settings ›
Devices."

Storage: a column for `peerControlsThis` on the peers (existing links default to `true`), a small
table for pending pair changes, and one for phone reports. Migrations follow the repo's rules.

### Carrying out a pair change (agent and phone use the same steps)

1. Read both ends' current arrows. Nothing to change → done.
2. No link and one is wanted: `createInvitation` on one end, `acceptInvitation` on the other
   (directly, or through `links.apply`). On `unreachable`, try once the other way round (v1).
3. `setControl` on each end to match `want`; `none` → `removePeer` on both ends.
4. An end the executor has reach over but cannot reach now → pending, retried when it comes
   online (agent: peer session ready; phone: app foreground or connection change).
5. An end out of reach → `outOfReach`; nothing is stored.

The phone holds credentials for both ends, so it runs these steps itself with the existing
invitation routes and route 2 on each end.

## Desktop (`hermit.bot`, on main after the shadcn merge)

- **State** (`happy-desktop-state`): a new surface store `happyAgentDevicesStore` over
  `GET /v0/mesh/nodes` and `mesh.updated` that derives tiles, arrows, pending and the devices
  outside the flow, with entity-first actions `linkWantRequest(a, b, want)` and
  `linkWantRetry(a, b)` and typed output events. Retried requests reuse one idempotency key. The mesh store keeps the list and
  wake; the add-device store gains the `"phone"` side (v1).
- **UI** (`happy-desktop-ui`): `DeviceMap` (tiles, arrows, outside-the-flow strip, pair popover,
  tile settings) built from stock shadcn parts (Card or Item tiles, Popover, ToggleGroup or
  RadioGroup, Badge, Alert, Button) and lucide platform icons; arrows in one SVG layer. A
  Blueprint page with fixtures for every state above. `HappyAgentDeviceAddDialog` gains **Use
  your phone**.
- **App** (`happy-desktop-app`): `AppDevicesSettings` composes the map above the list.
- **Direct switch**: remove the `directConnection` experiment; Mobile access and onboarding use
  Direct first, Relay second (`experimentsStore.ts`, `AppHappyAgentSettingsView.tsx`,
  `HappyAgentOnboardingBoundary.tsx`, `AppMobilePairing.tsx`).
- **Client**: vendor the agent client built from the agent worktree.
- **Docs**: `docs/devices.md` §3 and §7: the scan, the map, the code as fallback, no experiment.

## iPhone (`hermit-mobile/packages/happy-ios`)

- `HappyCore`: `phoneId` generated once and kept in the Keychain; `DeviceGraph.swift` (wire
  types; merges what every paired computer reports; the phone's own reach); `DeviceChanges.swift`
  (the steps above, the outbox in app storage, run on foreground and on connection changes;
  sends the phone's report, `PUT /v0/mesh/phone`, to every computer after each pairing and on
  foreground).
- `HappyUI`: `DeviceMapView` (UIKit, drawn with Core Animation layers), the pair sheet, tile
  settings, the question after a scan. `DevicesViewController` hosts the
  map above the existing list. **Settings › Devices › Add a computer** opens the scanner.
- Strings in the 10 languages `Devices` already covers.

## Android (`hermit-mobile/packages/happy-android`)

Same as iOS, plus the Devices screen it lacks: `agent/DeviceGraph.kt`, `agent/DeviceChanges.kt`,
`ui/connection/DeviceMap.kt` (Compose Canvas), the Devices row in agent settings, the question
after pairing in `PairingFlow` / `PairingScreen`, `phoneId` in the Keystore, the phone report, a
per-request deadline for accept (60 s), strings in 10 languages.

## Verification

- **Agent**: three daemons on this Mac (A, B, C) plus phone credentials paired to each, driven
  over HTTP. Walk: link A↔B with a code; set A→B only and prove B's delegation, transfer and
  ComfyUI calls into A are refused with `forbidden` while A's into B work; B asking for B→A gets
  `outOfReach`; A grants it; link A↔C, stop C, ask A for "only C uses A" (C's side must
  change, A has reach), see `pending`, start C, see it applied without any client call; the
  phone outbox does the same for a new link with an offline computer; the phone report shows up in `links.phones` and in the
  peers' copies; `none` removes the link on both ends.
- **Desktop**: typecheck and build; Blueprint pages for every map state looked at in light,
  dark and one palette; the app through `gymElectronLaunch` against the three daemons.
- **Phones**: iOS simulator and Android emulator builds, the map against the three daemons, the
  question after a pairing driven by the same HTTP calls when the simulator cannot scan.
- **Owner's hands**: the real iPhone scan and a real second computer. Not to be reported as
  verified by agents.

## Build plan (Neon through Paseo, at most three heavy agents at once on this Mac)

| Wave | Agents | Where | Depends on |
| --- | --- | --- | --- |
| S | S1 chat/shell/cmdk, S2 pages/Gen UI/palettes, then S3 full check | shadcn worktree | — |
| — | main session: commit, rebase, sync shadcn to main | | S |
| A | A1 agent contract and daemon | `hermit-agent` worktree from origin/main | owner's API.md authorization |
| M, D | M1 iOS, M2 Android, D1 desktop | `hermit-mobile` worktree; `hermit.bot` worktree from the new main | A1; D1 also the shadcn sync |
| V | integration check, fixes; main session syncs agent, desktop, mobile to main in that order | | all |

The main checkouts of hermit.bot and hermit-mobile hold someone else's uncommitted chat
wallpaper work; nothing here touches them.
