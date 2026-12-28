use std::env;
use std::path::PathBuf;

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR missing"));
    let ui_entry = manifest_dir.join("ui").join("main.slint");
    let icon_svg = manifest_dir.join("assets").join("app-icon.svg");
    let icon_ico = manifest_dir.join("assets").join("app-icon.ico");

    println!("cargo:rerun-if-changed={}", manifest_dir.join("ui").display());
    println!("cargo:rerun-if-changed={}", icon_svg.display());
    println!("cargo:rerun-if-changed={}", icon_ico.display());

    slint_build::compile(&ui_entry).expect("Failed to compile Slint UI");

    // Embed multi-resolution Windows icon (.ico) into wedebug.exe when built on Windows
    #[cfg(target_os = "windows")]
    {
        if icon_ico.exists() {
            let mut res = winresource::WindowsResource::new();
            res.set_icon(icon_ico.to_str().expect("valid UTF-8 icon path"));
            res.set("ProductName", "WeDebug");
            res.set("FileDescription", "WeDebug — Website Debugger");
            if let Err(err) = res.compile() {
                println!("cargo:warning=Could not embed Windows icon: {}", err);
            }
        }
    }
}
