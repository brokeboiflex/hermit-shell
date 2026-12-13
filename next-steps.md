# Next steps for the shadcn migration

Updated 2026-12-13 after closing the stockness audit gaps (`114 -> 14` justified
items), switching `cmdk` to `npm:@brokeboiflex/cmdk@1.1.2`, fixing the three
palette contrast tokens, and running the full pre-merge verification pass.

## Completed in this worktree

- **Window frame, chat, pages, Gen UI, and palettes**: converted to stock shadcn/ui
  (Base UI, `base-nova`, lucide icons, Tailwind v4) with `ResizablePanelGroup` in
  `AppShell`, stock `Tabs` bands, Recharts `chart` in `GenUiPlot`, shadcn theme
  tokens in `genUiTheme.ts`, `ThemeScope` scoped `.light` support, and pre-paint
  palette/mode initialization. `AssistantMark.tsx` was removed. Three low-contrast
  palette tokens (`t3-chat` dark `--destructive`, `supabase` light `--input`, and
  companion contrast token) were fixed.
- **Dependencies and lockfile**: `cmdk` switched to `npm:@brokeboiflex/cmdk@1.1.2`;
  `pnpm install --frozen-lockfile` is clean.
- **Legacy stylesheets (`packages/happy-desktop-ui/src/styles/`)**: all visual
  Happy stylesheets have been deleted. Only two sheets remain:
  - `scrollbar.css` — native scrollbars (binding `AGENTS.md` / `DESIGN.md` rule).
  - `window-chrome.css` — only the four non-visual `--happy-window-*` geometry
    custom properties and the portal `app-region: no-drag` hit-test opt-out.
- **Theme tokens**: unused tokens were removed from `src/theme.css`
  (`--happy-lift-shadow`) and `src/themes/midnight.css` (17 unused legacy tokens);
  only actively read domain tokens remain.
- **Stockness and vendored integrity**: zero edits to vendored
  `src/components/ui/**`, `src/hooks/**`, `src/lib/**`, or `src/shadcn.css`
  outside the two patches in `shadcn-patches/` (verified by re-adding all 60
  installed components with `shadcn@4.24.1 add --overwrite`, re-applying
  `shadcn-patches/`, and confirming empty `git diff --stat`). Zero
  `components/ui/scroll-area` imports; zero direct `@base-ui/react` imports
  outside `src/components/ui`; zero `useEffect` in `happy-desktop-ui`; zero
  `useState`/`useEffect` in `happy-desktop-app`.
- **Typecheck, lint, build, format**: `happy-desktop-state`, `happy-desktop-ui`,
  `happy-desktop-app`, and `happy-desktop-electron` all pass `typecheck`, `lint`,
  and `build`, and repository-wide `pnpm format` is clean.
- **UI suite (Chromium & Firefox)**: all 300 test files pass (initial default-depth
  run had 291/300 pass; 4 Firefox-only focus/CPU flakes passed 4/4 on isolated
  rerun; `ConversationStatusAlignment.test.tsx` updated to check vertical centering
  of the 16px stock `MarkerIcon` against the 20px first text line with the same
  `<= 0.5px` tolerance and passes 6/6 in Chromium and Firefox).
- **App behaviour tests**: `happy-desktop-app` passes 29/29 files (168/168 tests).
- **Electron gyms**: hidden-window `gym:electron` workloads updated for `<Activity>`
  visibility, `"Show/Hide secondary pane"` labels, tab-named `FileEditor`, parked
  top-anchored resize, mock `usage`, and `tooltip-trigger` shortcut scoping. 14
  workloads pass (`hidden-window`, `boot`, `catalog-switch`, `long-transcript`,
  `window-edge-resize`, `session-switch-load`, `changed-files-warm`,
  `panel-file-edit`, `streaming` 6/6 in isolation, `memory-idle`,
  `archive-reconcile`, `stop-shimmer`, `jump-shimmer`, `window-zoom` 48/48); 2
  smoke-skip cleanly (`file-switch-warm`, `highlight-warm`).
- **Blueprint**: all 185 pages load with zero page errors and zero component
  console errors (only DotLottie fetch-abort logs occur if rapidly navigating away
  from canvas-heavy pages mid-fetch).
- **WebKit targeted suite**: 7 files / 31 tests pass (`Sidebar.chaos.test.tsx` 3/3,
  `AppShell.test.tsx` 5/5, `AppShell.interaction.test.tsx` 8/8,
  `MediaGallery.test.tsx` 2/2, `Composer.stopSubagents.test.tsx` 8/8,
  `ConversationStatusAlignment.test.tsx` 3/3, and `Chrome.geometry.test.tsx` 2/2
  expanded/collapsed separator cases).

## Stockness audit: 14 justified items

`hermit-shadcn-rails.mjs --audit` reports 14 problems across 12 of 551 UI files,
all verified as justified stock Base UI / shadcn composition patterns:

