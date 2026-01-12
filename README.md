# Japanese Phone Wallpaper (GitHub Pages)

Static web app that generates PNG “pages” of Japanese N4 vocabulary (Kanji / Kana / Meaning) using an on-page template editor.

## Run locally

From the repo root:

```bash
python -m http.server 5173
```

Then open:

- http://localhost:5173/

(Any simple static server works; this one is just convenient.)

## Deploy to GitHub Pages

This project is pure static HTML/CSS/JS (no build step).

1. Push this repo to GitHub.
2. In GitHub: **Settings → Pages**
3. Under **Build and deployment**:
   - **Source**: Deploy from a branch
   - **Branch**: `main` (or `master`)
   - **Folder**: `/ (root)`
4. Save. After a minute, your site will appear at the Pages URL GitHub shows.

## Notes

- Templates are stored in your browser `localStorage` under the key `jpWallpaperTemplates_v1`.
- The word list is in `src/words_n4.json` and is read-only in the UI (by design).
