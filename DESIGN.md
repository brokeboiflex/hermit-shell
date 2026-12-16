# Happy (2) design system

This document is the source of truth for visual work in Happy (2). The product is a
desktop application. Design for its desktop window and do not introduce mobile
breakpoints, touch-only behavior, or mobile substitutes.

The design system is implemented by `happy-desktop-ui`. Its component workbench is the
blueprint: run it through Portless with `pnpm blueprint`.

## Nothing jumps

**This is the first principle and it is not negotiable.** An element that the
person is not moving never changes position, except by one deliberate glide to
its new slot. Nothing moves after a drop settles. Confirmations and echoes never
move anything.

- An element nobody is holding moves only while an animation is carrying it.
  It never appears somewhere else from one frame to the next.
- Each move is one glide, in one direction, that ends somewhere new. An element
  never snaps ahead and glides back, never reverses mid-glide, and never moves
  twice for one change. A move that is refused or put back glides back once,
  from wherever it stands.
- A dropped element lands where it was let go. The slot the drop previews is
  the slot it ends in, and the neighbours that made room for it stay there.
- No two resting elements overlap, and once settled there are no gaps that
  were not there before.
- The server's confirmation, an echo of the person's own change, another
  author writing back the same content, and a background batch that renames
  or marks rows move nothing. A render that changes no order moves no box.

The sidebar enforces this with a seeded chaos test,
`packages/happy-desktop-ui/src/Sidebar.chaos.test.tsx`, in Chromium, Firefox and
WebKit. It drags random rows, sections, separators, Search and Create at random
speeds, delivers replies late, twice, out of order, refused or not at all,
injects name batches mid-drag and after the drop, and checks every element's
box on every frame. Any surface that rearranges content proves the same property
the same way: per-frame boxes, not end states.

## Architecture and ownership

Every visual element must be a reusable `happy-desktop-ui` component before it is used
by the main app. This applies to small primitives such as Box, Button, Icon, and
Avatar and to product-sized structures such as a rail, sidebar, title bar,
inspector, editor shell, or dialog.

A `happy-desktop-ui` component must:

- render in isolation without an application store, router, API client, IPC
  bridge, authentication context, or knowledge of a product route;
- receive all content, state, variants, dimensions, accessibility labels, and
  event handlers through props;
- make its visual states directly renderable by a test or blueprint fixture;
- expose stable elements or parts where their geometry needs to be measured;
- remain useful anywhere the same visual contract is needed, not just at the
  call site that caused it to be created.

The main app is glue and state management. It may load data, own stores, select
the current route, translate product data into component props, and handle
component callbacks. It must not define visual components, component-local
styling systems, icons, or alternate copies of `happy-desktop-ui` components. If the
app needs a new visual element, implement and prove it in `happy-desktop-ui`, add it to
the blueprint, and then import it into the app.

Keep product decisions out of the component. For example, a rail may accept
items, the selected item ID, optional slots, and an `onItemSelect` callback. It
must not read the app's feature store or navigate by itself.

## Theme and visual foundation

Happy (2) is built on stock **shadcn/ui** (`base-nova` style, Base UI
`@base-ui/react`, Tailwind CSS v4, neutral base color, Lucide icons, Geist
typography; see `packages/happy-desktop-ui/components.json`).

### Vendored shadcn/ui and patches

