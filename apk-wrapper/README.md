# APK wrapper — برامجي + الدهب والعملة

TWA (Bubblewrap) wrappers around the two PWAs:

- برامجي: https://mo-elshrkawy.github.io/daftar-flous/baramji/ (`com.moelshrkawy.baramji`)
- الدهب والعملة: https://mo-elshrkawy.github.io/daftar-flous/dahab/ (`com.moelshrkawy.dahab`)

Install once; content updates instantly from GitHub Pages. No Play Store, zero cost.

## Live widget (dahab)

`widget-src/` + `apply-widget.sh` add a native `AppWidgetProvider` to the
generated dahab project: 21k gold (EGP/gram) + USD/EGP, refreshed every
30 minutes (Android minimum for `updatePeriodMillis`) from the same public
sources the PWA uses (`api.gold-api.com`, `open.er-api.com`), with the last
good values cached offline. Tap opens the app. Re-run `apply-widget.sh`
after any `bubblewrap update` (it regenerates the manifest).

## Build in CI

Actions → "Build APKs" → Run workflow. It generates both projects
(`generate-ci.js`), applies the widget, builds signed APKs, uploads
artifacts and creates a GitHub Release with direct install links.

For the same signing key as the original APKs (assetlinks verification +
in-place updates), set repo secrets `KEYSTORE_BASE64`,
`BUBBLEWRAP_KEYSTORE_PASSWORD`, `BUBBLEWRAP_KEY_PASSWORD`.
The keystore itself must never be committed.

## Digital Asset Links

`assetlinks.json` must be served from
`https://mo-elshrkawy.github.io/.well-known/assetlinks.json`
(the `mo-elshrkawy.github.io` repo, root) — not from this project repo,
because TWA verification checks the host root. Without it the apps still
install and work, but Chrome shows the browser address bar.
