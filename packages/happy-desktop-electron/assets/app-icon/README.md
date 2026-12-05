# Application icon assets

`source.png` is the editable 1024 × 1024 application artwork. The files under
`generated/` are committed build inputs shared by development and packaged
macOS applications.

Regenerate both derivatives after changing the source:

```sh
pnpm desktop:assets
```

The in-app mark (`logo-black.png` and `logo-white.png` in
`happy-desktop-ui/src/assets/brand/`), the renderer favicons and the web
build's icons are drawn from the same `source.png`:

```sh
node scripts/create-brand-marks.mjs
```
