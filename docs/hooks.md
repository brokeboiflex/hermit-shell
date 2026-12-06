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

## How app hooks are wired

- `happy-desktop-state`'s connection reports live `run.started`, `run.finished` (with its
  outcome), and `question.created` events; the workspace store reports `conversationOpened` as
  an activity.
- `renderer/appHooks.ts` turns them into app hook events for the conversations that notify (the
  set the Dock badge and completion chime use) and derives `AttentionChanged` from the directory
  snapshot, reporting a state once it has held for 300 ms.
- The window sends each event over the one-way `happy:app-hook:fire` IPC channel.
  `main/appHooks.ts` validates it, reads `~/.happy/desktop/hooks.json` (which the window cannot
  write), and runs the matching commands with the login shell's environment. Attention changes run
  one state at a time, newest last; `AppClosing` runs detached when the app quits.
