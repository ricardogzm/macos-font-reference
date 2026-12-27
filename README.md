# macos-font-reference

Reference renders of open fonts on real macOS, made on GitHub-hosted runners: the same glyph grid through
Chrome and straight through CoreText, light and dark, at 1x and 2x, with font smoothing on, off and at each
`AppleFontSmoothing` level. Used to compare Linux text rendering with macOS pixel by pixel.

Run the `render` workflow and download the artifacts. `spec.json` defines the grid; `node render.mjs <browser>
<outdir>` renders the same pages with any local Chromium.

The fonts in `fonts/` come from [google/fonts](https://github.com/google/fonts) under the SIL Open Font License
(see the `OFL.txt` file beside each).