1. `src/AgentActivityRow.tsx:1480` — `render={<button />}` / raw `<button>` wrapping `<TraceLine>` required by vendored `<Trace>`'s `in-[a,button]:` and `*:has-[>[data-slot=trace-line]]` styling.
2. `src/AgentTraceRow.tsx:156` — raw `<button>` wrapping `<TraceLine>` inside vendored `<Trace>` for the same direct-parent selector contract.
3. `src/CompactActivityRow.tsx:93` — `<Item render={<button type="button" />} />`, the stock Base UI / shadcn `Item` render-as-button pattern.
4. `src/DelegatedAgentActivity.tsx:141` — raw `<button>` wrapping `<TraceLine>` inside vendored `<Trace>` for the direct-parent selector contract.
5. `src/EventCard.tsx:50` — `<Item render={local.onSelect ? <button type="button" /> : undefined} />`, stock `Item` interactive trigger pattern.
6. `src/MediaGallery.tsx:61` — `<Item render={<button type="button" />} />`, stock `Item` interactive media-tile button.
7. `src/MediaVideoTile.tsx:306` — `<Item render={<button type="button" />} />`, stock `Item` full-tile video play overlay trigger.
8. `src/ResultCard.tsx:74` — `<Item render={<button type="button" />} />`, stock `Item` interactive result-card button.
9. `src/SetupOptionCard.tsx:71` — `<Item render={<button disabled={...} type="button" />} />`, stock `Item` selectable option card.
10. `src/VideoViewer.tsx:988` — `<Item render={<button type="button" />} />`, stock `Item` full-frame play/pause overlay button.
11. `src/emptyState/EmptyStateVideo.tsx:143` — `<Item render={<button disabled={...} type="button" />} />`, stock `Item` video replay overlay button.
12. `src/genUi/GenUiRenderView.tsx:370` — `<Button className="h-auto ... flex-col items-stretch p-0 h-full">` wrapping a variable-height clickable Gen UI figure/image container.
13. `src/genUi/GenUiRenderView.tsx:866` — `<Item render={<button disabled={disabled} type="button" />} />`, stock `Item` pressable Gen UI row.
14. `src/genUi/GenUiRenderView.tsx:875` — `<Button className="h-auto ... flex-col items-stretch p-0">` wrapping a variable-height pressable Gen UI block container.

## Owner decision needed

### Scrollbars

Scrollbars currently follow Happy's binding native-scrollbar rule
(`packages/happy-desktop-ui/src/styles/scrollbar.css`, exposed through
`src/Scrollbar.tsx`), and all `components/ui/scroll-area` imports were removed to
honor `AGENTS.md` / `DESIGN.md`. Stock shadcn uses `ScrollArea`, which draws a
JS-driven scrollbar. Confirm whether to keep native scrollbars permanently or lift
the repo rule and adopt `ScrollArea`.

## Pre-existing on main

Verified against detached `origin/main` (`46d31df6`) in `main-baseline`:

- `long-chat-scroll` (Electron gym): fails on `46d31df6` with identical `perKeystroke.commits: 1.02` (`MessageList: 0.01`, `ConversationEntryView: 0.1`, `Tabs: 0.02`, `AppShell: 0.02`, `Sidebar: 0.01`) during concurrent SSE streaming.
- `mixed-replay` (Electron gym): fails on `46d31df6` at `waitForSessionUiReady` (`strict mode violation: locator('[data-happy-desktop-ui="conversation-view"]') resolved to 2 elements` under React `<Activity>`); `MessageList` parked-resize clamping (`Math.min(focus.itemOffset, size)`) is unchanged from `main` when a 256-line row shrinks below `itemOffset` across a 288–340px toggle.
- `mobile-pairing-method` (Electron gym): fails on `46d31df6` with identical `Timeout 30000ms exceeded` waiting for `getByRole('button', { name: 'Connect phone' })` (`happy_integration = false`).
- WebKit `+8px` horizontal-scrollbar delta (`MessageMarkdownTable`, `ConversationRowGeometry`, `ConversationAnsweredQuestionGeometry`): fails on `46d31df6` identically (`MessageMarkdownTable.test.tsx` 15/20 failed, `fits at 360px: predicted 152px, painted 160.000px`; `ConversationRowGeometry.test.tsx` 2/14 failed, `rich-with-identity` +8px and `preview-channels-agent` +32px across 4 tables; `ConversationAnsweredQuestionGeometry.test.tsx` 6/46 failed, `model=964, paint=972` at width 180px).

## Remaining items before merge / release

### 1. WebKit regressions fixed; pre-existing WebKit scrollbar delta remains

Both branch-only WebKit regressions are fixed and verified across WebKit, Chromium, and Firefox: `MessageParagraphGeometry.test.tsx` (1/1) via WebKit `endsMidWord` positive-delta retreat in `src/messageTextLayout.ts`, and the WebKit 26.5 `WebCore::Style::Color::resolvedColor` crash (`Chrome.geometry.test.tsx` 3/3, `AgentActivityRow.test.tsx` 8/8, `MessageReferences.test.tsx` 8/8, `HappyAgentUserInputPrompt.test.tsx` 3/3, and `ConversationAnsweredQuestionGeometry.test.tsx` 46/46 executed without crash) by providing resolved `--shimmer-color` tokens in `src/theme.css` for shadcn's `@utility shimmer`. Only the pre-existing `+8px` WebKit horizontal-scrollbar delta above remains.

### 2. Tooling follow-ups (non-blocking)

- Add checks to the shadcn rails audit script for direct `@base-ui/react` imports
  outside `src/components/ui`, `components/ui/scroll-area` imports, and
  hand-styled raw elements.
- `cg-gaps.cjs` counts only direct calls to `components/ui/*` (missing aliased
  imports such as `LoadingSwap`'s `ShadcnSpinner` and composition wrappers like
  `TitleBar` -> `SearchField`) and counts layout utilities (`px-*`, `h-*`, `w-*`,
  `text-sm`) on stock components as hand-styled raw elements; refine its heuristic
  if it will be used as a CI gate.
- `shadcn add --diff` can report a leading `"use client"` directive difference on
  vendored files depending on CLI invocation.