`packages/happy-desktop-ui/src/components/ui/` (60 installed components),
`packages/happy-desktop-ui/src/hooks/` (`use-mobile.ts`, `use-highlighted-code.ts`),
`packages/happy-desktop-ui/src/lib/` (`utils.ts`, `highlighter.tsx`), and
`packages/happy-desktop-ui/src/shadcn.css` are vendored shadcn CLI output
(ignored by `packages/happy-desktop-ui/eslint.config.mjs` and `.oxfmtrc.json`,
which also ignores `packages/happy-desktop-ui/components.json`; never
hand-format or lint them against Happy's app rules). Direct
`@base-ui/react` imports are forbidden outside `src/components/ui/`. Compose
shadcn primitives with their own variants and sizes (passing `className` only
for layout placement) and use Base UI's `render` prop rather than `asChild`.

When a vendored primitive strictly requires a minimal adjustment, track it as a
unified diff in `packages/happy-desktop-ui/shadcn-patches/` so refreshing with
`pnpm dlx shadcn@latest add <component> --overwrite --yes` and re-applying
`shadcn-patches/` stays reproducible. The tracked patches are:

- `shadcn-patches/scroll-area-export-primitives.patch` — exports
  `ScrollAreaRoot`, `ScrollAreaViewport`, `ScrollAreaContent`, and
  `ScrollAreaCorner` from `src/components/ui/scroll-area.tsx` so
  `src/Scrollbar.tsx` composes them without importing `@base-ui/react`.
- `shadcn-patches/switch-thumb-raised-like-tabs.patch` — adds `shadow-sm` to
  the `Switch` thumb in `src/components/ui/switch.tsx`.
- `shadcn-patches/toggle-group-selected-like-tabs.patch` — gives the default
  `ToggleGroup` a muted track and tab-like selected item in
  `src/components/ui/toggle-group.tsx`.

### Stylesheet cascade and tokens

`packages/happy-desktop-ui/src/styles.css` is the single stylesheet root for
every document that renders `happy-desktop-ui` (Blueprint, UI tests, web, and
the Electron renderer). It declares
`@layer theme, base, components, happy-legacy, utilities;`, imports stock
`src/shadcn.css`, imports domain tokens from `src/theme.css`, and places
third-party vendor sheets (`katex/dist/katex.min.css`,
`@blocknote/react/style.css`) plus non-visual Electron window-chrome geometry
(`src/styles/window-chrome.css`) inside `layer(happy-legacy)` so Tailwind
utilities always outrank them. There are no per-component legacy stylesheets
under `src/styles/`.

- **Core UI tokens (`src/shadcn.css`)**: Stock shadcn semantic roles
  (`--background`, `--foreground`, `--card`, `--popover`, `--primary`,
  `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`,
  `--ring`, `--sidebar-*`, `--chart-*`, `--radius`) defined in `:root` (light)
  and `.dark` (dark) with Tailwind's `@theme inline` registrations and
  `@custom-variant dark (&:is(.dark *))`.
- **Domain tokens (`src/theme.css`)**: Only tokens shadcn has no counterpart
  for — `color-scheme` (`light` / `dark` for `light-dark()` surfaces),
  semantic status colors (`--success`, `--status-warning`, `--status-info`),
  links and review accents (`--text-link`, `--review-accent`,
  `--activity-elevated-line`), diff/code/syntax tokens (`--diff-*`, `--code-*`,
  `--terminal-selection`), git and file-kind colors (`--git-*`, `--file-*`),
  row tiles and mentions (`--happy-tile-*`, `--happy-mention-*`), collaborator
  caret/avatar tones (`--avatar-*`), fixed paper/QR/scrim values
  (`--page-canvas`, `--qr-code-mark`, `--qr-code-ink`, `--overlay-backdrop`),
  content-column and chrome measures (`--happy-content-measure`,
  `--happy-content-gutter`, `--happy-content-inline`,
  `--happy-document-measure`, `--happy-subheader-height`,
  `--happy-panel-inset`, `--happy-panel-row-padding`,
  `--happy-z-window-chrome`), scrollbar rest-opacity tokens
  (`--happy-scrollbar-rest-opacity`, `--happy-scrollbar-rest-percent`), and
  onboarding sky grain values.

Raw literal colors in component CSS or workbench CSS are defects, enforced by
ESLint (`happy-theme/no-direct-color`, `happy-theme/theme-color-variables-only`,
`happy-theme/theme-color-variable-references-only` in `eslint/theme-policy.mjs`).
Literal color values belong only in `src/theme.css` and `src/themes/*.css`;
color `var(--token)` references must resolve to tokens declared in
`src/shadcn.css` or `src/theme.css`.

### Appearance modes, palettes, and `ThemeScope`

Appearance mode (`system`, `light`, `dark`, defaulting to `system`) and color
palette are managed by `shadcn-theme-provider`'s `ThemeProvider` using
`themeOptions` from `packages/happy-desktop-ui/src/themes/options.ts`. The
provider sets `.dark` on `<html>` so every surface — including Base UI portals
in `document.body` — inherits the active mode without duplicating trees.

Bundled palettes live in `packages/happy-desktop-ui/src/themes/`:

- `default` (`default.css`) — stock shadcn neutral light and dark from `src/shadcn.css`
- `midnight` (`midnight.css`) — stock light, and a neutral near-black dark (`#121212` background, `#0b0b0b` sidebar, `#ececec` primary)
- `claude` (`claude.css`) — warm Claude palette
- `vercel` (`vercel.css`) — high-contrast Vercel palette (uses Geist / Geist Mono)
- `t3-chat` (`t3-chat.css`) — T3 Chat palette
- `supabase` (`supabase.css`) — Supabase palette (uses Outfit)

`ThemeScope` (`packages/happy-desktop-ui/src/ThemeScope.tsx`) carries
non-palette per-window and per-specimen settings: `scrollbarVisibility`
(`"automatic" | "always"`), `chatWallpaper`, `avatarsAnimated`, and the
outermost `TooltipProvider`. For Blueprint specimens and tests, `ThemeScope`
also accepts `mode` to pin `.light` or `.dark` on a single stable subtree
without touching the host window.

### Typography

Default and Midnight UI typography uses **Geist** (`@fontsource-variable/geist`
imported by `src/shadcn.css`, binding `--font-sans` to `'Geist Variable', sans-serif`)
and Tailwind's default system monospace stack for `font-mono` (`--font-mono` is
not bound to Geist Mono in `src/shadcn.css` or `src/theme.css`).
`packages/happy-desktop-ui/src/themes/index.ts` bundles static palette fonts so
they work offline: `@fontsource/geist` (400–700) and `@fontsource/geist-mono`
(400/500) for the `vercel` palette (`src/themes/vercel.css`), and
`@fontsource/outfit` (400–700) for the `supabase` palette
(`src/themes/supabase.css`); `claude` and `t3-chat` use system UI/monospace
stacks. `src/theme.css` sets `body` to
`var(--font-sans, "Geist Variable", sans-serif)` so palette `--font-sans`
overrides take effect while Default stays on Geist Variable.

## Grid and dimensions

Use a 4 px foundational grid. Prefer 8 px increments for spacing and 16 px
increments for larger layout rhythm. One-pixel rules and intentional optical
corrections are exceptions, not reasons to abandon the grid.

The blueprint background uses a 16 px minor grid and an 80 px major grid. It is
a measurement surface, not decoration: specimen edges, rulers, and annotations
should make declared dimensions easy to inspect.

Current reference dimensions are:

| Element                   | Reference dimension                            |
| ------------------------- | ---------------------------------------------- |
| Design reference window   | 1280 × 800 px                                  |
| Electron minimum window   | 720 × 640 px                                   |
| App title/navigation row  | 56 px high                                     |
| Feature rail              | 64 px wide                                     |
| Standard sidebar          | `clamp(250px, 30%, 360px)` (or resizable)      |
| Inspector sidebar         | `clamp(250px, 30%, 360px)` (or resizable)      |
| Main content shell inset  | none; flat shared surfaces                     |
| Main content shell radius | 0 px; panels meet on hairlines                 |
| Content column            | 880 px, centred; 16 px gutter                  |
| Surface header row        | 56 px high                                     |
| Section toolbar           | 48 px high                                     |
| Small button              | 28 px high (stock `sm`, `h-7`; `xs` is 24 px)  |
| Medium button             | 32 px high (stock `default`, `h-8`)            |
| Large button              | 36 px high (stock `lg`, `h-9`)                 |
| Modal dialog max widths   | 384 / 512 / 672 px (`sm` / `lg` / `2xl`)       |
| Modal viewport margin     | 16 px edge margin (`max-w-[calc(100%-2rem)]`)  |
| Blueprint toolbar         | 48 px high (`h-12`)                            |
| Blueprint specimen grid   | 16 px minor / 80 px major                      |

The **surface header row** is the 56 px context strip at the top of a main
surface or a side panel: `ChannelHeader` and side/inspector panels such as
`AgentTracePanel` share it so the chat header and its side panels line up on one
baseline. The reusable `SURFACE_HEADER_HEIGHT` constant (in
`packages/happy-desktop-ui/src/InfoPanel.tsx`) is the single source of truth; a
panel that composes `Toolbar` for its header passes this height. The bare
`Toolbar` default (48 px) is the lighter **section toolbar** used inside a page
body (admin tables, settings sections), not at the top of a surface.

