use std::collections::HashMap;
use std::time::{Duration, Instant};
use reqwest::redirect::Policy;
use reqwest::Client;
use scraper::{Html, Selector};
use serde::Serialize;

use crate::core::module::{InspectionContext, ModuleOutput};
use crate::core::security::validate_public_url;
use crate::core::version;
use crate::registry::ModuleRegistry;

const MAX_HTML_BYTES: usize = 2 * 1024 * 1024;
const MAX_REDIRECTS: usize = 5;

#[derive(Debug, Clone, Serialize)]
pub struct InspectionReport {
    pub app_version: String,
    pub requested_url: String,
    pub final_url: String,
    pub page_title: String,
    pub status_code: u16,
    pub status_text: String,
    pub ttfb_ms: u64,
    pub total_ms: u64,
    pub transfer_bytes: usize,
    pub dom_element_count: usize,
    pub issue_count: usize,
    pub modules: HashMap<String, ModuleOutput>,
}

/// Executes a safe, size-bounded inspection across every module in `ModuleRegistry`.
pub async fn run_inspection(
    registry: &ModuleRegistry,
    raw_url: &str,
    hard_reload: bool,
) -> Result<InspectionReport, String> {
    let requested_url = validate_public_url(raw_url).map_err(|e| e.to_string())?;
    let client = Client::builder()
        .timeout(Duration::from_secs(8))
        .redirect(Policy::none())
        .user_agent(format!("WeDebug/{} (+https://github.com/wedebug/wedebug)", version::APP_VERSION))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {}", e))?;

    let mut current_url = requested_url.clone();
    let mut redirect_chain = Vec::new();
    let started = Instant::now();

    let response = loop {
        let mut req = client.get(current_url.clone());
        if hard_reload {
            req = req
                .header(reqwest::header::CACHE_CONTROL, "no-cache, no-store, max-age=0")
                .header(reqwest::header::PRAGMA, "no-cache");
        }
        let resp = req
            .send()
            .await
            .map_err(|e| format!("Request failed: {}", e))?;

        if resp.status().is_redirection() && redirect_chain.len() < MAX_REDIRECTS {
            if let Some(loc) = resp.headers().get(reqwest::header::LOCATION) {
                let loc_str = loc.to_str().map_err(|_| "Invalid redirect Location header".to_string())?;
                let next_url = current_url
                    .join(loc_str)
                    .map_err(|e| format!("Invalid redirect URL: {}", e))?;
                let validated = validate_public_url(next_url.as_str()).map_err(|e| e.to_string())?;
                redirect_chain.push(current_url.to_string());
                current_url = validated;
                continue;
            }
        }
        break resp;
    };

    let ttfb_ms = started.elapsed().as_millis() as u64;
    let status = response.status();
    let status_code = status.as_u16();
    let status_text = status.canonical_reason().unwrap_or("Status").to_string();
    let protocol = format!("{:?}", response.version());

    let headers: Vec<(String, String)> = response
        .headers()
        .iter()
        .map(|(k, v)| (k.as_str().to_string(), v.to_str().unwrap_or("").to_string()))
        .collect();

    let content_encoding = headers
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case("content-encoding"))
        .map(|(_, v)| v.clone())
        .unwrap_or_default();

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed reading body: {}", e))?;
    let total_ms = started.elapsed().as_millis() as u64;

    let bounded = if bytes.len() > MAX_HTML_BYTES {
        &bytes[..MAX_HTML_BYTES]
    } else {
        &bytes[..]
    };
    let transfer_bytes = bytes.len();
    let raw_html = String::from_utf8_lossy(bounded).to_string();
    let document = Html::parse_document(&raw_html);

    let title_sel = Selector::parse("title").expect("valid selector");
    let page_title = document
        .select(&title_sel)
        .next()
        .map(|n| n.text().collect::<String>().trim().to_string())
        .unwrap_or_else(|| current_url.host_str().unwrap_or("Untitled").to_string());

    let all_sel = Selector::parse("*").expect("valid selector");
    let dom_element_count = document.select(&all_sel).count();

    let ctx = InspectionContext {
        requested_url: &requested_url,
        final_url: &current_url,
        status_code,
        status_text: &status_text,
        protocol: &protocol,
        ttfb_ms,
        total_ms,
        content_length_bytes: transfer_bytes,
        content_encoding: &content_encoding,
        redirect_chain: &redirect_chain,
        headers: &headers,
        raw_html: &raw_html,
        document: &document,
    };

    let modules = registry.run_all(&ctx);
    let issue_count = modules
        .get("diagnostics")
        .map(|m| {
            m.diagnostics
                .iter()
                .filter(|d| d.severity == "error" || d.severity == "warn")
                .count()
        })
        .unwrap_or(0);

    Ok(InspectionReport {
        app_version: version::full_version_label(),
        requested_url: requested_url.to_string(),
        final_url: current_url.to_string(),
        page_title,
        status_code,
        status_text,
        ttfb_ms,
        total_ms,
        transfer_bytes,
        dom_element_count,
        issue_count,
        modules,
    })
}
