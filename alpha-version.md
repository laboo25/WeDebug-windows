# WeDebug — Alpha Version Roadmap (`alpha-version.md`)

**Current Version:** `0.1.0-alpha`  
**Version Bump Policy:** `major-update.new-feature.fix-bug`  
**Main Project:** `wedebug-native/` (Rust + Slint, MIT License, 100% Free & Open Source)  
**Simulator:** Root Vite + React app (mirrors main app modules, registry, and global theme tokens)  
**Release Artifact:** `WeDebug-v0.1.0-windows-x64.exe`

## Alpha Phases Status

| Phase | Milestone | Status | Notes |
| --- | --- | --- | --- |
| Phase 1 | Architecture & Modular Registry | Complete | Central `ModuleRegistry` created in Rust (`src/registry/mod.rs`) and mirrored in simulator (`src/registry/moduleRegistry.ts`). |
| Phase 2 | Global Styling & Reusable UI | Complete | Single global styling file (`ui/styles/global.slint` + `src/styles/global.css`) with dark/light tokens and reusable components. |
| Phase 3 | Core Inspection Modules | Complete | Overview, Headers, DOM & Meta, Assets & Links, Diagnostics (Security/A11y/SEO), and Performance modules implemented. |
| Phase 4 | Safe Networking & Export | Complete | Public HTTP(S) URL validator blocking private/loopback ranges, manual redirect hops, size cap, JSON report export. |
| Phase 5 | CI/CD Windows Release Workflow | Complete | `.github/workflows/release.yml` builds `WeDebug-v0.1.0-windows-x64.exe` and auto-publishes GitHub Release on success. |

## All Alpha Phases Complete — Ready for Beta

All `v0.1.0-alpha` phases are now complete. You can move to the next release cycle by creating **`beta-version.md`** (`0.2.0-beta`) with planned beta milestones:

- Live Chromium/WebView2 console & network waterfall capture in Windows native build
- Localhost dev-server debugging opt-in toggle with explicit user confirmation
- Saved inspection history & diff comparison between two snapshots
- Multi-tab target sessions and keyboard shortcut palette
- Automated Windows installer (`.msi` / WiX open-source toolset) alongside portable `.exe`
