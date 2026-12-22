# ITSME Website Repo — AI Agent Rules (GitHub + Cloudflare)

See parent workspace `../AGENTS.md` for full details. Core rules:
1. **Primary Systems & Auto-Deploy:** GitHub (`origin/main`) + Cloudflare Pages (`itsme.style`) + Cloudflare R2 (`img.itsme.style`). Build with `npm.cmd run build:skip-checks`, commit & push automatically, and sync R2 Edge Config via `node ../Upload-Tools/sync-storage-providers.mjs --publish-edge-config`.
2. **3-Way Admin Sync:** `/admin` and `/admin1` share `src/components/AdminDashboard.astro` (`mode="primary" | "backup"`), synced 100% with `../Google-Apps-Script/Code.gs`.
3. **Heavy-Code Exclusion:** Color Changer (`src/utils/shirt-recolor-engine.ts`), 3D Catwalk & Camera AR (`src/components/ShirtInteractiveStudio.astro`) live strictly on GitHub + Cloudflare — do NOT bloat Google Sheet with heavy code.
4. **Token Saving:** Never scan `dist/`, `.astro/`, `node_modules/`, `screenshots/`, or read all of `src/data/gallery.json` / `AdminDashboard.astro` when targeted line ranges suffice.
5. **Brand & Safety:** Official company email `itsmestyle102@gmail.com` ("có 1 không 2", never `101`) must always be visible in footer on all devices and used as customer email Reply-To & admin heart account. Use clean sentence-level line breaks on all customer-facing copy. Lucky Draw must NEVER allow a customer code to win when `allowWinPublished` is OFF.
