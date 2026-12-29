export const RUNTIME_ORDER: readonly string[] = [
    "happy",
    "claude_code",
    "codex_cli",
    "opencode",
    "antigravity",
];

export const DEFAULT_HARNESS_LABELS: Readonly<Record<string, string>> = {
    happy: "Hermit",
    claude_code: "Claude Code",
    codex_cli: "Codex",
    opencode: "OpenCode",
    antigravity: "Antigravity",
};

export function resolveHarnessRuntimeLabel(runtimeId: string, harnessName?: string): string {
    return harnessName ?? DEFAULT_HARNESS_LABELS[runtimeId] ?? runtimeId;
}

export function compareHarnessRuntimeOrder(
    leftId: string,
    leftLabel: string,
    rightId: string,
    rightLabel: string,
): number {
    const leftIdx = RUNTIME_ORDER.indexOf(leftId);
    const rightIdx = RUNTIME_ORDER.indexOf(rightId);
    if (leftIdx >= 0 && rightIdx >= 0) return leftIdx - rightIdx;
    if (leftIdx >= 0) return -1;
    if (rightIdx >= 0) return 1;
    return leftLabel.localeCompare(rightLabel);
}

export function fallbackModelSlug(modelId: string): string {
    const slash = modelId.indexOf("/");
    return slash >= 0 ? modelId.slice(slash + 1) : modelId;
}
