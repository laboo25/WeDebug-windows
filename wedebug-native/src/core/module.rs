use scraper::Html;
use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModuleMeta {
    pub id: String,
    pub label: String,
    pub group: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyValueEntry {
    pub key: String,
    pub value: String,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosticEntry {
    pub severity: String, // "error" | "warn" | "info" | "pass"
    pub code: String,
    pub message: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssetEntry {
    pub kind: String,
    pub url: String,
    pub detail: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ModuleOutput {
    pub module_id: String,
    pub count_label: String,
    pub key_values: Vec<KeyValueEntry>,
    pub diagnostics: Vec<DiagnosticEntry>,
    pub assets: Vec<AssetEntry>,
}

/// Shared read-only context passed to every registered DebugModule.
pub struct InspectionContext<'a> {
    pub requested_url: &'a Url,
    pub final_url: &'a Url,
    pub status_code: u16,
    pub status_text: &'a str,
    pub protocol: &'a str,
    pub ttfb_ms: u64,
    pub total_ms: u64,
    pub content_length_bytes: usize,
    pub content_encoding: &'a str,
    pub redirect_chain: &'a [String],
    pub headers: &'a [(String, String)],
    pub raw_html: &'a str,
    pub document: &'a Html,
}

/// Pluggable contract implemented by every WeDebug inspection module.
pub trait DebugModule: Send + Sync {
    fn meta(&self) -> ModuleMeta;
    fn run(&self, ctx: &InspectionContext<'_>) -> ModuleOutput;
}
