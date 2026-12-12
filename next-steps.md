# Next steps for the shadcn migration

The migration to stock shadcn/ui (Base UI, base-nova) is not complete. This
file lists every known gap as of 2026-12-12. Nothing here is fixed in this
worktree yet.

## How these were found

- `node ~/.claude/hooks/hermit-shadcn-rails.mjs --audit <checkout>` reports 0
  problems, but it only checks shadcn components (their `className`, CSS aimed
  at their slots, raw controls, icons). It does not see Happy CSS or
  Tailwind classes on our own elements.
- A CodeGraph query over the worktree's index finds the rest:
  `node ~/.claude/hermit-visual/cg-gaps.cjs` from the checkout root (needs
  `codegraph init -i .` first). It lists components that render JSX but call
  no stock component, and components that mix stock parts with hand-styled
  elements. Of 576 components that render JSX, 47 call no stock component and
  style their own elements, and 26 more mix stock parts with six or more
  hand-styled elements.
- The legacy CSS numbers come from counting visual declarations (colour,
  spacing, size, border, type) in each remaining stylesheet.

## Window frame and layout

- **The main screen is not built from shadcn Resizable panels.** `AppShell.tsx`
  uses the stock `SidebarProvider` / `Sidebar` / `SidebarInset`, but the
  splitters between the sidebar, the chat and the right-hand inspector are
  Happy's own: pointer handlers and CSS width clamps against the rail and the
  workspace minimum. The sidebar and the inspector sit in different DOM
  parents. Only `SplitColumn.tsx` uses the stock `resizable` component.
  Compose the shell as a `ResizablePanelGroup` (sidebar, chat, inspector as
  `ResizablePanel`s with `ResizableHandle`s), keeping the sidebar's collapse,
  the rail and the stock `Sidebar` inside its panel.
- **The tab bands are Happy's own, with a stock tab list dropped in.**
  `TabbedPane` (15 callers, among them the chat header, the right-hand panel,
  file and creation panes) draws a 40px band, painted `--sidebar` by legacy
  `app-shell.css`, with a 1px bottom hairline, and puts a stock
  `TabsList variant="line"` (32px) inside it. The line variant draws its 2px
  underline under the 25px trigger, so it floats about 6px above the band's
  hairline: two horizontal lines, and a band a different tone from the panel
  under it (measured in the Blueprint, dark). Rebuild the bands as stock
  `Tabs` whose `line` list spans the band and owns the bottom border, as the
  shadcn tabs examples do. `Tabs.tsx` (the workspace strip with drag, close
  and overflow) needs the same treatment.
- **`TitleBar`, `ConnectionShell`, `DeferredPane` and `FileWorkspace`** lay
  out the window with hand-styled elements (`ConnectionShell`: 15 raw
  elements, 12 hand-styled). Candidates: the sidebar-16 block's site header
  for the title bar, `Resizable` for the file workspace.
- **`app-shell.css`** (110 visual declarations, 85 rules) still draws the
  bands, splitters, sidebar lane and traffic-light insets, and overrides the
  tab bands in about 30 places. `window-chrome.css` and `panel-header.css`
  add a little more.

## Components with no stock shadcn parts

These render JSX, call no stock component, and style their own elements.
Counts are raw elements with a `className` / elements with visual Tailwind
classes. "Candidate" is the stock composition to try first; confirm it with
the discovery steps in AGENTS.md before building.

