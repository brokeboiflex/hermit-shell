# happy-desktop-ui

React visual primitives and product surfaces for Happy (2), built on stock **shadcn/ui**
(`base-nova`, Base UI `@base-ui/react`, Tailwind CSS v4, Lucide icons, and Geist typography).
Every component in this package is props-only and store-agnostic: application packages
(`happy-desktop-app`) subscribe to `happy-desktop-state` stores and pass immutable snapshot
projections down as props.

Core UI tokens live in vendored `src/shadcn.css`; color palettes (`default`, `midnight`,
`claude`, `vercel`, `t3-chat`, `supabase`) and light/dark/system modes are managed by
`shadcn-theme-provider` (`src/themes/`); domain-only tokens shadcn has no counterpart for live
in `src/theme.css`. Default and Midnight UI text uses bundled Geist Variable
(`@fontsource-variable/geist` via `src/shadcn.css`) with Tailwind's system monospace stack for
`font-mono`, while `src/themes/index.ts` bundles static `@fontsource/geist` and
`@fontsource/geist-mono` for the `vercel` palette and `@fontsource/outfit` for the `supabase`
palette so palette typography works offline across platforms.

Run `pnpm blueprint` from the repository root to open the Blueprint component workbench
(`dev/Workbench.tsx`) through Portless. Its page selector navigates across the workbench's
specimen pages (`B-001` through `P-045`): primitives (`Box`, `Icon`, `Button`, `Avatar`,
`Badge` family), layout and window chrome (`AppShell`, `TitleBar`, `Rail`, `Sidebar`), chat
(`ChannelHeader`, `Message`, `ComposerPanel`), agent/code/diff surfaces (`AgentActivityRow`,
`AgentUpdateCard`, `EventCard`, `DiffSnippet`, `ChangedFileDiff`, `ReviewStream`,
`FileBrowser`, `TerminalPanel`), onboarding, settings, and full-screen product surfaces.

```tsx
import { Box, Button, ScrollArea } from "happy-desktop-ui";

<Box width={320} height={180}>
    <ScrollArea className="h-full">
        <Button icon="plus" variant="primary" size="medium" width={128}>
            Continue
        </Button>
    </ScrollArea>
</Box>;
```

## shadcn/ui components

Stock shadcn/ui, generated with the shadcn CLI defaults (`components.json`: `base-nova`, Base UI
`@base-ui/react`, neutral base color, Lucide icons, Geist). `src/components/ui/` (60 installed
components), `src/hooks/` (`use-mobile.ts`, `use-highlighted-code.ts`), `src/lib/` (`utils.ts`,
`highlighter.tsx`), and `src/shadcn.css` (Tailwind, `tw-animate-css`, shadcn's
Tailwind variants, `@fontsource-variable/geist`, `@theme inline`, `:root`/`.dark` tokens, and
base layer) are vendored CLI output (ignored by `eslint.config.mjs` and the repo `.oxfmtrc.json`,
which also ignores `components.json`): never hand-format or lint them against app rules, and never
import `@base-ui/react` directly outside `src/components/ui/`. Use the components with their own
variants and sizes, passing `className` only for layout placement, and compose with Base UI's
`render` prop (there is no `asChild`). They import through `@/` (`src/`), which every host that
compiles this package resolves (tsconfig `paths` and a Vite `@` alias in this package,
`happy-desktop-app`, the Electron renderer, and `happy-desktop-web`).

When a vendored primitive strictly requires a minimal adjustment, track it as a unified diff in
`shadcn-patches/`:

- `shadcn-patches/scroll-area-export-primitives.patch` — exports `ScrollAreaRoot`,
  `ScrollAreaViewport`, `ScrollAreaContent`, and `ScrollAreaCorner` from
  `src/components/ui/scroll-area.tsx` so `src/Scrollbar.tsx` composes them without importing
  `@base-ui/react` directly.
- `shadcn-patches/switch-thumb-raised-like-tabs.patch` — adds `shadow-sm` to the `Switch` thumb
  in `src/components/ui/switch.tsx`.
- `shadcn-patches/toggle-group-selected-like-tabs.patch` — gives the default `ToggleGroup` a
  muted track and tab-like selected item in `src/components/ui/toggle-group.tsx`.

