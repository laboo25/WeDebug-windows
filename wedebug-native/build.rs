use std::env;
use std::path::PathBuf;

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR missing"));
    let ui_entry = manifest_dir.join("ui").join("main.slint");
    println!("cargo:rerun-if-changed={}", manifest_dir.join("ui").display());
    slint_build::compile(&ui_entry).expect("Failed to compile Slint UI");
}
