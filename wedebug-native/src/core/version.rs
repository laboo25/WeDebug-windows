/// Single source of truth for WeDebug version metadata.
/// Bumping policy: major-update.new-feature.fix-bug
pub const APP_NAME: &str = "WeDebug";
pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const RELEASE_CHANNEL: &str = "beta";

pub fn full_version_label() -> String {
    format!("{}-{}", APP_VERSION, RELEASE_CHANNEL)
}

pub fn windows_portable_artifact_name() -> String {
    format!("{}-v{}-portable-x64.exe", APP_NAME, APP_VERSION)
}

pub fn windows_setup_artifact_name() -> String {
    format!("{}-v{}-setup-x64.exe", APP_NAME, APP_VERSION)
}
