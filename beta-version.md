# WeDebug — Beta Version Roadmap (`beta-version.md`)

**Current Version:** `0.2.0-beta`  
**Previous Version:** `0.1.0-alpha` (all alpha phases complete in `alpha-version.md`)  
**Version Bump Policy:** `major-update.new-feature.fix-bug`  
**Main Project:** `wedebug-native/` (Rust + Slint, MIT License)  
**Release Files (GitHub Release — no workflow artifact upload):**  
- Setup Installer: `WeDebug-v0.2.0-setup-x64.exe`  
- Portable Executable: `WeDebug-v0.2.0-portable-x64.exe`

## Beta Phases Status

| Phase | Milestone | Status | Notes |
| --- | --- | --- | --- |
| Phase 1 | React Toolkit Module | Complete | Detects React, Next.js, Vue, Nuxt, Svelte, Angular, Astro, Vite, SSR/hydration roots, inline scripts, and bundle assets. |
| Phase 2 | Redux Toolkit & State Inspector | Complete | Detects and safely parses preloaded/hydration JSON state (`__NEXT_DATA__`, `__INITIAL_STATE__`, `__PRELOADED_STATE__`, `__NUXT__`, Redux/Zustand/Pinia markers) with slice breakdown. |
| Phase 3 | Lightroom Media & Audit Tools | Complete | Real rule-based audit across Media/Images, Typography, Color Tokens, Responsive Viewport, SEO, Accessibility, and Best Practices (no fake scores). |
| Phase 4 | Server, Runtime & API Probe | Complete | Detects origin servers/runtimes (Node/Express, Nginx, Cloudflare, ASP.NET, Django, etc.), inspects cookie flags, CORS, caching, and supports live `GET`/`HEAD`/`OPTIONS` endpoint probing. |
| Phase 5 | Version Sync & Release Build | Complete | Synced `0.2.0-beta` across `Cargo.toml`, `package.json`, UI, `server.ts`, `installer/wedebug.iss`, and `.github/workflows/release.yml` publishing Setup + Portable EXEs directly to GitHub Releases. |
