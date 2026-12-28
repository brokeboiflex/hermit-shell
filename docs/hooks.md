# Hooks

Hermit runs two kinds of hooks. The full reference ships with Hermit Agent as
`~/.happy/docs/hooks.md` (source: `docs/hooks.md` in the agent repository).

- **Agent hooks** run inside Hermit Agent's loop, on the computer the agent runs on, in the Claude
  Code and Codex format: `hooks.json` beside the agent's `happy.toml`, `[hooks]` in that file, and
  `[hooks]` in a trusted project's `happy.toml`. Events: `SessionStart`, `UserPromptSubmit`,
  `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `Notification`, `Stop`, `StopFailure`,
  `SubagentStart`, `SubagentStop`, `PreCompact`, `PostCompact`, `Interrupt`, `SessionEnd`.
- **App hooks** run in Hermit Desktop, on the computer where the app is open, for agents on any
  connected computer. They live in `~/.happy/desktop/hooks.json`, in the same shape, and fire on
  `ChatOpened`, `AgentStarted`, `AgentAsked`, `AgentFinished`, `UsageLimitReset`,
  `AttentionChanged`, and `AppClosing`.

`AttentionChanged` is the event for a status light: it reports the most urgent state across every
listed conversation (`asking`, then `working`, then `unread`, then `idle`), only when it changes. Its matcher tests
the state, so one group per color is enough:

```json
{
    "hooks": {
        "AttentionChanged": [
            {
                "matcher": "asking",
                "hooks": [
                    {
                        "type": "command",
                        "command": "/Applications/OpenRGB.app/Contents/MacOS/OpenRGB --mode static --color FF2000",
                        "commandWindows": "\"C:\\Program Files\\OpenRGB\\OpenRGB.exe\" --mode static --color FF2000"
                    }
                ]
            },
            {
                "matcher": "idle",
                "hooks": [
                    {
                        "type": "command",
                        "command": "/Applications/OpenRGB.app/Contents/MacOS/OpenRGB --profile Idle",
                        "commandWindows": "\"C:\\Program Files\\OpenRGB\\OpenRGB.exe\" --profile Idle"
                    }
                ]
            }
        ]
    }
}
```

## When an agent runs out of quota

`AgentFinished` matches the outcome and, for a failed run, its reason. `usage_limit` is one account
out of quota; `no_account_available` is a pool with no usable account left. A pool that
moves on to another account does not fail, so it fires nothing.

```json
{
    "hooks": {
        "AgentFinished": [
            {
                "matcher": "usage_limit|no_account_available",
                "hooks": [
                    {
                        "type": "command",
                        "command": "osascript -e 'display notification \"An agent is out of quota\" with title \"Hermit\"'"
                    }
                ]
            }
        ]
    }
}
```

stdin then also carries `happy_failure_kind`, `happy_failure_message`, `happy_provider_id`,
`happy_provider_name`, and `happy_resets_at` (Unix milliseconds, `null` when the provider did not
say), the same fields the agent's `StopFailure` hook gets. A daemon that predates them sends no
reason, and then only the outcome matches. The matcher passes when the outcome or the reason
matches; one that starts by excluding a name, such as `^(?!failed)`, passes only when neither is
excluded. Write the exclusion at the start: one placed elsewhere is tested like any other pattern. The agent's own `StopFailure` hook takes the same matcher
on the computer the agent runs on.

## When a usage limit resets

`UsageLimitReset` fires when a limit that was spent has started over, once the provider reports it
below 100% after its reset time. Its matcher tests the account's ID, such as `claude`, and the limit:
`fiveHour`, `weekly`, `monthly`, `fableWeekly`, or the ID of a limit on part of the account:

- Claude: `weekly-model-<name>` and `weekly-surface-<name>`, such as `weekly-model-opus`.
- Codex: `<feature>-fiveHour`, `<feature>-weekly`, `code-review-weekly`, and `spend`.
- Codex and Grok, when no length is named: `account-primary`, `account-secondary`, and `current-period`.
- Antigravity: the IDs `agy usage --output-format json` prints, such as `gemini-weekly`.
- OpenCode Go: `go-fiveHour`, `go-weekly`, and `go-monthly`.

A matcher of plain names is exact, so `weekly` leaves these out.

```json
{
    "hooks": {
        "UsageLimitReset": [
            {
                "hooks": [
                    {
                        "type": "command",
                        "command": "osascript -e 'display notification \"A usage limit has reset\" with title \"Hermit\"'"
                    }
                ]
            }
        ]
    }
}
```

stdin carries `computer`, `happy_agent_id`, `happy_provider_id`, and `limit`.

- The daemon reads a spent account again about 30 seconds after each spent limit resets. A daemon
  older than this hook waits for the last one when several are spent.
- Claude, Codex, Grok, Antigravity, and OpenCode Go subscriptions are covered. API keys announce no
  usage, and neither does a daemon older than protocol 29.
- Antigravity needs `agy` 1.5.22 or newer. It is read only when someone opens the model menu or the
  Usage page and after a spent limit resets, since Google names no interval for polling it. A limit
  that was spent since the last such read is not known, so its reset is not reported.
- Checking never spends tokens. If Claude throttles its usage page, the reset is reported once the
  page answers again. A Claude setup token cannot read that page, so its resets are reported only
  when the account is next used.
- A limit the provider restarts early is reported only once its original reset time has passed.
- With "Check usage" off on the Usage page, a reset is reported only once a reply shows it.
- The app must be open at the reset. An account used on two connected computers fires once for each.

## How app hooks are wired

- `happy-desktop-state`'s connection reports live `run.started`, `run.finished` (with its outcome
  and the typed failure the event carries), and `question.created` events; the workspace store
  reports `conversationOpened` as an activity.
- `renderer/appHooks.ts` turns them into app hook events for the conversations that notify (the
  set the Dock badge and completion chime use) and derives `AttentionChanged` from the directory
  snapshot, reporting a state once it has held for 300 ms.
- `renderer/usageLimitResets.ts` listens to the `provider.usage.updated` events each connection
  receives and reports a spent limit measured below 100% after its reset time. It reads the
  daemon's held readings (`GET /v0/usage`) on connecting and after a gap in the events, never polls,
  and never makes the daemon ask a provider.
- The window sends each event over the one-way `happy:app-hook:fire` IPC channel.
  `main/appHookEventRead.ts` validates it, `main/appHookNotice.ts` says what hooks are told of each
  event, and `main/appHooks.ts` decides which hooks run, behind two ports
  (`main/appHookPorts.ts`): `appHookFile.ts` reads `~/.happy/desktop/hooks.json`, which the window
  cannot write, and `appHookCommands.ts` runs the commands with the login shell's environment.
  Attention changes run one state at a time, newest last; `AppClosing` hooks may outlive the app.
- The file format, the matcher, reading the file and running a command come from
  `@slopus/happy-agent-hooks`, the package the agent's own hooks use. `pnpm agent-client:vendor`
  vendors it from the agent repository together with the API client.