| Component                                                                                                           | Raw / styled              | Candidate                                                                     |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------- |
| `pages/surfaces/HappyAgentCalendarWeekView`                                                                         | 21 / 17                   | no stock week view: build its cells and events from `Button`, `Item`, `Badge` |
| `genUi/GenUiPlot` (`Donut`, `CartesianPlot`, `GenUiPlot`)                                                           | 13 / 12                   | stock `chart`; the daemon supplies the scales                                 |
| `MobileDirectConnection` (`EmojiVerification`, `DeviceClaim`)                                                       | 12 / 8                    | `Item`, `Card`                                                                |
| `TabbedPane`                                                                                                        | 7 / 4                     | stock `Tabs` (see above)                                                      |
| `genUi/GenUiRenderView` (`Mosaic`, `MarkerView`, `Picture`, the view itself)                                        | 16 / 9                    | `AspectRatio`, `Item`; also two hand-styled Base UI buttons                   |
| `DataDisclosure`                                                                                                    | 5 / 4                     | `Collapsible`, `Item`                                                         |
| `TitleBar`                                                                                                          | 5 / 3                     | sidebar-16 site header                                                        |
| `MobilePairingOptions` (`PairingSlot`), `MobileAccessConfirmation` (`RemoveComputerBody`, `Group`)                  | 10 / 6                    | `Item`, `Card`                                                                |
| `ConversationDock` (`ComposerFooterBar`, `FloatingConversationDock`)                                                | 7 / 3                     | `InputGroupAddon`, `Card`                                                     |
| `FileTree` (`FileTreeName`, `FileTreePath`, `FileTreeStat`)                                                         | 12 / 4                    | `SidebarMenuButton`, `Badge` (sidebar-11 file tree)                           |
| `FileWorkspace`                                                                                                     | 3 / 3                     | `Resizable`                                                                   |
| `pages/surfaces/HappyAgentSystemMonitorSurfacePage` (`Detail`), `systemMonitorGraphics` (`SystemMonitorAsciiMeter`) | 9 / 1                     | `Item`, `Progress`                                                            |
| `AgentActivityRow` (`PermissionReviewRow`)                                                                          | 3 / 2                     | `Item`                                                                        |
| `MermaidDiagram`                                                                                                    | 2 / 3 (8 legacy classes)  | `Card` around the diagram                                                     |
| `SidebarUpdateAction` (`NotesList`)                                                                                 | 4 / 1                     | `Item` list                                                                   |
| `pages/artifacts` (`ArtifactHeader`, `HappyAgentArtifactHtmlFrame`, `ArtifactInlineContent`)                        | 8 / 6                     | `Item`, `Card`, `Breadcrumb`                                                  |
| `ConversationMedia`, `MediaFlow`                                                                                    | 7 / 0 (7 legacy classes)  | `AspectRatio`                                                                 |
| `ConversationEntryView`                                                                                             | 3 / 0 (10 legacy classes) | rows from stock `message` parts                                               |
| `ComposerMentionLayer`, `ComposerModelControl` (`ComposerModelAccountUsageDetails`)                                 | 5 / 2                     | `Badge`, `Progress`                                                           |
| `DeferredPane`, `LoadingSwap`                                                                                       | 6 / 1                     | `Skeleton`, `Spinner`                                                         |
| `Message` (`SteeringNotice`), `ToolCallPreview` (`Section`), `ConversationComputeEvent` (`ComputeDetail`)           | 3 / 6                     | `Alert`, `Item`                                                               |
| `MarkdownDocument` (`DocumentLink`, `MarkdownDocumentPre`)                                                          | 5 / 2                     | typography page link, `code-block`                                            |
| `pages/feed/HappyAgentFeedRow` (`HappyAgentFeedHeading`), `pages/plugins/HappyAgentPluginsPage` (`PluginsColumn`)   | 3 / 4                     | `Item` header                                                                 |
| `pages/settings/HappyAgentGeneralSettings`                                                                          | 2 / 2 (13 legacy classes) | `Field` rows                                                                  |
| `pages/surfaces/vault/VaultPreviewPane` (`VaultPreviewContent`)                                                     | 1 / 2 (5 legacy classes)  | `Card`, `Empty`                                                               |
| `QRCode` (`QRCodeMarkView`)                                                                                         | 4 / 0                     | keep: the QR modules are drawn data, not UI                                   |

## Components mixing stock parts with hand-styled elements

Six or more elements with visual Tailwind classes next to stock components.
Each is a place where the composition was wrapped rather than translated.

| Component                                                                         | Stock calls | Styled / raw |
| --------------------------------------------------------------------------------- | ----------- | ------------ |
| `Sidebar`                                                                         | 10          | 15 / 27      |
| `ConnectionShell`                                                                 | 2           | 12 / 15      |
| `Message`                                                                         | 7           | 12 / 21      |
| `pages/surfaces/vault/VaultPreviewPane` (`VaultHistory`)                          | 18          | 12 / 12      |
| `pages/surfaces/HappyAgentSystemMonitorSurfacePage`                               | 3           | 11 / 18      |
| `ComposerModelControl`                                                            | 15          | 10 / 11      |
| `ConversationFailureCard`                                                         | 3           | 10 / 11      |
| `HappyAgentUsagePanel`                                                            | 10          | 9 / 14       |
| `BuildProgressPanel`                                                              | 10          | 8 / 8        |
| `Composer`                                                                        | 12          | 8 / 7        |
| `pages/surfaces/HappyAgentCalendarEventPopover`                                   | 18          | 8 / 8        |
| `pages/surfaces/HappyAgentSystemMonitorProcessesPanel`                            | 21          | 8 / 11       |
| `BrowserPanel`                                                                    | 13          | 7 / 5        |
| `InlinePage`                                                                      | 1           | 7 / 10       |
| `MediaVideoTile`                                                                  | 3           | 7 / 14       |
| `pages/artifacts/HappyAgentArtifactViewer` (`ArtifactHistory`, `ArtifactGallery`) | 12          | 13 / 9       |
| `pages/inbox/HappyAgentInboxPage` (`InboxAnsweredItem`)                           | 7           | 7 / 7        |
| `pages/surfaces/vault/HappyAgentVaultSurfacePage`                                 | 10          | 7 / 8        |
| `SegmentedProgress`                                                               | 3           | 6 / 8        |
| `ToolCallPreview`                                                                 | 16          | 6 / 5        |
| `pages/artifacts/HappyAgentArtifactRow`                                           | 10          | 6 / 9        |
| `pages/settings/HappyAgentDeviceAddDialog` (`CodeOnShow`)                         | 2           | 6 / 5        |
| `pages/surfaces/HappyAgentCalendarMonthView`                                      | 1           | 6 / 9        |
| `pages/surfaces/HappyAgentCalendarSurfacePage`                                    | 15          | 6 / 7        |

