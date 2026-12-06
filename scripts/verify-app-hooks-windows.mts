// Runs Hermit Desktop's app hook runner (main/appHooks.ts) for real on this machine and checks
// what Windows makes different: cmd.exe, commandWindows, the HAPPY_ATTENTION variable in cmd
// syntax, stdin JSON, a quoted Program Files executable (the documented OpenRGB command's shape),
// attention states landing newest last, and AppClosing. `node scripts/verify-app-hooks-windows.mts`.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    AppHooksRunner,
    appHookEventRead,
} from "../packages/happy-desktop-electron/sources/main/appHooks.ts";

const windows = process.platform === "win32";
const dir = mkdtempSync(join(tmpdir(), "app-hooks-win-"));
const log = join(dir, "log.txt");
const node = JSON.stringify(process.execPath);
const failures: string[] = [];
const check = (name: string, ok: boolean, detail: unknown): void => {
    console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` -> ${JSON.stringify(detail)}`}`);
    if (!ok) failures.push(name);
};
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Appends "<tag> <stdin>" to the log; a slow tag sleeps first, to race the next state.
const recorder = join(dir, "record.mjs");
writeFileSync(
    recorder,
    `import { appendFileSync } from "node:fs";
    const [tag, slow] = process.argv.slice(2);
    let d = ""; process.stdin.on("data", (c) => (d += c)).on("end", () => {
        setTimeout(() => appendFileSync(${JSON.stringify(log)}, tag + " " + d.trim() + "\\n"), slow ? 1500 : 0);
    });`,
);
const record = (tag: string, slow = false) =>
    `${node} ${JSON.stringify(recorder)} ${tag}${slow ? " slow" : ""}`;

const programDir = windows
    ? join(process.env.ProgramFiles ?? "C:\\Program Files", "Hook Test")
    : join(dir, "Program Files", "Hook Test");
mkdirSync(programDir, { recursive: true });
const argsFile = join(dir, "openrgb-args.txt");
const fake = join(programDir, windows ? "fake-openrgb.cmd" : "fake-openrgb");
writeFileSync(
    fake,
    windows ? `@echo off\r\necho %*> "${argsFile}"\r\n` : `#!/bin/sh\necho "$@" > '${argsFile}'\n`,
    { mode: 0o755 },
);
const envFile = join(dir, "attention-env.txt");

const hooksPath = join(dir, "hooks.json");
writeFileSync(
    hooksPath,
    JSON.stringify({
        hooks: {
            AttentionChanged: [
                // A slow "asking" command must not land after the "idle" that replaced it.
                {
                    matcher: "asking",
                    hooks: [
                        {
                            type: "command",
                            command: "exit 1",
                            commandWindows: record("asking", true),
                        },
                    ],
                },
                {
                    matcher: "idle",
                    hooks: [{ type: "command", command: "exit 1", commandWindows: record("idle") }],
                },
                {
                    matcher: "working",
                    hooks: [
                        // The documented OpenRGB shape: one quoted executable, then arguments.
                        { type: "command", command: `"${fake}" --mode static --color FF2000` },
                        // A one-line command reading the state from the environment, cmd syntax.
                        {
                            type: "command",
                            command: `echo $HAPPY_ATTENTION > "${envFile}"`,
                            commandWindows: `echo %HAPPY_ATTENTION%> "${envFile}"`,
                        },
                    ],
                },
            ],
            AgentAsked: [
                {
                    matcher: "permission",
                    hooks: [
                        {
                            type: "command",
                            command: record("asked"),
                            commandWindows: record("asked"),
                        },
                    ],
                },
            ],
            AppClosing: [
                {
                    hooks: [
                        {
                            type: "command",
                            command: record("closing"),
                            commandWindows: record("closing"),
                        },
                    ],
                },
            ],
        },
    }),
);
if (!windows) {
    // On other systems `command` runs; point the recorder commands there too.
    const parsed = JSON.parse(readFileSync(hooksPath, "utf8"));
    for (const groups of Object.values(parsed.hooks) as {
        hooks: { command: string; commandWindows?: string }[];
    }[][])
        for (const group of groups)
            for (const hook of group.hooks)
                if (hook.commandWindows?.includes("record.mjs")) hook.command = hook.commandWindows;
    writeFileSync(hooksPath, JSON.stringify(parsed));
}

const reports: string[] = [];
const runner = new AppHooksRunner({
    path: hooksPath,
    environment: () => process.env,
    report: (message) => reports.push(message),
});
const fire = (raw: unknown) => {
    const event = appHookEventRead(raw);
    if (!event) throw new Error(`rejected ${JSON.stringify(raw)}`);
    runner.fire(event);
};
const conversation = {
    happyAgentId: "local",
    computer: "Gaming PC",
    sessionId: "s1",
    title: "Fix it",
    cwd: "C:\\code\\app",
};

fire({ event: "AttentionChanged", state: "working", asking: 0, unread: 0, working: 1 });
await wait(1500);
fire({ event: "AttentionChanged", state: "asking", asking: 1, unread: 0, working: 0 });
await wait(100);
fire({ event: "AttentionChanged", state: "idle", asking: 0, unread: 0, working: 0 });
fire({
    event: "AgentAsked",
    conversation,
    ask: "question",
    askingAgentId: "a1",
    question: "Which?",
});
fire({
    event: "AgentAsked",
    conversation,
    ask: "permission",
    askingAgentId: "a1",
    question: "Allow?",
});
await wait(4000);
await runner.closing();
await wait(2500);

const lines = (() => {
    try {
        return readFileSync(log, "utf8").trim().split(/\r?\n/u);
    } catch {
        return [];
    }
})();
const tags = lines.map((line) => line.split(" ")[0]);
const read = (path: string) => {
    try {
        return readFileSync(path, "utf8").trim();
    } catch {
        return "";
    }
};
check(
    "the quoted Program Files executable gets its arguments",
    read(argsFile) === "--mode static --color FF2000",
    read(argsFile),
);
check("a one-line command reads HAPPY_ATTENTION", read(envFile) === "working", read(envFile));
check(
    "attention states land newest last",
    tags.indexOf("asking") !== -1 && tags.indexOf("asking") < tags.indexOf("idle"),
    tags,
);
check(
    "the matcher selects only permission asks",
    tags.filter((tag) => tag === "asked").length === 1,
    tags,
);
const asked = lines.find((line) => line.startsWith("asked "));
check(
    "stdin carries the event as JSON",
    asked !== undefined &&
        JSON.parse(asked.slice(6)).question === "Allow?" &&
        JSON.parse(asked.slice(6)).computer === "Gaming PC",
    asked,
);
check("AppClosing runs when the app quits", tags.includes("closing"), tags);
check("no runner problems were reported", reports.length === 0, reports);

runner.close();
rmSync(dir, { recursive: true, force: true });
if (windows) rmSync(programDir, { recursive: true, force: true });
console.log(failures.length === 0 ? "ALL PASSED" : `FAILED: ${failures.join("; ")}`);
process.exit(failures.length === 0 ? 0 : 1);
