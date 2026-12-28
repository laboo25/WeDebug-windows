# WeDebug (Native Windows App — Rust + Slint)

**Version:** `0.10.0-beta`  
**Setup Installer:** `WeDebug-v0.10.0-setup-x64.exe`  
**Portable Executable:** `WeDebug-v0.10.0-portable-x64.exe`  
**License:** MIT (100% free and open-source stack)

This directory is the **main WeDebug project**. The React application in the repository root is strictly an interactive browser simulator that mirrors this architecture, registry, modules, and global styling tokens.

## Build & Run on Windows (Free Tools)

1. Install [Rust](https://rustup.rs/) (`x86_64-pc-windows-msvc` toolchain).
2. From `wedebug-native/`:
   ```bash
   cargo run
   ```
3. Build optimized Windows release binary:
   ```bash
   cargo build --release --target x86_64-pc-windows-msvc
   ```
4. Build Windows Setup installer (optional, using free [Inno Setup 6](https://jrsoftware.org/isinfo.php)):
   ```powershell
   & "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" /DAppVersion=0.10.0 installer\wedebug.iss
   ```

## Automatic GitHub Release Builds (No Workflow Artifacts)

`.github/workflows/release.yml` builds directly on `windows-latest`, skips uploading GitHub Actions workflow artifacts, and automatically publishes both `WeDebug-v<version>-setup-x64.exe` and `WeDebug-v<version>-portable-x64.exe` to **GitHub Releases** whenever:
- Changes in `wedebug-native/**` or `.github/workflows/release.yml` are pushed to `main`/`master`
- A version tag (`v*.*.*`) is pushed
- The workflow is run manually (`workflow_dispatch`)

## Version Bump Convention

`major-update.new-feature.fix-bug` (example: `0.2.0` -> `0.2.1` bug fix, `0.3.0` new feature, `1.0.0` major update).