The **content column** is the one width the main lane is read at. A chat's
transcript and composer, and every page that takes the lane — the feed,
artifacts and an artifact's page, the inbox, settings, a Surface — read down a
column `--happy-content-measure` (880 px) wide, centred in the lane, so moving
between them never moves what is being read. A lane narrower than that is the
column. A page's own content, and the title and controls of its header, sit
`--happy-content-gutter` (16 px) inside the column's edges; a band that spans
the lane, such as a header or a bar with a rule under it, puts its content
there with `padding-inline: var(--happy-content-inline)`. Never anchor a page's
column to the lane's leading edge, and never invent a page measure of its own.
Something deliberately narrower — a form, a card, an empty state — sits inside
the centred column, not against the lane's edge. A document read on its own
(`--happy-document-measure`) is the column widened by its larger text inset, so
its text stands where every other page's content does; an artifact's web page
is centred on that same measure unless it declares
`<meta name="happy-page-width" content="full">` (see `artifactPageHost.ts`).
The exceptions take the whole lane because they are two-dimensional rather than
read down a column: a calendar's grid of days, a dashboard such as the system
monitor (which keeps a wider column of its own), pictures, video, PDFs, code
and diffs, terminals, and web pages that are not artifacts.

These are defaults and existing contracts, not permission to make every layout
fixed-size. The navigation and inspector default to the same `30%` clamp
(`clamp(250px, 30%, 360px)`) rather than a fixed desktop-only width, and can be
resized when collapsible/resizable panels are enabled. Components
may accept explicit numeric or percentage dimensions when their purpose requires
them. Prefer integer CSS-pixel positions and sizes.
At the required 2× device scale, important edges must land on physical pixel
boundaries so one-pixel borders do not become blurry.

Equal DOM bounds or equal integrated pixel coverage do not prove equal stroke
weight. Compare the perpendicular painted width, full pixel profile, and peak
contrast of equal-role rules at different positions and zoom levels, including
terminal and intermediate tree branches. Tree stems and horizontal branches have
the same painted thickness and peak contrast against the same local background;
verify both perpendicular orientations, rather than inferring stem weight from
branch measurements. Every connector that belongs to a carried object remains
visible from the first lifted commit through travel, holding, drop, and the end
of settling. A remaining parent's connector must also retain its intended visible
connection when one of its children moves. Inspect native-resolution captures and
use integer nearest-neighbor enlargement for thin-ink comparisons: resizing a
video or screenshot can itself make equal strokes appear uneven.
Motion evidence must assert the intended movement and state change. Its measured
coordinates and captured pixels must describe the same verified pose; labels or
stationary frames do not establish that a moving interface renders correctly.

Every moving, resized, or transformed piece of custom UI has this contract,
including text, icons, existing sanctioned SVG artwork, controls, and
compound components. Its internal geometry, alignment, glyph size, and visual
weight stay consistent across supported desktop widths, zoom, and display scales.
Let content adapt to a sensible window or sidebar width without imposing an
unnecessary minimum or introducing a mobile layout.

Measure and move geometry in one coherent coordinate space, normally viewport
CSS pixels from `getBoundingClientRect()`. Preserve fractional measurements;
mixing rounded `offset*` values with fractional bounds, or discarding a small
settle delta, can create a visible jump at another zoom. A carried item or subtree
moves as one object through pickup, travel, release, and settling. If paint needs
alignment, apply a shared correction at its root rather than independently
rounding its children. A semantic change of parent or indentation begins at the
drop, rather than distorting the object under the pointer.

One owner paints each shared stroke or edge. Equal roles retain their intended
CSS thickness and perceived weight at every supported position. The carried
surface, its content, and its connectors compose above stationary peers for the
whole motion; its opaque backing covers row gaps and remains independent of a
shadow fade or a child's opacity until settling completes.
A fading lift must also leave settled content and connectors visible when a drop
needs no animation and its carried state clears immediately.

Existing sanctioned SVG artwork declares its viewport, painted bounds, and stroke
behavior under supported scaling. Do not impose a global `non-scaling-stroke`
rule: artwork may intentionally scale as a whole. These motion requirements do
not change the Lucide icon system or open a custom hand-drawn SVG icon path.

Verify representative narrow and wide desktop layouts, including odd sidebar
widths, at native 80%, 100%, 125%, and 150% zoom. Use the actual component and
handlers: prove the intended root moves, its descendants retain their relative
geometry, the callback and resulting order are correct, and returning restores
the expected order. Compare native painted profiles through the relevant states,
including the first lifted commit and the carried surface after its shadow has
faded. Record each stem's identity and nonzero geometry, and compare its native
perpendicular pixel profile and peak contrast with horizontal branches against
their local background in that same pose. A visible branch, a later held frame,
or a correctly ranked DOM node alone does not prove continuous stem visibility.
These are verification
requirements, not permission to add tests without a request.

Do not make dimensions accidental. If a component promises a size, its border,
padding, content, and `box-sizing` must resolve to that size. Test fixed,
content-sized, percentage, full-width, nested, and constrained-container cases
as applicable.

Every modal-class surface composes stock shadcn dialogs through `Modal`,
`Lightbox`, and `ModalOverlay` instead of hand-rolling per-view scrims. `Modal`
(`packages/happy-desktop-ui/src/Modal.tsx`) uses stock `Dialog` for default
dialogs — sized `small` (`sm:max-w-sm`, 384 px), `medium` (`sm:max-w-lg`,
512 px), or `large` (`sm:max-w-2xl`, 672 px), with a `ScrollArea` body when
content exceeds the viewport height — and stock `AlertDialog` for `tone="danger"`
destructive confirmations (no close button, never backdrop-dismissed).
`ModalOverlay` (`packages/happy-desktop-ui/src/ModalOverlay.tsx`) draws no
scrim of its own; it coordinates backdrop clicks (`onDismiss`), Escape
(`onEscape`), and `ModalOverlayPresence` closing animations with the hosted
stock dialog. `center` (default) and `fill` host `Modal` or `Lightbox` in stock
`Dialog`; `top` hosts transient type-ahead surfaces such as the `⌘K` command
palette in stock `CommandDialog`. Wire `onDismiss` to close on a backdrop press,
or omit it for a surface that must not be lost to a stray click, such as an
editor holding unsaved work.

## Layout with flexbox

