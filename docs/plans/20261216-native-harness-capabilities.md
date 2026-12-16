# Native Harness Capabilities — Hexagonal Architecture & Implementation Spec

Date: 2026-12-16
Status: Approved for architecture; Phase 1–3 implementation in progress via Gauntlet Loop.

## 1. Goal

Support every harness's real native capabilities (rewinding, file checkpoints, warm stopping & resuming, mid-turn steering, forking, native compaction, native slash commands, interactive user-input dialogs, plans, and external session attachment) in a scalable, future-proof **Hexagonal (Ports & Adapters)** architecture — with **zero vendor/harness branching in the desktop UI** and **native-first file rewind** whenever a harness supports it.

## 2. Verified Native Harness Capabilities (Primary-Source Research)

Verified directly against the installed SDKs and binaries in `hermit-agent` on 2026-12-16:

- `@anthropic-ai/claude-agent-sdk` (`packages/happy-providers/node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts`)
- `@openai/codex@0.160.1` (`codex app-server generate-json-schema`)
- `@agentclientprotocol/sdk` v1 & v2 (`dist/schema/types.gen.d.ts`, `dist/v2/schema/types.gen.d.ts`)
- OpenCode (`anomalyco/opencode`) & Pi (`pi-coding-agent`)

| Harness                                                          | Storage / History Model                                                                  | Conversation Rewind                                                                                                    | File Rewind                                                                                                                                                                                                                                       | Fork                                                                                | Compaction                                                  | External Sessions                                                   | Commands & Dialogs                                                                    |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Claude Code** (`claude-agent-sdk`)                             | Append-only JSONL DAG (`uuid` + `parentUuid`)                                            | Non-destructive: `resume` + `resumeSessionAt` (kept turn's **last chain entry UUID**) + `resumeDropsTurn` safety guard | **Native:** `enableFileCheckpointing: true` + `query.rewindFiles(userMessageUuid, { dryRun })` → `{ canRewind, filesChanged, insertions, deletions, skippedLinks }`. Tracks tool edits (`Edit`/`Write`) only; not `Bash`; forks drop file history | **Native:** `forkSession(id, { upToMessageId, title })`                             | Native auto-compact inside CLI + SDK compact                | `listSessions({ dir })`, `getSessionInfo()`, `getSessionMessages()` | `supportedCommands()`, `onUserDialog` / `onElicitation`, `TodoWrite`                  |
| **Codex** (`@openai/codex@0.160.1` `app-server`)                 | Paginated thread/turn store                                                              | **Native in-place:** `thread/revert({ threadId, beforeTurnId })` _(replaces older `thread/rollback`)_                  | **None in `app-server`** (`ThreadRevertParams`: _"This only changes persisted conversation history. It does not revert local file changes."_) → Hermit fallback snapshot                                                                          | **Native:** `thread/fork({ threadId, lastTurnId, excludeTurns: true })` (inclusive) | **Native:** `thread/compact/start({ threadId })`            | `thread/list`, `thread/turns/list`, `thread/items/list`             | `skills/list`, `item/tool/requestUserInput`, `turn/plan/updated`, `turn/diff/updated` |
| **OpenCode** (`opencode acp`)                                    | Messages/parts + soft `session.revert` pointer _(native HTTP; not yet exposed over ACP)_ | Fallback: Hermit canonical tree + replay on new ACP session (until ACP Rewind RFD)                                     | Fallback: Hermit hidden bare git snapshot (isolated per workspace)                                                                                                                                                                                | `session/fork` when advertised, else Hermit clone + replay                          | Handoff summary + fresh ACP session                         | `session/list` + `session/resume` / `session/load` when advertised  | `availableCommands` / `available_commands_update`, `plan` / `plan_update`             |
| **Antigravity** (`agy acp`)                                      | ACP session; `antigravityHappyOnly` strips native tools except `search_web`              | Fallback: Hermit canonical tree + replay                                                                               | Fallback: Hermit hidden bare git snapshot                                                                                                                                                                                                         | `session/fork` if advertised, else Hermit clone + replay                            | Handoff summary + fresh ACP session                         | `session/list` if advertised                                        | `availableCommands`, `plan`                                                           |
| **Generic ACP** (`acp`)                                          | Dynamic via `initialize.agentCapabilities`                                               | Dynamic (fallback until ACP Rewind RFD)                                                                                | Fallback: Hermit hidden bare git snapshot                                                                                                                                                                                                         | Dynamic (`session.fork`)                                                            | Handoff summary                                             | Dynamic (`session/list`, `session/resume`, `session/load`)          | Dynamic (`availableCommands`, `plan`)                                                 |
| **Happy Harness** (direct APIs: Anthropic, Codex, Grok, Bedrock) | Canonical Happy transcript + opaque vendor/encrypted blocks                              | Native tree switch + active context replacement                                                                        | Fallback: Hermit hidden bare git snapshot                                                                                                                                                                                                         | Native clone of records up to checkpoint                                            | Native vendor compaction (`04-inference-and-compaction.md`) | N/A                                                                 | Happy modules                                                                         |

## 3. Architectural Decisions (Owner-Confirmed)

1. **Hexagonal Architecture with Segregated Capability Ports (ISP):**
    - Stop funneling first-party drivers (`ClaudeCodeAdapter`, `CodexAppServerAdapter`) through a fake ACP translation layer (`AcpAgentConnection`).
    - Extract shared foreign-harness infrastructure into `packages/happy-providers/sources/harness/`:
        - `ForeignSessionLedger` — per-turn checkpoint ledger (`{ checkpoints[], activeIndex, nativeSessionId, cwd, consumed, fingerprint }`), atomic disk persistence, backward-compatible read of legacy single-record JSON files.
        - `ProcessTreeSupervisor` — **warm-stop**: sends native interrupt/cancel first; keeps the adapter process alive if the turn settles cleanly within `CANCEL_GRACE_MS` and `processGroups()` confirms zero lingering descendant processes; hard-kills the full process tree only on timeout or orphaned children.
        - `McpToolBridge` — loopback HTTP MCP bridge for Happy's tools.
        - `RateLimitRetryPolicy` — bounded 429 retry before first reported event.
    - Define orthogonal optional ports in `packages/happy-providers/sources/core/HarnessPorts.ts`:
        - `SteeringPort` (`steer`)
        - `RewindPort` (`supports: { conversation, files, fileCoverage, dryRun }`, `rewind(ctx, opts)`)
        - `ForkPort` (`fork(ctx, opts)`)
        - `CompactionPort` (`mode: "native" | "handoff"`, `compact(ctx, opts)`)
        - `NativeCommandsPort` (`list()`, `onChanged()`, `invoke()`)
        - `ExternalSessionsPort` (provider-level: `list()`, `read()`)
        - `HarnessCallbacks` (outbound adapter → core: `requestPermission`, `requestUserInput`, `reportPlan`, `onCommandsChanged`, `onDiffUpdated`)
    - Expose optional `readonly ports?: HarnessSessionPorts` on `BaseSession` and `readonly externalSessions?: ExternalSessionsPort` on `BaseProvider` (100% additive and compatible with frozen `@slopus/happy-agent-base@0.0.69`).

2. **Native-First File Rewind + Selective Git Snapshot Fallback:**
    - **Priority 1 (Native):** When `session.ports?.rewind?.supports.files === true` AND every turn since the target checkpoint ran continuously on that same non-forked native harness session, delegate file rewind (and `dryRun` preview) directly to the harness (`query.rewindFiles(nativeUserMessageId, { dryRun })` on Claude Code). Report `fileCoverage: "harness_tracked_tools"` honestly so the UI discloses that shell side effects aren't tracked.
    - **Priority 2 (Workspace Snapshot Fallback):** When the harness has no native file rewind (Codex, Happy Harness, ACP/OpenCode/Antigravity), or turns crossed harnesses, or the session was forked (dropping Claude's file-history), use `WorkspaceCheckpointStore`:
        - Isolated bare git repo at `~/.happy/agent/snapshots/<workspaceId>.git` (`GIT_DIR` + `GIT_WORK_TREE` — never touches project `.git/`, index, `HEAD`, or reflog).
        - Captures tree SHAs via temporary `GIT_INDEX_FILE` + `git write-tree` before each turn (respecting `.gitignore` and skipping oversized untracked blobs).
        - Restores **only** files that differ via `git diff-tree` (preserving mtimes of untouched files; never blanket `checkout-index -a -f`).
        - Always captures a pre-rewind snapshot so **Redo / Undo Rewind** can restore files cleanly.

3. **Industry-Standard Non-Destructive History Tree (Append-Only Lineage + Active Head + Soft Revert):**
    - Never hard-delete rewound runs from durable history.
    - Store per-turn checkpoints (`runId`, `parentRunId`, `historyEpoch`, `workspaceTreeSha`, `harnessRouteKey`, `nativeSessionId`, `nativeUserMessageId`, `nativeTurnEndId`) and branch head state (`activeHeadRunId`, `softRevertTargetRunId`, `preRevertWorkspaceTreeSha`) in SQLite inside `HarnessesModule`.
    - Rewinding moves `activeHeadRunId` to the ancestor and records a soft-revert pointer so `/redo` (undo rewind) restores both conversation and files until a new prompt creates a sibling branch.
    - Preserves cost/token accounting, audit history, and monotonic SSE cursors across multiplayer desktop & mobile clients.

4. **End-to-End Closed Capability Contract (Zero UI Harness Branching):**
    - Daemon computes closed `AgentCapabilities` directly from the active route's ports + workspace snapshot availability and publishes it on `AgentBootstrapResponse` / `agent.updated`.
    - Each `HistoryRun` carries optional `checkpoint: { id, canRewindConversation, canRewindFiles, fileCoverage, canFork }`.
    - `happy-desktop-state` and `happy-desktop-ui` render rewind scopes (code + chat, chat only, code only, with dry-run file preview), redo, fork, native slash commands, interactive user prompts, and external session import strictly from these closed types.

## 4. Phased Implementation Plan & Repo Gates

### Phase 1 — `packages/happy-providers` (workspace-linked, immediate)

- **1A:** `core/HarnessPorts.ts` + `harness/` (`ForeignSessionLedger`, `ProcessTreeSupervisor`, `McpToolBridge`, `RateLimitRetryPolicy`).
- **1B:** First-class `ClaudeCodeAdapter` (direct Claude Agent SDK, `enableFileCheckpointing`, `rewindFiles`, `resumeSessionAt`/`resumeDropsTurn`, `forkSession`, `listSessions`/`getSessionMessages`, `supportedCommands`, `onElicitation`, warm stop).
- **1C:** First-class `CodexAppServerAdapter` (direct `codex app-server` v2: `turn/steer`, `thread/revert`, `thread/fork`, `thread/compact/start`, `thread/list`/`turns/list`/`items/list`, `skills/list`, `item/tool/requestUserInput`, `turn/plan/updated`, `turn/diff/updated`, warm stop).
- **1D:** Upgraded `AcpAdapter` (`opencode`, `antigravity`, `acp`) using shared `harness/` infra + dynamic capability probing (`session/fork`, `session/list`, `available_commands_update`, `plan`, warm stop), preserving `antigravityHappyOnly`.

### Phase 2 — `packages/happy-agent-modules` (no `API.md` or `happy-agent-base` edits needed, immediate)

- **2A:** `HarnessesModule` (taking only other modules per `AGENTS.md`, no `*Host` interfaces, child processes via `hiddenChildProcess.ts`):
    - `WorkspaceCheckpointStore` (isolated hidden bare git repo + selective `diff-tree` restore + pre-rewind redo snapshot)
    - `TurnCheckpointLedger` SQLite Drizzle schema + new immutable migration
    - `RewindOrchestrator` (native-first file rewind + fallback, dryRun, redo, fork via `agents.create({ initialContext })`, external session list/import, `capabilities(agentId)`)
- **2B:** Wire into existing daemon modules (immediately live with current `API.md` & desktop app):
    - `ConfigModule`: construct first-class `ClaudeCodeAdapter`, `CodexAppServerAdapter`, `AcpAdapter`, and route `HarnessCallbacks` (`requestPermission`, `requestUserInput`, `reportPlan`, `onCommandsChanged`).
    - `SlashCommandsModule`: register `HarnessesModule` as a `SlashCommandOwner` so native harness slash commands surface in the composer immediately.
    - `UserInputModule`: accept structured `requestUserInput` prompts from harnesses (Codex `item/tool/requestUserInput`, Claude user dialogs) into the existing question UI.
    - `CompactionsModule`: native `CompactionPort` (`thread/compact/start`) works through existing `/compact`.

### Phase 3 — Gates Requiring Explicit Owner Sign-Off (per `hermit-agent/AGENTS.md`)

Before modifying frozen/gated boundaries, confirm these three items:

1. **`packages/happy-agent/API.md` + `@slopus/happy-agent-client`:** Authorize adding:
    - `capabilities` (optional) on `Agent` / `AgentBootstrapResponse` / `agent.updated`
    - `checkpoint` (optional) on `HistoryRun`
    - `POST /v0/agents/:agentId/rewind` (`{ targetRunId, scope: "conversation" | "files" | "both", dryRun?: boolean }`)
    - `POST /v0/agents/:agentId/redo` (`{ mutationId?: string }`)
    - `POST /v0/agents/:agentId/fork` (`{ upToRunId?: Cuid2, title?: string, mutationId?: string }`)
    - `GET /v0/harnesses/:harnessId/sessions` & `POST /v0/harnesses/:harnessId/sessions/import`
    - Event `agent.rewound` (additive, protocol v37 / capability flag `capabilities.harnessControls`)
    - Pack and vendor `@slopus/happy-agent-client` into `hermit.bot` via `pnpm agent-client:vendor`.
2. **`packages/happy-agent-base` (frozen, pinned `npm:@slopus/happy-agent-base@0.0.69`):**
    - Fork, File-only Rewind, External Session Import, Native Slash Commands, Native Compaction, and Interactive Dialogs require **zero** `happy-agent-base` changes.
    - **In-place conversation rewind** (`scope: "conversation" | "both"` on an existing `agentId`) requires adding one minimal primitive `Agent.replaceContext(ctx, messages)` / `AgentSystem.replaceContext(ctx, agentId, messages)` in `happy-agent-base` and switching `@slopus/happy-agent-base` to `workspace:*` in `hermit-agent` (matching `@slopus/happy-providers`). Without it, conversation rewind can either fork-to-new-agent or wait for this approval.
3. **`hermit.bot` desktop state & UI layer:**
    - Currently `hermit.bot` has 63 uncommitted files on `main` (shadcn/scroll-area migration). Confirm whether to layer the new `happy-desktop-state` + `happy-desktop-ui` rewind/fork/attach UI onto that working tree or in a clean branch/worktree.
