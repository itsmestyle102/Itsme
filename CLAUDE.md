# ITSME Website Repo — Claude Code Instructions
Follow `AGENTS.md` (and `../AGENTS.md`) strictly:
- Auto-build (`npm.cmd run build:skip-checks`), commit & push to GitHub (`origin/main` → Cloudflare Pages), and publish R2 Edge Config without asking.
- Keep `/admin`, `/admin1` (shared `src/components/AdminDashboard.astro`), and `../Google-Apps-Script/Code.gs` synced. Heavy code (Color Changer, 3D, Camera AR) stays strictly in GitHub + Cloudflare.
- Save tokens: ignore `dist/`, `.astro/`, `node_modules/`, `screenshots/`; use targeted grep/line ranges on large files.
- Official footer email `itsmestyle102@gmail.com` (never `101`) always visible; clean sentence line breaks across customer UI; Lucky Draw hard-locked when `allowWinPublished` is OFF; outgoing email templates manageable in Admin & Sheet 02.
