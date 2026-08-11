# Hacker House Goa 2026 — Builder Graphic Generator

Upload a photo, get a branded Hacker House Goa 2026 graphic, download or push straight to an X compose window. Everything renders on-device with the Canvas API — no backend, no upload, no build step.

**Two formats in one tool:**
- **PFP Frame** — a circular dial/passport-stamp frame around your photo, sized and laid out to survive X's circular avatar crop.
- **Builder ID Card** — a 1200×675 event-badge card with your photo, name, stack/role, and an auto-generated "builder title" (reroll for a new one).

## Run it locally

No build step, no dependencies to install. Any static file server works, e.g.:

```bash
cd hhgoa
python3 -m http.server 8080
# open http://localhost:8080
```

or `npx serve .`, or just open `index.html` directly (HEIC conversion and clipboard copy need `http://` or `https://`, so a local server is recommended over `file://`).

## Deploy it

Drag the folder onto [Netlify Drop](https://app.netlify.com/drop), run `vercel` in the folder, or push it to a repo and enable GitHub Pages on the `main` branch — it's plain static files, so any of these work with zero configuration.

## Architecture

```
index.html        Markup + ARIA structure, format tabs, form fields, share panel
css/style.css      Design tokens (palette/type/radius) + responsive layout
js/titles.js       Builder-title word bank + random generator
js/renderer.js     Pure canvas drawing functions (no DOM/state) for both formats
js/app.js          State, upload/HEIC pipeline, drag-to-pan, render loop, download, X share
```

**Why this split:** `renderer.js` never touches the DOM or app state — it's `renderFrame(ctx, size, img, transform, theme)` and `renderCard(ctx, w, h, img, transform, theme, data)`, both pure functions of their arguments. That made it possible to unit-test the drawing code headlessly with `node-canvas` while building (feed it a synthetic image, render every theme × format combination, catch exceptions and eyeball the PNGs) without ever opening a browser — and it means the same renderer could be reused for a future batch/export tool or an OG-image API without change.

**Photo pipeline:** `<input type="file">` + drag-and-drop both funnel into one `handleFile()`. Validates MIME type/extension and a 15MB size cap first, converts HEIC/HEIF via `heic2any` (loaded from a CDN, only invoked when needed), then loads the result into an `Image`. Pan and zoom are stored as normalized values (`zoom` 1–2.5, `panX`/`panY` in −1..1) rather than pixels, so the same transform is valid regardless of which canvas resolution is currently active (1200×1200 for the frame, 1200×675 for the card) — switching formats never resets your crop.

**Render loop:** every input (drag, zoom slider, text field, theme swatch) calls `scheduleRender()`, which coalesces multiple updates into a single `requestAnimationFrame` call. Typing in the name field re-renders at 60fps ceiling, not once per keystroke synchronously.

**Export:** `canvas.toBlob('image/png', 1)` at the full 1200px render resolution (not the CSS display size), so the download is crisp regardless of how small the on-screen preview is.

**Share to X:** X's web intent (`twitter.com/intent/tweet`) can prefill text but cannot attach an image — there's no public API for that from a pure static site. The tool downloads the PNG and opens the compose window in the same click, with the image saved to Downloads so it's one drag away from the tweet box. The compose text is editable in-page before opening, with a copy-to-clipboard fallback for anyone who blocks popups.

## Accessibility notes

- Format switch is a real `role="tablist"`/`role="tab"` pair with arrow-key navigation.
- The dropzone is keyboard-operable (`Enter`/`Space`) and screen-reader labelled; upload/share status messages use `aria-live="polite"`.
- Palette swatches use `aria-pressed`; all interactive elements have visible focus rings (`:focus-visible`).
- `prefers-reduced-motion` disables the one decorative animation (the spinning sun mark in the header).
- Color pairings (sand-on-ocean, coral/gold accents on dark) were chosen for contrast at both body-text and small-label sizes.

## Browser support

Built on standard Canvas 2D, Pointer Events, and `<input type="file">` — works in current Chrome, Safari, Firefox, and Edge on both desktop and mobile. Touch is handled via Pointer Events with a Touch Events fallback for older mobile Safari.

## Known limitations / what I'd build next

See the write-up (`WRITEUP.md`) for the full answer — short version: a real face-detection-assisted auto-crop, a proper 1:1 square export option for the card, and a "download as a set" (frame + card + a few palette variants at once) for people who don't want to fiddle with the reroll button five times.
