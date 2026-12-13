# Publishing a release

ModelMirage is published on GitHub as source plus release assets: Windows
desktop installers and portable executables for both 64-bit (`x64`) and
32-bit (`x86`), and a ZIP with the web UI build and the CLI. The in-app
update check reads the latest GitHub release from
`zyron-orion/model-mirage`; end users never enter a repository slug.

## Before a release

1. Bump the version in one place with `npm version <x.y.z> --no-git-tag-version`
   (updates `package.json` and the lockfile), then set the same value in
   `src/version.ts` (`APP_VERSION`), `src-tauri/tauri.conf.json`, and
   `src-tauri/Cargo.toml`.
2. Run all checks locally:

   ```bash
   npm ci
   npm run check
   npm run check:ui
   npm test
   npm run build
   npm run build:ui
   npm run desktop:build
   ```

   On Windows without the MSVC linker, build the desktop app with the GNU
   toolchain instead: `rustup run stable-x86_64-pc-windows-gnu cargo build`
   is not enough on its own; run the Tauri build with
   `RUSTUP_TOOLCHAIN=stable-x86_64-pc-windows-gnu npm run desktop:build`
   (a MinGW-w64 `gcc` must be on `PATH`). GitHub Actions uses MSVC.

3. Keep `docs/PHASE4.md` status aligned with the code.
4. Never commit `providers.local.json`, `.env`, or any real API key. See
   `SECURITY.md` and `.gitignore`.

## Publish

Push a version tag; the GitHub Actions workflow in `.github/workflows/ci.yml`
runs the same checks on the tag.

```bash
git tag v0.1.7
git push origin main
git push origin v0.1.7
```

Pushing the tag triggers two workflows: `ci.yml` (checks) and
`desktop.yml` (Windows app), which builds both 64-bit
(`x86_64-pc-windows-msvc`) and 32-bit (`i686-pc-windows-msvc`) apps and
uploads both setup EXEs and both portable EXEs to the release (creating
the release with generated notes if needed).
Then create or edit the GitHub release from the tag at
https://github.com/zyron-orion/model-mirage/releases/new, replace the
generated notes with the curated ones, and attach the web/CLI ZIP. The
update check reads `tag_name`, `html_url`, and
`assets[].browser_download_url` from the `/releases/latest` endpoint; it
does not install anything by itself. Release executables are unsigned, so
Windows SmartScreen may warn on first launch.

## After a release

Open the GUI, go to **Updates**, and run the manual check. It should show the
new version and link to the release. Nothing is checked automatically on
startup.