Add or refresh components only with the CLI, from this directory, then re-apply any applicable
patch from `shadcn-patches/`:

```sh
pnpm dlx shadcn@latest add <component> --overwrite --yes
```

Re-running `add` for installed components and re-applying `shadcn-patches/*.patch` must produce
no unexpected diff.

### `ScrollArea` and `ScrollBar`

Product scrollports use `ScrollArea` (and `ScrollBar`) from `src/Scrollbar.tsx` (re-exported by
`src/index.ts`), built on vendored `src/components/ui/scroll-area.tsx`
(`@base-ui/react/scroll-area`). Overlay bars avoid layout gutter shift when overflow starts or
stops, an out-of-flow `ScrollAreaContent` probe syncs thumb geometry across async content growth,
and resting visibility follows `ThemeScope`'s `scrollbarVisibility` (`"automatic" | "always"`,
propagated to portaled dialogs/popovers via `ScrollbarVisibilityContext`).

## Product state and virtualization

All `happy-desktop-ui` components remain props-only and do not own transport, authentication,
synchronization, persistence, or store subscriptions. Application packages (`happy-desktop-app`)
retain live `happy-desktop-state` stores, own one coarse `useSyncExternalStore` subscription per
materialized surface store, and fan immutable snapshot projections out as props to repeated rows.
Long collections (`MessageList`, `FileTree`, `FeedVirtualList`, `VaultItemList`) window rows with
`@tanstack/react-virtual`. Blueprint pages and browser tests supply deterministic props directly
without bootstrapping a live runtime.

## Dimension tests

Dimension tests run in Chromium, Firefox, and WebKit rather than a simulated DOM. Each component
test creates one renderer and uses it to render that component's cases into independently sized
surfaces. `$()` searches across those surfaces, and `bounds()` returns an element's coordinates
relative to its surface plus its rendered width and height.

```tsx
import { expect, it } from "vitest";
import { Box, Button } from "happy-desktop-ui";
import { createRenderer } from "happy-desktop-ui/testing";

it("holds its size", async () => {
    const view = createRenderer()
        .render(() => <Box data-testid="box" width="50%" height={48} />, {
            width: 320,
            height: 200,
            padding: 12,
        })
        .render(
            () => (
                <Button data-testid="button" width={128}>
                    Continue
                </Button>
            ),
            { width: 240, height: 100 },
        );

    expect(view.$('[data-testid="button"]').bounds()).toEqual({
        x: 0,
        y: 0,
        width: 128,
        height: 32,
    });

    await view.screenshot("Button.test");
});
```

The renderer cleans itself up when the test finishes. `screenshot()` is a no-op artifact capture in
normal test runs: the images are inspection artifacts, not visual assertions, so tests do not
rewrite tracked PNGs. Run `pnpm --filter happy-desktop-ui test:artifacts` when deliberately refreshing
the browser- and platform-specific PNGs beside test files. Every browser context and capture uses
a 2× Retina device scale. Use
`pageBounds()` when document coordinates are needed, or `width()` and `height()` for individual
dimension assertions. `offsets()` measures an element within its parent;
`textMetrics()` adds its line-box bounds, computed font properties, raw Canvas font metrics, and
actual DOM baseline position. `baseline.fromElementTop` and `baseline.fromSurfaceTop` are the
explicit baseline coordinates; `ink.baseline` and `verticalOffset` are compatibility aliases. The
asynchronous `visibleMetrics()` analyzes
actual rendered pixels and returns
both the alpha-weighted optical center and visible-pixel bounding box; `opticalCenter()` and
`visibleBounds()` expose those values individually.

The Playwright measurement implementation lives in `packages/happy-desktop-gym/sources/playwright`
(`happy-desktop-gym/playwright`); this package's testing entry point supplies the React mount
adapter.

`computedStyle(name)` reads one raw browser-computed CSS value. `computedStyles(names)` returns a
property/value object for comparison; omit `names` to capture every computed property.

`Button` wraps stock shadcn `Button` (`small` 28 px, `medium` 32 px, `large` 36 px); its tests
verify consistent height per size, centered label and leading-icon geometry, icon-only square
boxes, and real painted ink across every supported browser.
