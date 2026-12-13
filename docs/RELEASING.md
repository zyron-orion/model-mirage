# Publishing a release

ModelMirage is published as source on GitHub. The in-app update check reads the
latest GitHub release from `zyron-orion/model-mirage`; end users never enter a
repository slug.

## Before a release

1. Confirm the version in `package.json` and `src/version.ts` (`APP_VERSION`).
2. Run all checks locally:

   ```bash
   npm ci
   npm run check
   npm run check:ui
   npm test
   npm run build
   npm run build:ui
   ```

3. Keep `docs/PHASE4.md` status aligned with the code.
4. Never commit `providers.local.json`, `.env`, or any real API key. See
   `SECURITY.md` and `.gitignore`.

## Publish

Push a version tag; the GitHub Actions workflow in `.github/workflows/ci.yml`
runs the same checks on the tag.

```bash
git tag v0.1.0
git push origin main
git push origin v0.1.0
```

Then create a GitHub release from the tag at
https://github.com/zyron-orion/model-mirage/releases/new and attach any build
artifacts you want the update panel to link to. The update check reads
`tag_name`, `html_url`, and `assets[].browser_download_url` from the
`/releases/latest` endpoint; it does not install anything by itself.

## After a release

Open the GUI, go to **Updates**, and run the manual check. It should show the
new version and link to the release. Nothing is checked automatically on
startup.
