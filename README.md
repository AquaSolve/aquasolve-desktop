# AquaSolve for Linux — desktop shell (Tauri 2)

Packages the verified AquaSolve web export as a native Linux desktop app.

- **App ID:** `com.aquasolveapp.AquaSolve`
- **Version:** 1.1.4 (matches the current AquaSolve release)
- **Publisher:** M&N Global Sales LLC — contact hola@aquasolveapp.com

## Layout

- `app-web/` — the bundled web export served locally by the shell
  (index.html sha256 `c4971ae3d890c49554da35d802f221497d11175782f713898bc9650403a3a507`,
  byte-identical to the export live at app.aquasolveapp.com on 2026-12-13).
  The shell never loads a remote URL as its content.
- `src-tauri/` — the Rust/Tauri 2 shell. `shell-init.js` is injected before
  the app: it turns any connection failure into a clear in-app message
  (offline banner / start-up watchdog), and routes external links to the
  system browser via the opener plugin.
- `data/` — desktop metadata: AppStream metainfo (validated), `.desktop`
  file, screenshots taken from the running desktop build.
- `cargo-sources.json` — vendored Rust dependencies for offline builds
  (generated with flatpak-cargo-generator).
- `flathub-ready/` — the complete, unsent Flathub submission package and
  the maintainer's step list.
- `flatpak-local/` — local proof-build manifest (dir source) and staging.
- `dist/` — built `.deb` and `.AppImage` from this tree.

## Build (local packages)

```sh
export RUSTUP_HOME=$HOME/workspace/tools/rust/rustup
export CARGO_HOME=$HOME/workspace/tools/rust/cargo
export PATH="$CARGO_HOME/bin:$PATH"
npm install
npx tauri build --bundles deb,appimage
```

Note: in this VM the AppImage bundling step runs `linuxdeploy` manually
afterwards with `APPIMAGE_EXTRACT_AND_RUN=1` + `chmod -R a+rX` on the
AppDir, because the VM has no FUSE device.

## Flatpak

The submission manifest is `flathub-ready/com.aquasolveapp.AquaSolve.json`
(GNOME 49 runtime, sources vendored, build fully offline). Per Flathub's
Generative AI policy, the submission itself (manifest wording, PR and
reviewer replies) is written and operated by the human maintainer —
see `flathub-ready/PASOS-PARA-TON.md`.