Use flexbox for layout almost all of the time. It is the default tool for every
row, column, toolbar, list, stack, and centered box in the system. Reach for
another mechanism only when the layout genuinely cannot be expressed with
flexbox at all — a true two-dimensional grid of related tracks (a real media
grid, a data table's cells) is the main legitimate case for CSS Grid. Even then,
prefer flexbox for the one-dimensional parts.

The one layout this rule does not govern is a `present_files` layout tree drawn
by `MediaTree`: its grid, flex, and sizing are the agent's, written in the
protocol's CSS subset. Those style values are an approved exception to typed
end-to-end data. They travel as normalized CSS text under a closed set of
keys, and each one is checked again with the protocol's grammar
(`mediaLayoutStyleValue`) in `mediaLayoutProject` before React sees it. They
always render inside `.happy-media-tree`'s contained, clipped box.

Do not use floats, `inline-block` spacing hacks, layout tables, or manual
absolute positioning for layouts that flexbox handles; absolute positioning is
reserved for overlays, popovers, and badges that intentionally leave the flow.
Do not reach for Grid merely to center a single child — a one-item flex container
(`display: flex; align-items: center; justify-content: center`) is the standard
centering box.

Whenever component CSS deliberately uses a non-flex mechanism to arrange
multiple children, put a comment immediately beside that rule or declaration
explaining the concrete geometry that flexbox cannot express. This applies to
Grid, absolute positioning used for layout, table layout, and any other
alternative. A distant design note or an implicit visual argument is not a
justification. Ordinary text flow and the internal display mode of a leaf glyph
or control do not need a comment because they are not arranging a component's
children.

ESLint enforces this contract in production CSS and inline JSX through
`happy-layout/use-flex-layout`. An exception must target exactly one
declaration and carry a concrete explanation of the geometry, for example:

```css
/* eslint-disable-next-line happy-layout/use-flex-layout -- Two-dimensional media matrix with equal row and column tracks. */
display: grid;
```

File-wide and block-wide disables are forbidden. The companion
`happy-layout/require-layout-exception-reason` rule rejects non-local or
unexplained suppressions.

### Spacing between siblings

The flex parent owns the spacing between its immediate visual children through
`gap` or `row-gap`/`column-gap`. Reusable children such as buttons, banners,
fields, cards, and list rows must not create external margins to separate
themselves from unknown siblings. Do not simulate sibling spacing with spacer
elements, adjacent-sibling selectors, `:first-child`/`:last-child` margin
exceptions, or margins that depend on whether an optional child exists.

Conditional children must remain in the same flex flow as the elements around
them. A missing child contributes neither a box nor a gap; when it appears, the
parent's existing `gap` separates it on both sides automatically. Do not split
one visual sequence across fragments or nested wrappers that create independent
spacing islands. If a wrapper is required, it becomes a flex parent and declares
the gap for its own immediate children explicitly.

Choose gaps from the 4 px foundational grid and assert the rendered distance
between every representative pair of adjacent children. Tests for a flow with
optional content must render both the present and absent states and prove that
all remaining adjacent pairs keep the declared gap.

### Stable positions

An element keeps one position. The same control or status sits in the same
place in every row and in every state: a row's fold is on one column whether
the row is open or shut, hovered or not, and a section heading's controls share
that column. Hover, focus and state changes reveal, dim or recolour; they never
move an element, resize it, or swap it for another. Reserve the box of anything
that can appear, and fade it in.

### Full-bleed scrollports

An element that owns scrolling (`overflow: auto` or `overflow: scroll`) fills
the entire region its parent allocates to it. The scrollport itself has no
margin or padding: its viewport and scrollbar run from edge to edge on both
axes. In a flex layout it normally uses `flex: 1 1 auto`, `min-width: 0`,
`min-height: 0`, and `width: 100%` as applicable to make that ownership
explicit.

Spacing, readable maximum widths, centering, and focus-ring clearance belong to
an inner content wrapper, never to the scrollport. That wrapper is normally a
flex column with an explicit `gap`; a further inner measure may use a maximum
width and center the content while the scrollport still spans the full parent.
Keep at least the complete painted extent of an external focus ring inside the
content wrapper's safe gutter so scrolling cannot clip it.

`happy-layout/scrollport-no-spacing` enforces zero scrollport margin and
padding in production CSS and inline JSX. Do not suppress it: introduce an
inner flex wrapper and put the spacing there.

Rendering tests for every scroll surface must prove at 2× device scale that the
scrollport matches its allocated parent region, has zero computed margin and
padding, and keeps the painted focus indicator of the first, last, widest, and
narrowest representative interactive children visible in Chromium, Firefox,
and WebKit.

A fixed header above a scrollport draws no hairline. Once content scrolls under
it, a short fade in the surface's own tone marks the edge instead.

### The scrollbar

Every product scrolling surface uses `ScrollArea` from
`packages/happy-desktop-ui/src/Scrollbar.tsx`, backed by vendored shadcn
`packages/happy-desktop-ui/src/components/ui/scroll-area.tsx`
(`@base-ui/react/scroll-area`, with primitive exports tracked in
`packages/happy-desktop-ui/shadcn-patches/scroll-area-export-primitives.patch`).
Native scrollbars are suppressed on the viewport and replaced with Base UI
overlay `ScrollBar` tracks (10 px wide/tall via `w-2.5` / `h-2.5`, `p-px`,
rounded `bg-border` thumb, `z-10`). Because overlay bars do not reserve layout
space, overflow starting or ending causes zero layout gutter shift — content
never narrows or rewraps when scrolling begins.

- **Automatic** is the default (`ScrollbarVisibility = "automatic"` on
  `ThemeScope`). `--happy-scrollbar-rest-opacity` is `0` at rest and the track
  fades to full opacity (`duration-150`) while hovering (`hover`,
  `data-[hovering]`), actively scrolling (`data-[scrolling]`), or keyboard-
  focusing the viewport (`peer-focus-visible/scroll-viewport`).
- **Always visible** (`ScrollbarVisibility = "always"` on `ThemeScope`, or
  `[data-scrollbar-always]` on an individual surface) sets
  `--happy-scrollbar-rest-opacity: 1` so bars remain visible at rest.
- **Portals**: `ThemeScope` propagates the active setting through
  `ScrollbarVisibilityContext` as well as `data-scrollbar-visibility`.
  `ScrollArea` writes `data-scrollbar-visibility-fallback="always"` when
  inherited visibility is `"always"`, so dialogs and popovers portaled into
  `document.body` match in-tree scrollports without overriding a nested
  `ThemeScope`.
- **Async content growth**: `Scrollbar.tsx` mounts a zero-footprint,
  out-of-flow `ScrollAreaContent` probe with `ResizeObserver` and
  `MutationObserver` so streaming messages, expanding tree/sidebar sections,
  and deferred diffs trigger Base UI's thumb recomputation without wrapping
  caller children.
- **Documented exceptions**:
  - Untouched vendored shadcn primitives under
    `packages/happy-desktop-ui/src/components/ui/` that own internal
    scrollports (`CodeBlockContent`, `AttachmentGroup`, `CommandList`,
    `ComboboxList`, `DropdownMenuContent` / `SelectContent`, `SidebarContent`,
    `Table`), composed directly without editing vendored CLI output.
  - Third-party Shadow DOM or self-owned virtualizer/editor scrollports that
    cannot sit inside `ScrollAreaViewport`: Pierre's Shadow DOM `[data-code]`
    horizontal scrollports (`packages/happy-desktop-ui/src/pierreCodeSurface.ts`),
    Pierre's virtualizing `CodeView` (`packages/happy-desktop-ui/src/ReviewStream.tsx`),
    CodeMirror's `.cm-scroller` (`packages/happy-desktop-ui/src/CodeEditor.tsx`),
    and embedded third-party editor widgets that own internal scroll elements
    (such as BlockNote's `DocumentEditor` internals; outer document surfaces
    such as `HappyAgentDocumentSurfacePage` still wrap in `ScrollArea`). Where
    styled directly (`pierreCodeSurface.ts`, `ReviewStream.tsx`), their bars
    style against `--border` and `--muted-foreground` and inherit
    `--happy-scrollbar-rest-percent` (`0%` in Automatic mode, `100%` in Always).
  - Intentional barless horizontal scrollers (`no-scrollbar` / hidden bar)
    where another affordance communicates overflow: `ScrollingText` (alpha edge
    masks), `TabbedPane` (tab strip with optional trailing fade),
    `SidebarSpaces` (snap pager with space indicator), and `GenUiRenderView`'s
    horizontal snap strip (chevron controls).

## Text that does not fit

Never truncate menu or popover headings, headers, buttons, or settings labels.
Keep them short enough to fit, or let them wrap. Truncation is only for
unbounded user content (titles, paths, branch names, account names), with the
full text reachable elsewhere. Such content never sets the width of the popover
or row that holds it: the surrounding content does, and the user's text ends in
an ellipsis inside that width while the fixed words and marks beside it stay
whole.

## Picker levels

Picking at a higher picker level (e.g. account) descends to the next level and
keeps the picker open; only a pick at the lowest levels (model, effort) closes
it.

## Window controls

The macOS traffic lights sit in the window's top-left corner, inside the 40px
title band. That corner is a safe area, defined once by
`--happy-window-controls-width` and `--happy-window-controls-height` in
`packages/happy-desktop-ui/src/styles/window-chrome.css`. Every header sharing
the band takes its leading inset from them. A narrow header keeps that inset and
drops its secondary text, so nothing slides under the lights. Full screen
removes the lights but keeps the band, so nothing jumps to the window's top
edge.

## Sentence case

Write headings, labels, and buttons in sentence case. Do not use all caps,
typed or via `text-transform: uppercase`. Existing uppercase styles are legacy;
convert them when you touch them.

## Setup page layout

Every first-run setup screen is laid out by `SetupPage`
(`packages/happy-desktop-ui/src/SetupPage.tsx`) as a stock shadcn `Card`
centred in a full-window `ScrollArea` (with an optional onboarding sky backdrop
and `WindowDragRegion`):

1. **Header (`CardHeader`)** — optional 64 px square `LottieScene` stage (when
   `placement` is `"line"`), `title` (`CardTitle`), and short `copy`
   (`CardDescription`).
2. **Content (`CardContent`)** — live `status` (optionally reserved via
   `statusReserved` so content stays anchored while status updates), optional
   selectable `command`, and `children` (the step's list, QR code, or form).
3. **Footer (`CardFooter`)** — the card's primary `action` (or `SetupProgress`
   while running) and an optional quiet `secondary` way out (such as skipping
   an optional step).
4. **Outside the card** — an optional `footnote` line below the card when no
   `secondary` action is shown, an optional `steps` indicator above the card,
   and `identity` (top-left) / `help` (bottom-right) pinned to the window
   corners.

Keep secondary actions and footnotes in `secondary` and `footnote` rather than
mixing them into `children`, so every step preserves consistent structure and
visual hierarchy across the sequence.

## User-facing errors

Prefer fewer buttons.

Errors and troubleshooting go to the Chief of Staff. An error does not say
"show the log", and it does not get its own diagnostic buttons such as "View
log", "Copy details", or "Open logs folder". It offers one way out, "Ask Chief
of Staff", which hands the error and its context to the Chief of Staff. A direct
retry may sit beside it when retrying is the obvious recovery.

Use the existing handoff rather than building another one. It writes a labelled
draft into the Chief of Staff's conversation and opens it; nothing is sent on
the user's behalf. `HappyAgentWorkspaceStore.errorAssistanceRequest` hands off a
conversation error (`ConversationErrorCard`), and
`HappyAgentWorkspaceStore.chiefOfStaffDraftAppend` takes any other
`HappyAgentChiefOfStaffRequest`
(`happy-desktop-state/src/happyAgent/happyAgentChiefOfStaffRequest.ts`); a new
kind of error adds a variant there.

## Nested rounded corners

Nested rounded corners must be true parallel curves. When a descendant edge
occupies a rounded corner of an ancestor, use the same inset on the horizontal
and vertical axes and calculate each inner radius from the rendered geometry:

`inner radius = max(0, outer radius - inset)`

Here, `inset` is the actual distance between the two border-box edges, not only
the numeric value of a CSS `padding` declaration. It therefore includes the
ancestor border and any padding, gap, or positioning between the boxes. For
example, a 14 px outer radius with a 4 px border-box inset requires a 10 px
inner radius. If the horizontal and vertical insets differ, a circular outer
corner cannot have a circular parallel inner corner; change the layout so the
insets match rather than choosing a compromise radius. Apply the formula per
corner when radii or insets differ by corner.

Normalize pills, circles, percentage radii, and oversized radii to the curve
the browser actually renders before applying the formula. A descendant whose
corner is outside the ancestor's corner field is an independent rounded shape
and does not inherit this relationship. A fully circular mark (border-radius at least half
its smaller side) is exempt from the nested-radius rule wherever it sits,
because its curve never runs parallel to the container's corner.

`assertParallelRoundedCorners(root)` from
`packages/happy-desktop-ui/src/testing/index.ts` audits this contract across
every rounded `data-happy-desktop-ui` part under `root` when a test explicitly
calls it (as in `packages/happy-desktop-ui/src/RoundedCorners.test.tsx`).
Component fixtures should expose rounded visual parts with
`data-happy-desktop-ui` so nested geometry can be audited directly. A nested-corner
audit fails when a nested curve uses an independently selected radius or
asymmetric horizontal and vertical insets, even if a screenshot looks close.

## Blueprint coverage

Every component has its own blueprint page selected from the thin workbench
header. A page should show all supported sizes, variants, and important content
states with dimension annotations. Fixtures must use props only and must not
bootstrap the main app.

Large components follow the same rule. A rail or sidebar is not exempt because
it occupies most of the application. Add it to the blueprint and render it as a
large card with enough representative desktop canvas to show its real geometry.
Full-screen shells should appear as large cards rather than taking over the
workbench itself. Blueprint previews must always render at 100% scale: never
scale, zoom, crop, or otherwise shrink a component to fit the workbench. Expand
the card or allow the workbench to scroll around the actual target viewport
instead.

The workbench itself is drawn in the same shadcn token language as the product:
its chrome, canvas, specimen frames (`Card`), controls, and annotations resolve
to theme tokens only — a colour of its own there is as much a defect as one in
a component. `packages/happy-desktop-ui/eslint.config.mjs` enforces
`happy-theme/no-direct-color`, `happy-theme/theme-color-variables-only`, and
the layout rules on `dev/**/*.css` (intentionally leaving
`happy-theme/theme-color-variable-references-only` off there so workbench
stylesheets can define local `--workbench-*` `color-mix()` ink variables from
`--foreground`). Drafting ink for grids, rules, and ticks is mixed from
`--foreground` so the drawing inverts with the appearance instead of being
defined twice. A specimen stage (`packages/happy-desktop-ui/dev/kit.tsx`)
paints the real surface its component sits on (`app` via `bg-background`,
`chrome` via `bg-sidebar`, or `surface` via `bg-card`), so a component is
always reviewed against its true background and its footprint reads as the
interruption in the stage grid. The workbench sits under `ThemeProvider`
(`shadcn-theme-provider`): its header `ToggleGroup` switches `system` (Auto),
`light`, and `dark` mode on that provider, while `ThemeScope` carries `scheme`
and `scrollbarVisibility` (and individual specimens may pass `mode` on a nested
`ThemeScope` to review light and dark side by side).

The blueprint must stay deterministic and screenshot-safe. Avoid entrance
animations, backdrop-filter compositing, time-dependent content, network-loaded
assets, and system-font dependencies in measurement fixtures.

## Rendering tests

Visual geometry is a unit-tested API. Each component test creates one renderer
for that component and uses it to render multiple cases into separate,
explicitly sized containers. Tests query rendered parts with the shared
jquery-style `$()` helper and assert the values returned by the renderer. Do not
mount several unrelated components into one test renderer.

Run every render independently in Chromium, Firefox, and WebKit. The three
browsers must agree on the component's contract; a result is not correct merely
because one engine looks acceptable.

Each applicable test must assert:

- element coordinates, width, height, and offsets within its parent;
- visible-pixel bounding boxes for painted content;
- computed styles that define the contract, including display, box sizing,
  width, height, padding, borders, radius, background color, foreground color,
  opacity, shadows, and alignment;
- text font family, font size, weight, line height, letter spacing, line-box
  bounds, baseline, glyph-ink bounds, and offsets;
- the optical center of visible non-transparent pixels for text, icons, and
  other asymmetric painted content;
- exact colors where a shared color is intended, rather than accepting
  browser-dependent defaults;
- representative fixed, fluid, nested, full-width, and content variants.

Computed-style assertions complement pixel measurement; neither replaces the
other. Equal CSS values can rasterize differently, and similar screenshots can
hide different layout values.

Wait for bundled fonts and assets before measuring. Do not rely on platform
fonts or synthetic font weights. Every browser context and every screenshot
must use `devicePixelRatio === 2`. Save the Chromium, Firefox, and WebKit Retina
PNG for a component beside its test file so differences can be reviewed without
rerunning the app.

## Optical alignment

Mathematical box centering is necessary but insufficient. Fonts and icons have
uneven painted mass, transparent padding, ascenders, descenders, and
engine-specific rasterization. Measure the pixels users actually see.

For any element with painted content:

1. capture it at 2× after fonts and assets are ready;
2. ignore fully transparent pixels;
3. calculate the visible-pixel bounding box;
4. calculate the alpha-weighted optical center of the remaining pixels;
5. compare that center with the intended component center at backing-pixel
   precision;
6. correct the asset or component and repeat in all three browsers.

Text must have zero optical baseline drift between supported browsers. Assert
both the line metrics and painted centroid. Prefer a bundled font, explicit line
height, fixed weight, disabled font synthesis, and integer geometry. Apply a
small engine-specific optical correction only when measurement proves that the
same font and CSS still rasterize differently; keep that correction explicit and
covered by tests.

Text that reads as one line shares one baseline. When a label sits beside other
text in a row — a quiet button after a message, a tab beside a heading, a count
after a title — align the row with `align-items: baseline`, never by centring
boxes of different heights. Check the painted baselines match at 2×, not only
the DOM boxes.

Measurement precision is finer than the backing-pixel grid. Record DOM and pixel-derived values to
at least `0.001px`; use `0.05 CSS px` as the default tolerance for a calibrated baseline or
alpha-weighted optical-center value. A visible-pixel bounding edge is necessarily quantized to the
backing-pixel grid, but its discrete value must be asserted exactly; that quantization must not be
reused as a looser tolerance for the continuous alpha-weighted centroid. Prefer integer component
geometry, then sweep any font size, variation, or correction in increments no larger than `0.05px`
in all three browsers. Do not assume a fractional transform changes the raster by its declared
amount: tests must measure the response, including snapping or antialiasing changes.

### Testing text by character class

Do not treat the alpha-weighted centroid of an arbitrary string as its baseline or as a universal
vertical-centering target. Glyph content changes painted mass even when typography is perfectly
aligned: `AAAA` exercises full cap height, `Aaa` mixes cap height and x-height, `aaaa` exercises
lowercase x-height, and `1234` exercises lining figures. These strings are different measurement
classes and are not expected to share one painted centroid. If lowercase content may contain
descenders, add a separate probe such as `agyp`; `aaaa` alone does not exercise the descender band.

For every supported text class, tests must independently assert:

- the actual rendered baseline and line box, using the browser baseline measurement rather than a
  canvas estimate;
- visible ink top, bottom, and full-height bounding-box center against the intended container;
- the alpha-weighted centroid for a representative balanced reference string, while documenting
  intentional content bias for asymmetric strings;
- all supported browsers at 2× with the bundled production font and the production weight,
  letter spacing, line height, and font-feature settings.

Numbers-only controls need extra care. A digit such as `7` is top-heavy, so forcing every possible
number's alpha centroid to the box center would move its baseline and make the numeral set look
unstable. Use lining numerals so `0` through `9` occupy a common vertical figure band, and use
tabular numerals (`tabular-nums`) when counts must keep equal digit advances. Use `font-mono`
(Tailwind's monospace stack, or Geist Mono under the Vercel palette) or `tabular-nums` for
counters and numeric readouts so digit widths stay steady across updates. Custom counter tests
should cover every digit `0`–`9`, repeated and mixed multi-digit values, and a balanced reference
such as `1234`; assert a shared baseline and centered full numeral bounds for every case, then use
the balanced reference for the strict centroid assertion.

Measure the real ink bounds in the component coordinate system on every test run. For a measured
text part `P` inside host `H`, combine the rendered rectangles with `visibleMetrics()` as follows:
`inkLeft = P.x - H.x + visible.bounds.x`, `inkTop = P.y - H.y + visible.bounds.y`, and derive the
right and bottom edges by adding the visible width and height. Compare the center of those four
edges with `H.width / 2` and `H.height / 2`. Calculate the alpha centroid separately with
`P.x - H.x + visible.center.x` and `P.y - H.y + visible.center.y`. Do not substitute the CSS box,
advance width, canvas metrics, or font ascent for either painted measurement.

Pixel reconstruction must use an integer-aligned render surface as its capture coordinate system,
not an element screenshot of the text part. A text box commonly begins at a fractional coordinate;
Playwright rounds an element screenshot's clip to backing pixels, so treating that rounded image as
if it began at the fractional DOM edge can introduce roughly half a CSS pixel of error that later
center calculations accidentally cancel. Capture the stable surface, scan only the selected
element's region, and convert each backing-pixel edge and center back relative to the element's real
`getBoundingClientRect()` origin.

Keep four typography measurements separate in test output: (1) the DOM line box and baseline, (2)
raw `CanvasRenderingContext2D.measureText()` font metrics, (3) raster visible bounds, and (4) the
alpha-weighted optical center. Canvas `actualBoundingBox*` values describe the engine's outline/font
metric model and can differ materially from screenshot pixels; they are diagnostics, never a
substitute for visible bounds. A baseline may also differ numerically between engines while each
engine's painted figure is correctly centered. Assert the measured baseline precisely and require
baseline sharing among adjacent text in the same engine; do not move centered ink merely to force
different engines to report the same raw baseline number.

For a custom numeric counter, use `0` as an additional calibration glyph because its outer contour is
close to bilaterally symmetric. Assert its signed horizontal and vertical visible-bounds drift and
its signed alpha-centroid drift independently, in addition to the shared numeral baseline. Assert
discrete visible bounds exactly and assert the calibrated alpha-centroid value within `0.05px`;
assertion messages must retain the signed drift so a failure says whether the ink is high, low,
left, or right. Run this against the isolated label with the real font, foreground color, OpenType
features, weight, and styling—never against a combined pill screenshot whose fill would overwhelm
the text measurement. (`CountBadge` itself is a stock shadcn `Badge` rather than a custom-swept
pill.)

Emoji rendered as text require a separate contract from ordinary letters and numbers. The declared
UI font usually does not contain color emoji, so the browser falls through the emoji font stack to
an operating-system color font. CSS `font-size` sizes that font's em square, not the visible
artwork. Individual emoji, variation-selector forms, flags, and zero-width-joiner sequences can
therefore have different advances, painted widths, heights, baselines, and optical mass even when
they share one CSS size.

Put font emoji in a fixed, explicitly sized slot and keep adjacent text or numbers in separate
elements. Test the slot geometry first, then capture and measure each representative emoji element
independently; never calculate one centroid from a combined emoji-and-label screenshot. Cover plain
emoji, symbols with emoji presentation, flags, and joined sequences when the component accepts
them. Assert that each glyph is visible, unclipped, and acceptably centered inside its slot, but do
not require different artwork to have identical visible bounds. If exact artwork size and optical
centering must be identical across operating systems rather than only the supported desktop
browsers, use normalized bundled SVG or PNG assets instead of font fallback emoji.

Keyboard shortcut caps (`KeyCap` in `packages/happy-desktop-ui/src/Badge.tsx`)
render via stock shadcn `Kbd` (`packages/happy-desktop-ui/src/components/ui/kbd.tsx`),
holding the whole chord directly (e.g. `<Kbd>⌘K</Kbd>`). Because Unicode modifier
characters such as `⌘`, `⇧`, `⌥`, and `⌃` can resolve through platform fallback
fonts with different advances or em-square metrics than ASCII letters, verify
shortcut caps for unclipped bounds and painted ink across supported engines
rather than relying on a single whole-chord centroid.

Avatar initials are uppercase cap-band text, not arbitrary optical-center targets. Every initials
run at one size must share the same live DOM baseline and use the same bundled font metrics. Assert
the painted bounding box for representative wide, narrow, round, and two-letter runs; use `O` as
the balanced alpha-centroid calibration glyph and record its signed per-browser result within
`0.005px`. Do not force `ST`, `MJ`, `AI`, or other content-dependent centroids to zero. A correction
may be size/engine-specific only when the `O` bounds prove it, and `transform: none` must be tested
separately from a nominal zero transform because enabling a transform can change text rasterization.

Avatar image coverage, initials, and presence indicators are three independent paint contracts.
Measure image clipping against the avatar shape, initials without a presence dot overlapping their
capture, and the presence circle by itself. Presence bounds (`AvatarBadge`) must equal its declared
8px/10px/12px box (`sm` / `default` / `lg`), and its alpha centroid must be within `0.05px` of that
box center at 2×.

Generated raster icons require the same standard: do not center one by its file
rectangle alone. Assert its visible bounds and optical center inside every
button, rail item, field, or other container that uses it, since a generated
asset often carries uneven transparent margins and must be normalized before
component integration. Lucide SVG icons are exempt from the centroid rule and
follow "Icon systems" below instead.

## Icon systems

Every standard icon in Happy (2) comes from **Lucide** (`lucide-react`,
configured via `"iconLibrary": "lucide"` in
`packages/happy-desktop-ui/components.json`), matching stock shadcn/ui. All
icon imports stay inside `happy-desktop-ui`; application packages
(`happy-desktop-app`) never import `lucide-react` directly or draw their own
glyphs — they compose `happy-desktop-ui` components and pass semantic
`IconName` values.

- **`Icon` (`packages/happy-desktop-ui/src/Icon.tsx`)**: The curated house
  vocabulary. Its `IconName` union maps each semantic name used across product
  chrome (for example `compose` → `SquarePenIcon`, `edit` → `PencilIcon`,
  `close` → `XIcon`, `sidebar-collapse` → `PanelLeftIcon`,
  `sidebar-expand` → `PanelLeftDashedIcon`, `panel-collapse` →
  `PanelRightIcon`, `panel-expand` → `PanelRightDashedIcon`) onto a single
  stock `lucide-react` component. `Icon` renders an SVG with `shrink-0` (so a
  tight flex row never distorts it), `size` (default `16`, or overridden by an
  enclosing shadcn control's `[&_svg]` selectors), optional `color`
  (`currentColor` by default), `data-icon="inline-start" | "inline-end"` for
  shadcn controls, and `aria-hidden="true"` unless an `aria-label` (`role="img"`)
  is supplied.
- **Direct `lucide-react` imports in `happy-desktop-ui`**: Vendored
  `src/components/ui/**` and shadcn-composed surfaces inside `happy-desktop-ui`
  may import `lucide-react` icons directly when a specific glyph is needed
  without growing the curated `IconName` union.
- **Gen UI (`packages/happy-desktop-ui/src/genUi/GenUiIcon.tsx`)**: Maps the
  Gen UI protocol's `GenUiIconName` vocabulary directly onto stock
  `lucide-react` components as well, so Gen UI shares the same icon substrate
  as the rest of the app.

Do not hand-draw glyphs, do not add custom inline-SVG icon components, and do
not introduce another icon font or icon pack. Adding a curated icon to
`IconName` means picking the matching upstream `lucide-react` component.

### Icon semantics, sizing, and verification

Keep icon meanings consistent across the whole product:

- `compose` (`SquarePenIcon`) means creating something new (a conversation, a
  message); `edit` (`PencilIcon`) means modifying something that already
  exists. Never swap them to vary a row's look.
- `close` (`XIcon`) dismisses an affordance; `alert` (`CircleAlertIcon`) marks
  something wrong; `shield` (`ShieldCheckIcon`) communicates safety.

Lucide balances its icons on a shared 24 px keyline canvas with consistent
stroke weight and optical padding ([design principles](https://lucide.dev/contribute/icons/design-principles),
[specification](https://lucide.dev/contribute/icons/specification)). Inside
shadcn primitives (`Button`, `Badge`, `Menu`, `Tabs`, `InputGroup`), let the
component's own `[&_svg]` selectors size the glyph and mark leading/trailing
icons with `data-icon="inline-start"` or `data-icon="inline-end"` rather than
applying per-call-site nudges. Outside shadcn controls, give icons an explicit
square `size` in a flex container without compressing them (`shrink-0`).

Prove an icon integration with real painted ink (`pixelCount > 0`) and exact
box geometry (`width`/`height` matching the slot and staying intact in tight
flex rows) across Chromium, Firefox, and WebKit. Do **not** assert an ink
centroid on a Lucide icon: its alpha mass sits where Lucide's keyline canvas
places it, so a centroid assertion measures upstream artwork rather than our
layout. Optical centering still applies to text, avatars, and generated raster
assets. Give standalone, meaningful icons an accessible `aria-label`
(`role="img"`); keep decorative icons `aria-hidden="true"`.

## Generated background images

Use Codex image generation for decorative raster backgrounds instead of trying
to approximate them with CSS gradients, downloaded stock art, or hand-built
placeholder images. Generate the image in a separate Codex terminal session so
the implementation session can stay focused on component code and can review
the resulting asset deliberately. Start Codex from the repository root, ask it
to generate the image, give it the intended output location and aspect ratio,
and then inspect the generated file before integrating it.

Every request must describe the actual scene and composition in detail. Include
the image's role, subject, camera or perspective, placement of focal elements,
areas that must remain quiet enough for UI, palette, lighting, texture, aspect
ratio, and exclusions. Use this treatment phrase when the background should
match Happy (2)'s retro visual direction: **“generate retro dithered technicolor
gamma image, 20% muted.”** The phrase is a treatment, not a sufficient prompt
by itself.

For example, open a separate terminal at the repository root, start Codex, and
ask:

> Generate a background image and save the final asset at
> `packages/happy-desktop-ui/src/assets/backgrounds/agent-workspace.png`. Generate
> retro dithered technicolor gamma image, 20% muted. Show a late-1970s computer
> operations room at night from a slightly elevated three-quarter perspective:
> violet-black walls, low amber and magenta monitor glow, modular terminals,
> coiled cables, and one small green status light. Keep the center-left 45% calm
> and low-contrast so white interface text remains legible. Put the detailed
> equipment along the right and lower edges, with no people, logos, lettering,
> UI mockups, watermarks, bloom, or photorealistic lens effects. Use restrained
> ordered dithering, crisp silhouettes, a limited violet/rose/amber/cyan
> Technicolor palette, and a desktop-wide 16:9 composition. Produce a clean
> lossless PNG at 2560 × 1440.

For a quieter abstract surface, ask:

> Generate a seamless desktop application background and save it at
> `packages/happy-desktop-ui/src/assets/backgrounds/relay-field.png`. Generate retro
> dithered technicolor gamma image, 20% muted. Create an abstract field of broad
> violet-black bands, faint rose and cyan signal arcs, and sparse amber relay
> points, viewed as a flat graphic rather than a physical scene. Preserve a
> large low-detail region through the middle for panels and text. Keep contrast
> subdued, edges crisp, dithering fine and intentional, and the palette limited.
> No words, icons, logos, borders, gradients that resemble modern glossy UI,
> noise haze, watermark, or central focal object. Output a seamless 2048 × 2048
> lossless PNG.

Treat generated backgrounds as source assets, not unreviewed final UI. Confirm
that they contain no accidental text, logos, seams, compression artifacts, or
unwanted focal points. Check the crop at every supported desktop window size,
verify text contrast with the real overlay, and keep the original
high-resolution asset so derivatives can be reproduced. Background images are
decorative and must not contain information required to understand or operate
the product.

## Generated icon assets

Generate raster icons on a square canvas at a decent working resolution: use
1024 × 1024 px when possible and never less than 512 × 512 px for the source.
Generate a strictly black subject on a strictly white background, without color,
paper texture, lighting gradients, or a baked shadow unless the design calls for
one.

Prepare each generated icon as follows:

1. normalize near-black pixels to the black artwork and near-white pixels to the
   background while retaining useful anti-aliasing at the edge;
2. replace the white background with alpha transparency, including white edge
   matting, rather than merely selecting and deleting the outer white area;
3. measure the non-transparent visible bounds and alpha-weighted optical center;
4. translate the artwork within the PNG canvas until its optical center is at
   the canvas center, while retaining consistent clear space on every side;
5. export a lossless RGBA PNG at the source resolution and derive smaller sizes
   from that master;
6. verify the final PNG on both light and dark backgrounds at 2× scale.

Optical centering belongs in the PNG itself. Consumers should not need unique
CSS nudges to compensate for a badly padded asset. If several icons form a set,
normalize their perceived scale, stroke mass, visible padding, and optical center
as a group, then test them in their real component containers.

## Definition of done

A visual change is complete only when the reusable component exists in
`happy-desktop-ui`, all supported states appear on its blueprint page, the main app uses
that component instead of defining its own UI, and cross-browser unit tests prove
its dimensions, computed styles, visible bounds, colors, typography, and optical
alignment at Retina scale.
