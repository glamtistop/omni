# Notes for anyone (or any AI builder) working on Omni Part Maker

Read this before changing the app.

## Basics
- Repository: `glamtistop/omni`. The live app is `index.html`, with `sw.js` for offline caching.
- Live site: https://glamtistop.github.io/omni/ (GitHub Pages). **Merging to `main` deploys it.**
- Work on a new branch and open a pull request.
- Run `node tests/precision.cjs` before merging.
- When the app changes, update `VERSION` in `sw.js` so devices pick up the new copy.

## Change log

### 2026-12-22 · Prompt-first storage
- Small, medium and large storage presets are estimates. Explicit dimensions win. Rounded rectangles have parallel lip offsets. Use Resize box and lid together to regenerate the pair.

### 2026-12-22 · Photo placement and outline timing
- Flush pending outline settings before building. Auto supports local artwork on fitted lids, open-box undersides and free solids. Fit keeps a centered image inside the face and Fill crops it.
- Saved projects record the units of offsets and insets. Keep the fast-build regression and the photo routing tests in tests/precision.cjs.

### 2026-12-21: photo to xTool (pull request #20, merged and live)
- Auto accepts an uploaded photo and traces it on the device (`buildFromPhoto`, `buildFromText`). It used to reject uploads.
- Traced cutouts keep the image's proportions. One typed size sets the other; two sizes mean "fit inside".
- The Export step previews the print file using the same code as the saved PNG (`xPreview`, `printGeom`, `paintPrint`), including calibration and bleed.
- Saved projects keep the full processed image resolution, rotation and stretch.

**Checked:** `tests/precision.cjs`; a browser run covering part size, model orientation, export size, artwork placement, preview against exported PNG, and save then reopen.

**Not checked:** a real print on the xTool Omni.

## Keep it this way
- The preview and the saved print file must share the same sizing math.
- Saving a project must not shrink the image or drop rotation or stretch.

Add a new entry to the change log with each change.