## Legacy CSS still drawing the UI

28 Happy stylesheets remain, with 366 visual declarations on non-shadcn
elements:

| Stylesheet               | Visual declarations | Draws                                                                             |
| ------------------------ | ------------------- | --------------------------------------------------------------------------------- |
| `app-shell.css`          | 110                 | window chrome, bands, splitters, sidebar lane, traffic-light insets               |
| `document-editor.css`    | 59                  | the BlockNote document editor's chrome                                            |
| `conversation-media.css` | 49                  | photo and video tiles in chat                                                     |
| `conversation.css`       | 25                  | transcript rows around messages and activity                                      |
| `sidebar.css`            | 22                  | Happy CSS on top of the stock Sidebar                                             |
| `scrollbar.css`          | 20                  | Happy's native-scrollbar styling                                                  |
| `terminal-panel.css`     | 19                  | terminal chrome                                                                   |
| `message.css`            | 12                  | message rows                                                                      |
| `photo-crop-dialog.css`  | 9                   | profile photo crop                                                                |
| `html-preview.css`       | 7                   | HTML preview frame                                                                |
| 18 smaller sheets        | 34                  | window chrome, panel header, turn summary, onboarding sky, setup drift and others |

`theme.css` also still holds Happy's domain tokens and the migration aliases
that the legacy sheets read; they go when the last reader does.

## Decision needed: scrollbars

Scrollbars are Happy's native-scrollbar styling (`scrollbar.css`), a rule from
Happy's pre-fork guidance. Stock shadcn uses `ScrollArea`, which draws its own
scrollbar with JavaScript. Pick one before converting scroll regions.

## Palettes

- **T3 Chat: the integrated tab band's text uses the wrong token.** The stock
  `TabsTrigger` colours its text from `--foreground`, but the band paints
  `--sidebar`, so the pairing breaks where the two differ. Goes away with the
  stock tab bands above.
- **T3 Chat dark: error text is nearly invisible.** Its `--destructive` is
  `oklch(0.2258 0.0524 12.6119)`, close to the background. This is the
  palette's own value in `src/themes/t3-chat.css`.
- **Supabase light: off switches and checkbox borders are faint.** Its
  `--input` is close to the card colour. Also a palette value, in
  `src/themes/supabase.css`.
- **The palette arrives after the first paint.** `theme-init.js` applies
  light/dark before paint, but the palette stylesheet only loads when React
  mounts, so a non-default palette appears a moment late.
- **The saved mode is not carried over.** The app no longer reads the old
  `appearance` from `config.json`, so the first launch after the update starts
  in System mode. Fixing it needs the main process to seed
  `shadcn-theme-mode` from the old value once.
- **A scope cannot force light inside a dark window.** `ThemeScope
mode="light"` and `TerminalPanel colorScheme="light"` no longer pin light,
  because light tokens exist only on `:root` per palette.

## Other leftovers

- **Gen UI tone colours** still come from its shared `theme.json`.
- **`AssistantMark.tsx`** is dead code but still exported from `src/index.ts`.

## Text-height model (6 failing UI tests)

Each is a one-line (24px) misprediction at specific widths after the
Figtree → Geist font change. At those widths a chat row reserves one line more
than it draws.

| Engine   | Test                                 | Where                                      |
| -------- | ------------------------------------ | ------------------------------------------ |
| Chromium | `MessageParagraphGeometry`           | bold mid-word paragraph, 301px only        |
| Chromium | `ConversationRowGeometry`            | rich message sample, 496px only            |
| Firefox  | `MessageParagraphGeometry`           | non-breaking-space paragraph, 436px only   |
| Firefox  | `MessageMarkdownTable`               | URL table cell: 6 lines predicted, 5 drawn |
| Firefox  | `ConversationStreamingGeometry` (×2) | same URL table cell, 360px and 560px       |

The model is `packages/happy-desktop-ui/src/messageTextLayout.ts` (Pretext plus
per-engine rules). Any layout change above (bands, message rows, media tiles)
must keep `conversationRowHeight.ts` in step and these tests green.

`AppShell.interaction.test.tsx` (sidebar drag in Firefox) failed once under
full-suite load and passed 3 of 3 times on its own; the resize code did not
change.

## Tooling

- Extend the rails hook to flag hand-styled raw elements and Happy CSS on our
  own elements, which is where every gap above lives; today it reports 0
  problems while they remain.
- The rails hook does not flag direct `@base-ui/react` imports that bypass the
  stock components.
- `shadcn add --diff` reports some vendored files as different only by a
  leading `"use client"` line; the CLI adds or drops it depending on how it is
  invoked.
