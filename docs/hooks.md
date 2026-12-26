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
  `ChatOpened`, `AgentStarted`, `AgentAsked`, `AgentFinished`, `AttentionChanged`, and
  `AppClosing`.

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

## How app hooks are wired

- `happy-desktop-state`'s connection reports live `run.started`, `run.finished` (with its outcome
  and the typed failure the event carries), and `question.created` events; the workspace store
  reports `conversationOpened` as an activity.
- `renderer/appHooks.ts` turns them into app hook events for the conversations that notify (the
  set the Dock badge and completion chime use) and derives `AttentionChanged` from the directory
  snapshot, reporting a state once it has held for 300 ms.
- The window sends each event over the one-way `happy:app-hook:fire` IPC channel.
  `main/appHookEventRead.ts` validates it, `main/appHookNotice.ts` says what hooks are told of each
  event, and `main/appHooks.ts` decides which hooks run, behind two ports
  (`main/appHookPorts.ts`): `appHookFile.ts` reads `~/.happy/desktop/hooks.json`, which the window
  cannot write, and `appHookCommands.ts` runs the commands with the login shell's environment.
  Attention changes run one state at a time, newest last; `AppClosing` hooks may outlive the app.
- The file format, the matcher, reading the file and running a command come from
  `@slopus/happy-agent-hooks`, the package the agent's own hooks use. `pnpm agent-client:vendor`
  vendors it from the agent repository together with the API client.
