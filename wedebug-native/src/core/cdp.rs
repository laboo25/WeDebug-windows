use std::collections::HashMap;
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
use base64::{engine::general_purpose::STANDARD, Engine as _};
use futures_util::{SinkExt, StreamExt};
use image::ImageFormat;
use serde_json::{json, Value};
use tokio_tungstenite::connect_async;
use tokio_tungstenite::tungstenite::Message;
use url::Url;

use crate::core::module::{DiagnosticEntry, KeyValueEntry};

/// Default Chrome DevTools Protocol remote debugging port.
pub const DEFAULT_CDP_PORT: u16 = 9222;

/// Represents a discoverable browser tab or Android WebView debug target.
#[derive(Debug, Clone)]
pub struct CdpTarget {
    pub title: String,
    pub url: String,
    pub target_type: String,
    pub ws_url: String,
}

/// Decoded PNG screenshot captured from an attached live CDP tab or mobile WebView.
#[derive(Debug, Clone)]
pub struct PreviewScreenshot {
    pub rgba: Vec<u8>,
    pub width: u32,
    pub height: u32,
    pub viewport_width: f64,
    pub viewport_height: f64,
    pub target_url: String,
}

/// Structured live telemetry captured from a user's existing Edge/Chrome/WebView2
/// or USB-forwarded mobile Android Chrome / WebView tab over loopback CDP (0 MB bundled engine).
#[derive(Debug, Clone, Default)]
pub struct CdpSnapshot {
    pub active_ws_url: String,
    pub target_title: String,
    pub target_url: String,
    pub target_origin: String,
    pub elements_entries: Vec<KeyValueEntry>,
    pub console_entries: Vec<DiagnosticEntry>,
    pub network_entries: Vec<KeyValueEntry>,
    pub cookie_entries: Vec<KeyValueEntry>,
    pub storage_entries: Vec<KeyValueEntry>,
}

fn is_loopback_ws_url(raw: &str) -> bool {
    let Ok(parsed) = Url::parse(raw) else {
        return false;
    };
    if parsed.scheme() != "ws" {
        return false;
    }
    matches!(
        parsed.host_str(),
        Some("127.0.0.1") | Some("localhost") | Some("::1") | Some("[::1]")
    )
}

fn redact_value(val: &str) -> String {
    format!("[redacted, {} chars]", val.chars().count())
}

fn format_bytes(bytes: f64) -> String {
    if bytes >= 1024.0 * 1024.0 {
        format!("{:.2} MB", bytes / (1024.0 * 1024.0))
    } else if bytes >= 1024.0 {
        format!("{:.1} KB", bytes / 1024.0)
    } else {
        format!("{:.0} B", bytes.max(0.0))
    }
}

pub fn parse_port(raw: &str) -> Result<u16, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(DEFAULT_CDP_PORT);
    }
    let port: u16 = trimmed
        .parse()
        .map_err(|_| "Invalid CDP port. Enter a number between 1 and 65535 (default 9222).".to_string())?;
    if port == 0 {
        return Err("Invalid CDP port. Enter a number between 1 and 65535 (default 9222).".into());
    }
    Ok(port)
}

/// Lists all discoverable loopback CDP targets (desktop tabs, Android Chrome tabs,
/// Android WebView apps forwarded via `adb forward`, or iOS proxy targets).
pub async fn list_targets(port: u16) -> Result<Vec<CdpTarget>, String> {
    if port == 0 {
        return Err("Invalid debugging port. Use a port between 1 and 65535 (default 9222).".into());
    }

    let list_url = format!("http://127.0.0.1:{}/json/list", port);
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(3))
        .build()
        .map_err(|e| format!("Failed to initialize local HTTP client: {}", e))?;

    let resp = client.get(&list_url).send().await.map_err(|_| {
        format!(
            "No debug target found on 127.0.0.1:{}. For mobile: run adb forward tcp:{} localabstract:webview_devtools_remote_<PID> (or launch Edge/Chrome with --remote-debugging-port={}).",
            port, port, port
        )
    })?;

    if !resp.status().is_success() {
        return Err(format!("Local CDP endpoint returned HTTP {}.", resp.status()));
    }

    let raw_targets: Vec<Value> = resp
        .json()
        .await
        .map_err(|e| format!("Invalid CDP /json/list response: {}", e))?;

    let mut targets = Vec::new();
    for t in &raw_targets {
        let Some(ws_url) = t.get("webSocketDebuggerUrl").and_then(Value::as_str) else {
            continue;
        };
        if !is_loopback_ws_url(ws_url) {
            continue;
        }
        let target_type = t
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or("page")
            .to_string();
        let title = t
            .get("title")
            .and_then(Value::as_str)
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("Untitled Target")
            .to_string();
        let url_str = t
            .get("url")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        targets.push(CdpTarget {
            title,
            url: url_str,
            target_type,
            ws_url: ws_url.to_string(),
        });
    }

    if targets.is_empty() {
        return Err("CDP endpoint responded, but no attachable page/WebView targets were open.".into());
    }

    Ok(targets)
}

/// Checks USB-connected Android devices using free Android Platform-Tools (`adb devices -l`).
/// Runs directly with no shell invocation to stay completely safe from command injection.
pub fn check_adb_devices() -> Result<Vec<KeyValueEntry>, String> {
    let output = Command::new("adb")
        .args(["devices", "-l"])
        .output()
        .map_err(|_| {
            "ADB not found in PATH. Install free Android Platform-Tools to scan USB-connected Android phones.".to_string()
        })?;

    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if err.is_empty() {
            "adb devices returned a non-zero exit status.".into()
        } else {
            format!("ADB error: {}", err)
        });
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut rows = Vec::new();
    for line in stdout.lines().skip(1) {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let mut parts = trimmed.split_whitespace();
        let serial = parts.next().unwrap_or("unknown");
        let state = parts.next().unwrap_or("unknown");
        let rest = parts.collect::<Vec<_>>().join(" ");
        rows.push(KeyValueEntry {
            key: serial.to_string(),
            value: if rest.is_empty() {
                state.to_string()
            } else {
                format!("{} · {}", state, rest)
            },
            note: if state == "device" {
                "Ready".into()
            } else {
                state.to_string()
            },
        });
    }

    if rows.is_empty() {
        rows.push(KeyValueEntry {
            key: "USB Devices".into(),
            value: "No Android devices detected. Enable USB Debugging and reconnect via USB.".into(),
            note: "ADB".into(),
        });
    }

    Ok(rows)
}

/// Attaches directly to the first discoverable page/WebView target on the given loopback port.
pub async fn attach_and_capture(port: u16) -> Result<CdpSnapshot, String> {
    let targets = list_targets(port).await?;
    let selected = targets
        .iter()
        .find(|t| t.target_type == "page")
        .unwrap_or(&targets[0]);
    attach_target_by_ws(&selected.ws_url, &selected.title, &selected.url).await
}

/// Attaches directly to a user-selected mobile WebView, Chrome Android, or desktop tab.
pub async fn attach_target_by_ws(
    ws_url: &str,
    title: &str,
    url_str: &str,
) -> Result<CdpSnapshot, String> {
    if !is_loopback_ws_url(ws_url) {
        return Err("Refusing to connect to non-loopback WebSocket debugger URL.".into());
    }

    let origin = Url::parse(url_str)
        .ok()
        .map(|u| u.origin().ascii_serialization())
        .unwrap_or_default();

    capture_over_ws(ws_url, title, url_str, &origin).await
}

async fn capture_over_ws(
    ws_url: &str,
    title: &str,
    url_str: &str,
    origin: &str,
) -> Result<CdpSnapshot, String> {
    let mut snapshot = CdpSnapshot {
        active_ws_url: ws_url.to_string(),
        target_title: title.to_string(),
        target_url: url_str.to_string(),
        target_origin: origin.to_string(),
        ..Default::default()
    };

    let (ws_stream, _) = connect_async(ws_url)
        .await
        .map_err(|e| format!("Failed to open CDP WebSocket: {}", e))?;

    let (mut write, mut read) = ws_stream.split();

    let storage_expr = r#"(async () => {
        const readKeys = (getter) => {
            try {
                const st = getter();
                if (!st) return [];
                const out = [];
                for (let i = 0; i < Math.min(st.length, 80); i++) {
                    const k = st.key(i);
                    if (!k) continue;
                    const v = st.getItem(k) || '';
                    out.push({ key: k, bytes: k.length + v.length });
                }
                return out;
            } catch {
                return [];
            }
        };
        let idb = [];
        try {
            if (indexedDB && typeof indexedDB.databases === 'function') {
                const dbs = await indexedDB.databases();
                idb = (dbs || []).map(d => d.name || '(unnamed)');
            }
        } catch {}
        let cacheNames = [];
        try {
            if (window.caches && typeof caches.keys === 'function') {
                cacheNames = await caches.keys();
            }
        } catch {}
        let swList = [];
        try {
            if (navigator.serviceWorker && typeof navigator.serviceWorker.getRegistrations === 'function') {
                const regs = await navigator.serviceWorker.getRegistrations();
                swList = (regs || []).map(r => r.scope + (r.active ? ' (active)' : r.waiting ? ' (waiting)' : ' (installing)'));
            }
        } catch {}
        let cookieCount = 0;
        try {
            cookieCount = document.cookie ? document.cookie.split(';').filter(Boolean).length : 0;
        } catch {}
        return JSON.stringify({
            local: readKeys(() => window.localStorage),
            session: readKeys(() => window.sessionStorage),
            cookieCount,
            idb,
            caches: cacheNames,
            serviceWorkers: swList
        });
    })()"#;

    let mut commands = vec![
        json!({ "id": 1, "method": "Runtime.enable" }),
        json!({ "id": 2, "method": "Log.enable" }),
        json!({ "id": 3, "method": "Network.enable" }),
        json!({ "id": 4, "method": "DOM.getDocument", "params": { "depth": 10, "pierce": false } }),
        json!({ "id": 5, "method": "Network.getCookies" }),
        json!({
            "id": 6,
            "method": "Runtime.evaluate",
            "params": {
                "expression": storage_expr,
                "awaitPromise": true,
                "returnByValue": true
            }
        }),
    ];

    if !url_str.is_empty() && (url_str.starts_with("http://") || url_str.starts_with("https://")) {
        commands.push(json!({
            "id": 8,
            "method": "Network.getCookies",
            "params": { "urls": [url_str] }
        }));
    }

    if !origin.is_empty() && origin != "null" {
        commands.push(json!({
            "id": 7,
            "method": "Storage.getUsageAndQuota",
            "params": { "origin": origin }
        }));
    }

    for cmd in &commands {
        if let Err(e) = write.send(Message::Text(cmd.to_string())).await {
            return Err(format!("CDP command send failed: {}", e));
        }
    }

    let mut request_methods: HashMap<String, String> = HashMap::new();

    let _ = tokio::time::timeout(Duration::from_millis(2800), async {
        while let Some(msg_res) = read.next().await {
            let Ok(Message::Text(text)) = msg_res else {
                continue;
            };
            let Ok(payload) = serde_json::from_str::<Value>(&text) else {
                continue;
            };

            if let Some(method) = payload.get("method").and_then(Value::as_str) {
                match method {
                    "Runtime.consoleAPICalled" => {
                        let level = payload
                            .pointer("/params/type")
                            .and_then(Value::as_str)
                            .unwrap_or("info");
                        let severity = match level {
                            "error" | "assert" => "error",
                            "warning" => "warn",
                            _ => "info",
                        };
                        let args = payload
                            .pointer("/params/args")
                            .and_then(Value::as_array)
                            .map(|arr| {
                                arr.iter()
                                    .map(|a| {
                                        a.get("value")
                                            .map(|v| {
                                                v.as_str()
                                                    .map(str::to_string)
                                                    .unwrap_or_else(|| v.to_string())
                                            })
                                            .or_else(|| {
                                                a.get("description")
                                                    .and_then(Value::as_str)
                                                    .map(str::to_string)
                                            })
                                            .unwrap_or_else(|| "[object]".to_string())
                                    })
                                    .collect::<Vec<_>>()
                                    .join(" ")
                            })
                            .unwrap_or_default();
                        let location = payload
                            .pointer("/params/stackTrace/callFrames/0")
                            .map(|frame| {
                                let url = frame.get("url").and_then(Value::as_str).unwrap_or("");
                                let line = frame.get("lineNumber").and_then(Value::as_u64).unwrap_or(0) + 1;
                                if url.is_empty() {
                                    format!("line {}", line)
                                } else {
                                    format!("{}:{}", url, line)
                                }
                            })
                            .unwrap_or_else(|| "Live runtime console output".to_string());
                        if !args.is_empty() && snapshot.console_entries.len() < 120 {
                            snapshot.console_entries.push(DiagnosticEntry {
                                severity: severity.into(),
                                code: format!("CDP-{}", level.to_ascii_uppercase()),
                                message: args,
                                detail: location,
                            });
                        }
                    }
                    "Log.entryAdded" => {
                        let level = payload
                            .pointer("/params/entry/level")
                            .and_then(Value::as_str)
                            .unwrap_or("info");
                        let severity = match level {
                            "error" => "error",
                            "warning" => "warn",
                            _ => "info",
                        };
                        let source = payload
                            .pointer("/params/entry/source")
                            .and_then(Value::as_str)
                            .unwrap_or("browser");
                        let msg = payload
                            .pointer("/params/entry/text")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let entry_url = payload
                            .pointer("/params/entry/url")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        if !msg.is_empty() && snapshot.console_entries.len() < 120 {
                            snapshot.console_entries.push(DiagnosticEntry {
                                severity: severity.into(),
                                code: format!("LOG-{}", source.to_ascii_uppercase()),
                                message: msg.to_string(),
                                detail: entry_url.to_string(),
                            });
                        }
                    }
                    "Runtime.exceptionThrown" => {
                        let text = payload
                            .pointer("/params/exceptionDetails/text")
                            .and_then(Value::as_str)
                            .unwrap_or("Uncaught exception");
                        let url = payload
                            .pointer("/params/exceptionDetails/url")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let line = payload
                            .pointer("/params/exceptionDetails/lineNumber")
                            .and_then(Value::as_u64)
                            .unwrap_or(0)
                            + 1;
                        if snapshot.console_entries.len() < 120 {
                            snapshot.console_entries.push(DiagnosticEntry {
                                severity: "error".into(),
                                code: "CDP-EXCEPTION".into(),
                                message: text.to_string(),
                                detail: if url.is_empty() {
                                    format!("Line {}", line)
                                } else {
                                    format!("{}:{}", url, line)
                                },
                            });
                        }
                    }
                    "Network.requestWillBeSent" => {
                        if let (Some(req_id), Some(http_method)) = (
                            payload.pointer("/params/requestId").and_then(Value::as_str),
                            payload.pointer("/params/request/method").and_then(Value::as_str),
                        ) {
                            request_methods.insert(req_id.to_string(), http_method.to_string());
                        }
                    }
                    "Network.responseReceived" => {
                        let req_id = payload
                            .pointer("/params/requestId")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let http_method = request_methods
                            .get(req_id)
                            .map(String::as_str)
                            .unwrap_or("GET");
                        let url = payload
                            .pointer("/params/response/url")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let status = payload
                            .pointer("/params/response/status")
                            .and_then(Value::as_u64)
                            .unwrap_or(0);
                        let mime = payload
                            .pointer("/params/response/mimeType")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let size = payload
                            .pointer("/params/response/encodedDataLength")
                            .and_then(Value::as_f64)
                            .unwrap_or(0.0);
                        if !url.is_empty() && snapshot.network_entries.len() < 100 {
                            snapshot.network_entries.push(KeyValueEntry {
                                key: format!("{} {}", http_method, status),
                                value: url.to_string(),
                                note: format!("{} · {}", mime, format_bytes(size)),
                            });
                        }
                    }
                    "Network.loadingFailed" => {
                        let req_id = payload
                            .pointer("/params/requestId")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        let http_method = request_methods
                            .get(req_id)
                            .map(String::as_str)
                            .unwrap_or("REQ");
                        let error_text = payload
                            .pointer("/params/errorText")
                            .and_then(Value::as_str)
                            .unwrap_or("Failed");
                        let blocked = payload
                            .pointer("/params/blockedReason")
                            .and_then(Value::as_str)
                            .unwrap_or("");
                        if snapshot.network_entries.len() < 100 {
                            snapshot.network_entries.push(KeyValueEntry {
                                key: format!("{} FAILED", http_method),
                                value: error_text.to_string(),
                                note: if blocked.is_empty() {
                                    "Network Error".into()
                                } else {
                                    format!("Blocked: {}", blocked)
                                },
                            });
                        }
                    }
                    _ => {}
                }
                continue;
            }

            if let Some(id) = payload.get("id").and_then(Value::as_u64) {
                match id {
                    4 => {
                        if let Some(root) = payload.pointer("/result/root") {
                            collect_dom_preview(root, 0, &mut snapshot.elements_entries);
                        }
                    }
                    5 | 8 => {
                        if id == 8 && !snapshot.cookie_entries.is_empty() {
                            continue;
                        }
                        if let Some(cookies) =
                            payload.pointer("/result/cookies").and_then(Value::as_array)
                        {
                            for c in cookies.iter().take(100) {
                                let name = c.get("name").and_then(Value::as_str).unwrap_or("(unnamed)");
                                let raw_val = c.get("value").and_then(Value::as_str).unwrap_or("");
                                let domain = c.get("domain").and_then(Value::as_str).unwrap_or("");
                                let path = c.get("path").and_then(Value::as_str).unwrap_or("/");
                                let size = c.get("size").and_then(Value::as_u64).unwrap_or(0);
                                let secure = c.get("secure").and_then(Value::as_bool).unwrap_or(false);
                                let http_only = c.get("httpOnly").and_then(Value::as_bool).unwrap_or(false);
                                let session = c.get("session").and_then(Value::as_bool).unwrap_or(true);
                                let same_site = c.get("sameSite").and_then(Value::as_str).unwrap_or("None");
                                let flags = format!(
                                    "{}{} · {}B · {}{} · SameSite={} · {}",
                                    domain,
                                    path,
                                    size,
                                    if secure { "Secure " } else { "NoSecure " },
                                    if http_only { "HttpOnly" } else { "JsReadable" },
                                    same_site,
                                    if session { "Session" } else { "Persistent" }
                                );
                                snapshot.cookie_entries.push(KeyValueEntry {
                                    key: name.to_string(),
                                    value: redact_value(raw_val),
                                    note: flags,
                                });
                            }
                        }
                    }
                    6 => {
                        if let Some(raw_json) = payload
                            .pointer("/result/result/value")
                            .and_then(Value::as_str)
                        {
                            if let Ok(parsed) = serde_json::from_str::<Value>(raw_json) {
                                if let Some(local_keys) =
                                    parsed.get("local").and_then(Value::as_array)
                                {
                                    snapshot.storage_entries.push(KeyValueEntry {
                                        key: "localStorage".into(),
                                        value: format!("{} key(s)", local_keys.len()),
                                        note: "Live CDP".into(),
                                    });
                                    for item in local_keys.iter().take(60) {
                                        let name = item.get("key").and_then(Value::as_str).unwrap_or("");
                                        let bytes = item.get("bytes").and_then(Value::as_u64).unwrap_or(0);
                                        if !name.is_empty() {
                                            snapshot.storage_entries.push(KeyValueEntry {
                                                key: name.to_string(),
                                                value: "[value omitted for privacy]".into(),
                                                note: format!("localStorage · {} B", bytes),
                                            });
                                        }
                                    }
                                }
                                if let Some(session_keys) =
                                    parsed.get("session").and_then(Value::as_array)
                                {
                                    snapshot.storage_entries.push(KeyValueEntry {
                                        key: "sessionStorage".into(),
                                        value: format!("{} key(s)", session_keys.len()),
                                        note: "Live CDP".into(),
                                    });
                                    for item in session_keys.iter().take(60) {
                                        let name = item.get("key").and_then(Value::as_str).unwrap_or("");
                                        let bytes = item.get("bytes").and_then(Value::as_u64).unwrap_or(0);
                                        if !name.is_empty() {
                                            snapshot.storage_entries.push(KeyValueEntry {
                                                key: name.to_string(),
                                                value: "[value omitted for privacy]".into(),
                                                note: format!("sessionStorage · {} B", bytes),
                                            });
                                        }
                                    }
                                }
                                if let Some(idb_names) =
                                    parsed.get("idb").and_then(Value::as_array)
                                {
                                    let joined = idb_names
                                        .iter()
                                        .filter_map(Value::as_str)
                                        .collect::<Vec<_>>()
                                        .join(", ");
                                    snapshot.storage_entries.push(KeyValueEntry {
                                        key: "IndexedDB Databases".into(),
                                        value: if joined.is_empty() { "None".into() } else { joined },
                                        note: format!("{} db(s)", idb_names.len()),
                                    });
                                }
                                if let Some(cache_names) =
                                    parsed.get("caches").and_then(Value::as_array)
                                {
                                    let joined = cache_names
                                        .iter()
                                        .filter_map(Value::as_str)
                                        .collect::<Vec<_>>()
                                        .join(", ");
                                    snapshot.storage_entries.push(KeyValueEntry {
                                        key: "Cache Storage".into(),
                                        value: if joined.is_empty() { "None".into() } else { joined },
                                        note: format!("{} cache(s)", cache_names.len()),
                                    });
                                }
                                if let Some(sws) =
                                    parsed.get("serviceWorkers").and_then(Value::as_array)
                                {
                                    let joined = sws
                                        .iter()
                                        .filter_map(Value::as_str)
                                        .collect::<Vec<_>>()
                                        .join(", ");
                                    snapshot.storage_entries.push(KeyValueEntry {
                                        key: "Service Workers".into(),
                                        value: if joined.is_empty() { "None registered".into() } else { joined },
                                        note: format!("{} worker(s)", sws.len()),
                                    });
                                }
                                let cookie_count = parsed
                                    .get("cookieCount")
                                    .and_then(Value::as_u64)
                                    .unwrap_or(0);
                                snapshot.storage_entries.push(KeyValueEntry {
                                    key: "document.cookie Entries".into(),
                                    value: cookie_count.to_string(),
                                    note: "Live CDP".into(),
                                });
                            }
                        }
                    }
                    7 => {
                        if let (Some(usage), Some(quota)) = (
                            payload.pointer("/result/usage").and_then(Value::as_f64),
                            payload.pointer("/result/quota").and_then(Value::as_f64),
                        ) {
                            snapshot.storage_entries.push(KeyValueEntry {
                                key: "Origin Storage Quota".into(),
                                value: format!("{} used of {}", format_bytes(usage), format_bytes(quota)),
                                note: "Quota API".into(),
                            });
                        }
                    }
                    _ => {}
                }
            }
        }
    })
    .await;

    let _ = write.close().await;

    if snapshot.console_entries.is_empty() {
        snapshot.console_entries.push(DiagnosticEntry {
            severity: "pass".into(),
            code: "CDP-LIVE".into(),
            message: format!("Attached to {} with 0 console events during capture.", snapshot.target_title),
            detail: snapshot.target_url.clone(),
        });
    }

    Ok(snapshot)
}

async fn resolve_target_ws(port: u16, active_ws: Option<&str>) -> Result<(String, String), String> {
    if let Some(ws) = active_ws.filter(|s| !s.trim().is_empty()) {
        if is_loopback_ws_url(ws) {
            return Ok((ws.to_string(), String::new()));
        }
    }
    let targets = list_targets(port).await?;
    let selected = targets
        .iter()
        .find(|t| t.target_type == "page")
        .unwrap_or(&targets[0]);
    Ok((selected.ws_url.clone(), selected.url.clone()))
}

fn describe_cdp_node(node: &Value) -> KeyValueEntry {
    let tag = node
        .get("localName")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .or_else(|| node.get("nodeName").and_then(Value::as_str))
        .unwrap_or("node")
        .to_ascii_lowercase();

    let mut id_attr = String::new();
    let mut cls_attr = String::new();
    let mut attr_pairs = Vec::new();
    if let Some(arr) = node.get("attributes").and_then(Value::as_array) {
        let mut i = 0;
        while i + 1 < arr.len() {
            if let (Some(k), Some(v)) = (arr[i].as_str(), arr[i + 1].as_str()) {
                if k == "id" {
                    id_attr = v.to_string();
                } else if k == "class" {
                    cls_attr = v.to_string();
                }
                if attr_pairs.len() < 6 {
                    attr_pairs.push(format!("{}=\"{}\"", k, v));
                }
            }
            i += 2;
        }
    }

    let selector = if !id_attr.is_empty() {
        format!("{}#{}", tag, id_attr)
    } else if let Some(first_cls) = cls_attr.split_whitespace().next() {
        format!("{}.{}", tag, first_cls)
    } else {
        tag.clone()
    };

    let detail = if attr_pairs.is_empty() {
        format!("<{}> (no attributes)", tag)
    } else {
        format!("<{} {}>", tag, attr_pairs.join(" "))
    };

    KeyValueEntry {
        key: selector,
        value: detail,
        note: "CDP Pick".into(),
    }
}

/// Captures a real rendered PNG screenshot and CSS viewport size from the attached tab over loopback CDP.
pub async fn capture_screenshot_via_cdp(
    port: u16,
    active_ws: Option<&str>,
) -> Result<PreviewScreenshot, String> {
    let (ws_url, target_url) = resolve_target_ws(port, active_ws).await?;
    let (ws_stream, _) = connect_async(ws_url.as_str())
        .await
        .map_err(|e| format!("Failed to open CDP WebSocket: {}", e))?;
    let (mut write, mut read) = ws_stream.split();

    let cmds = [
        json!({ "id": 1, "method": "Page.enable" }),
        json!({
            "id": 2,
            "method": "Runtime.evaluate",
            "params": {
                "expression": "JSON.stringify({ w: window.innerWidth, h: window.innerHeight, url: location.href })",
                "returnByValue": true
            }
        }),
        json!({
            "id": 3,
            "method": "Page.captureScreenshot",
            "params": { "format": "png", "fromSurface": true }
        }),
    ];

    for cmd in &cmds {
        write
            .send(Message::Text(cmd.to_string()))
            .await
            .map_err(|e| format!("Failed sending screenshot command: {}", e))?;
    }

    let mut viewport_width = 1280.0f64;
    let mut viewport_height = 720.0f64;
    let mut resolved_url = target_url;
    let mut b64_png: Option<String> = None;

    let _ = tokio::time::timeout(Duration::from_secs(6), async {
        while let Some(msg_res) = read.next().await {
            let Ok(Message::Text(text)) = msg_res else {
                continue;
            };
            let Ok(payload) = serde_json::from_str::<Value>(&text) else {
                continue;
            };
            match payload.get("id").and_then(Value::as_u64) {
                Some(2) => {
                    if let Some(raw) = payload.pointer("/result/result/value").and_then(Value::as_str) {
                        if let Ok(parsed) = serde_json::from_str::<Value>(raw) {
                            viewport_width = parsed.get("w").and_then(Value::as_f64).unwrap_or(1280.0);
                            viewport_height = parsed.get("h").and_then(Value::as_f64).unwrap_or(720.0);
                            if let Some(u) = parsed.get("url").and_then(Value::as_str) {
                                resolved_url = u.to_string();
                            }
                        }
                    }
                }
                Some(3) => {
                    b64_png = payload
                        .pointer("/result/data")
                        .and_then(Value::as_str)
                        .map(str::to_string);
                    break;
                }
                _ => {}
            }
        }
    })
    .await;

    let _ = write.close().await;

    let encoded = b64_png.ok_or_else(|| "Browser did not return a screenshot. Make sure the tab is visible and attached via CDP.".to_string())?;
    let png_bytes = STANDARD
        .decode(encoded.as_bytes())
        .map_err(|e| format!("Failed decoding CDP screenshot: {}", e))?;
    decode_png_preview(&png_bytes, viewport_width, viewport_height, resolved_url)
}

fn decode_png_preview(
    png_bytes: &[u8],
    viewport_width: f64,
    viewport_height: f64,
    target_url: String,
) -> Result<PreviewScreenshot, String> {
    let decoded = image::load_from_memory_with_format(png_bytes, ImageFormat::Png)
        .map_err(|e| format!("Failed reading PNG preview: {}", e))?
        .into_rgba8();

    let (width, height) = decoded.dimensions();
    Ok(PreviewScreenshot {
        rgba: decoded.into_raw(),
        width,
        height,
        viewport_width: if viewport_width > 0.0 { viewport_width } else { width as f64 },
        viewport_height: if viewport_height > 0.0 { viewport_height } else { height as f64 },
        target_url,
    })
}

fn system_browser_candidates() -> &'static [&'static str] {
    if cfg!(windows) {
        &[
            r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe",
            "msedge.exe",
            "chrome.exe",
            "brave.exe",
        ]
    } else {
        &["google-chrome", "chromium", "microsoft-edge", "brave-browser"]
    }
}

fn is_complete_png(bytes: &[u8]) -> bool {
    // Standard PNG signature (8 bytes) + minimum chunks + IEND chunk trailer (12 bytes)
    const PNG_SIG: &[u8] = b"\x89PNG\r\n\x1a\n";
    const PNG_IEND: &[u8] = b"IEND\xaeB`\x82";
    bytes.len() >= 64 && bytes.starts_with(PNG_SIG) && bytes.ends_with(PNG_IEND)
}

/// Captures a real rendered webpage PNG silently in the background using the user's
/// already-installed system browser (Edge / Chrome / Brave) in headless mode —
/// zero bundled browser engine and zero visible popup windows.
pub async fn capture_headless_screenshot(url: &str) -> Result<PreviewScreenshot, String> {
    let parsed = Url::parse(url.trim())
        .map_err(|_| "Enter a valid http:// or https:// URL first.".to_string())?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("Only http:// and https:// URLs can be previewed.".into());
    }
    let target_url = parsed.to_string();

    tokio::task::spawn_blocking(move || {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let tmp_root = std::env::temp_dir().join(format!("wedebug-preview-{}", stamp));
        let _ = std::fs::create_dir_all(&tmp_root);

        let result = (|| -> Result<PreviewScreenshot, String> {
            let mut last_err = String::new();
            let mut spawned_ok = false;
            let mut attempt_idx: u32 = 0;

            for bin in system_browser_candidates() {
                let is_abs = bin.contains('\\') || bin.contains('/');
                if is_abs && !Path::new(bin).exists() {
                    continue;
                }

                // Try modern headless first, then legacy headless if a browser version rejects/exits early
                for headless_flag in ["--headless=new", "--headless"] {
                    attempt_idx += 1;
                    let attempt_dir = tmp_root.join(format!("a{}", attempt_idx));
                    let profile_dir = attempt_dir.join("profile");
                    let shot_path = attempt_dir.join("preview.png");
                    let _ = std::fs::create_dir_all(&profile_dir);
                    let _ = std::fs::remove_file(&shot_path);

                    let mut cmd = Command::new(bin);
                    cmd.args([
                        headless_flag,
                        "--disable-gpu",
                        "--no-first-run",
                        "--no-default-browser-check",
                        "--disable-extensions",
                        "--hide-scrollbars",
                        "--window-size=1280,800",
                        "--timeout=10000",
                    ]);
                    cmd.arg(format!("--user-data-dir={}", profile_dir.display()));
                    cmd.arg(format!("--screenshot={}", shot_path.display()));
                    cmd.arg(&target_url);
                    // Detach stdio explicitly — required in Windows GUI subsystem apps (#![windows_subsystem = "windows"])
                    cmd.stdin(Stdio::null())
                        .stdout(Stdio::null())
                        .stderr(Stdio::null());

                    #[cfg(target_os = "windows")]
                    {
                        // CREATE_NO_WINDOW prevents any console flash during background capture
                        cmd.creation_flags(0x0800_0000);
                    }

                    match cmd.spawn() {
                        Ok(mut child) => {
                            spawned_ok = true;
                            let deadline = Instant::now() + Duration::from_secs(18);
                            let mut exited = false;
                            let mut found_complete_png = false;
                            let mut wait_err: Option<String> = None;

                            while Instant::now() < deadline {
                                // Return immediately once Chromium finishes flushing a valid PNG
                                // (even if Edge Startup Boost / helper processes keep running)
                                if let Ok(bytes) = std::fs::read(&shot_path) {
                                    if is_complete_png(&bytes) {
                                        found_complete_png = true;
                                        break;
                                    }
                                }
                                match child.try_wait() {
                                    Ok(Some(_)) => {
                                        exited = true;
                                        break;
                                    }
                                    Ok(None) => {
                                        std::thread::sleep(Duration::from_millis(120));
                                    }
                                    Err(err) => {
                                        wait_err = Some(format!("Preview process error ({}): {}", bin, err));
                                        break;
                                    }
                                }
                            }

                            if found_complete_png {
                                std::thread::sleep(Duration::from_millis(80));
                            }
                            if !exited {
                                let _ = child.kill();
                                let _ = child.wait();
                            }

                            if let Ok(bytes) = std::fs::read(&shot_path) {
                                if is_complete_png(&bytes) {
                                    return decode_png_preview(&bytes, 1280.0, 800.0, target_url.clone());
                                }
                            }

                            last_err = wait_err.unwrap_or_else(|| {
                                format!(
                                    "Browser ({}, {}) finished without saving preview PNG.",
                                    bin, headless_flag
                                )
                            });
                        }
                        Err(err) => {
                            last_err = format!("Could not launch {}: {}", bin, err);
                            // If this binary cannot be spawned at all, skip alternate flag and try next browser
                            break;
                        }
                    }
                }
            }

            if !spawned_ok && last_err.is_empty() {
                Err("No system browser (Edge, Chrome, or Brave) found for live preview.".into())
            } else {
                Err(last_err)
            }
        })();

        let _ = std::fs::remove_dir_all(&tmp_root);
        result
    })
    .await
    .map_err(|e| format!("Preview capture task failed: {}", e))?
}

/// Clicks directly on a normalized point `(0..1, 0..1)` of the Web Preview screenshot
/// and resolves the real DOM node under that coordinate using `DOM.getNodeForLocation`.
pub async fn pick_element_at_point_via_cdp(
    port: u16,
    active_ws: Option<&str>,
    norm_x: f32,
    norm_y: f32,
) -> Result<KeyValueEntry, String> {
    let (ws_url, _) = resolve_target_ws(port, active_ws).await?;
    let (ws_stream, _) = connect_async(ws_url.as_str())
        .await
        .map_err(|e| format!("Failed to open CDP WebSocket: {}", e))?;
    let (mut write, mut read) = ws_stream.split();

    let init_cmds = [
        json!({ "id": 1, "method": "DOM.enable" }),
        json!({
            "id": 2,
            "method": "Runtime.evaluate",
            "params": {
                "expression": "JSON.stringify({ w: window.innerWidth, h: window.innerHeight })",
                "returnByValue": true
            }
        }),
    ];
    for cmd in &init_cmds {
        write
            .send(Message::Text(cmd.to_string()))
            .await
            .map_err(|e| format!("CDP pick send failed: {}", e))?;
    }

    let picked = tokio::time::timeout(Duration::from_secs(5), async {
        while let Some(msg_res) = read.next().await {
            let Ok(Message::Text(text)) = msg_res else {
                continue;
            };
            let Ok(payload) = serde_json::from_str::<Value>(&text) else {
                continue;
            };
            match payload.get("id").and_then(Value::as_u64) {
                Some(2) => {
                    let mut vw = 1280.0f64;
                    let mut vh = 720.0f64;
                    if let Some(raw) = payload.pointer("/result/result/value").and_then(Value::as_str) {
                        if let Ok(parsed) = serde_json::from_str::<Value>(raw) {
                            vw = parsed.get("w").and_then(Value::as_f64).unwrap_or(1280.0);
                            vh = parsed.get("h").and_then(Value::as_f64).unwrap_or(720.0);
                        }
                    }
                    let px = (norm_x.clamp(0.0, 1.0) as f64 * vw).round() as i64;
                    let py = (norm_y.clamp(0.0, 1.0) as f64 * vh).round() as i64;
                    let loc_cmd = json!({
                        "id": 3,
                        "method": "DOM.getNodeForLocation",
                        "params": { "x": px, "y": py, "includeUserAgentShadowDOM": false }
                    });
                    let _ = write.send(Message::Text(loc_cmd.to_string())).await;
                }
                Some(3) => {
                    if let Some(backend_id) = payload.pointer("/result/backendNodeId").and_then(Value::as_i64) {
                        let desc_cmd = json!({
                            "id": 4,
                            "method": "DOM.describeNode",
                            "params": { "backendNodeId": backend_id }
                        });
                        let _ = write.send(Message::Text(desc_cmd.to_string())).await;
                    } else {
                        return Err("No DOM node found at that preview coordinate.".to_string());
                    }
                }
                Some(4) => {
                    let node = payload.pointer("/result/node").cloned().unwrap_or(Value::Null);
                    return Ok(describe_cdp_node(&node));
                }
                _ => {}
            }
        }
        Err("CDP WebSocket closed before resolving clicked element.".to_string())
    })
    .await
    .map_err(|_| "Timed out resolving preview click via CDP.".to_string())?;

    let _ = write.close().await;
    picked
}

/// Launches the user's already-installed free system browser (Edge / Chrome / Brave) in clean
/// chromeless `--app=<url>` mode with loopback CDP enabled — 0 MB bundled browser engine.
pub fn launch_app_preview_window(url: &str, port: u16) -> Result<String, String> {
    let parsed = Url::parse(url.trim())
        .map_err(|_| "Enter a valid http:// or https:// URL first.".to_string())?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("Only http:// and https:// URLs can be opened in App Preview mode.".into());
    }

    let app_arg = format!("--app={}", parsed.as_str());
    let port_arg = format!("--remote-debugging-port={}", port);

    for bin in system_browser_candidates() {
        let is_abs = bin.contains('\\') || bin.contains('/');
        if is_abs && !Path::new(bin).exists() {
            continue;
        }
        if Command::new(bin)
            .args([app_arg.as_str(), port_arg.as_str(), "--new-window"])
            .spawn()
            .is_ok()
        {
            return Ok(format!(
                "Opened App Preview window (port {}). Click Attach & Preview to stream live view.",
                port
            ));
        }
    }

    Err("Could not find Edge, Chrome, or Brave installed. Launch your browser with --remote-debugging-port=9222 manually.".into())
}

/// Evaluates a developer-entered JS expression strictly inside their own attached
/// local loopback Edge/Chrome/WebView2 or forwarded mobile WebView tab.
pub async fn evaluate_expression(
    port: u16,
    active_ws: Option<&str>,
    expression: &str,
) -> Result<DiagnosticEntry, String> {
    let expr = expression.trim();
    if expr.is_empty() {
        return Err("Enter a JavaScript expression to evaluate on the attached tab.".into());
    }

    let (ws_url, fallback_url) = resolve_target_ws(port, active_ws).await?;

    let (ws_stream, _) = connect_async(ws_url.as_str())
        .await
        .map_err(|e| format!("Failed to open CDP WebSocket: {}", e))?;

    let (mut write, mut read) = ws_stream.split();

    let cmd = json!({
        "id": 99,
        "method": "Runtime.evaluate",
        "params": {
            "expression": expr,
            "returnByValue": true,
            "awaitPromise": true
        }
    });

    write
        .send(Message::Text(cmd.to_string()))
        .await
        .map_err(|e| format!("CDP evaluate send failed: {}", e))?;

    let result = tokio::time::timeout(Duration::from_secs(3), async {
        while let Some(msg_res) = read.next().await {
            let Ok(Message::Text(text)) = msg_res else {
                continue;
            };
            let Ok(payload) = serde_json::from_str::<Value>(&text) else {
                continue;
            };
            if payload.get("id").and_then(Value::as_u64) == Some(99) {
                if let Some(exc) = payload.pointer("/result/exceptionDetails/text").and_then(Value::as_str) {
                    return Ok(DiagnosticEntry {
                        severity: "error".into(),
                        code: "EVAL-ERR".into(),
                        message: exc.to_string(),
                        detail: format!("> {}", expr),
                    });
                }
                let val_str = payload
                    .pointer("/result/result/value")
                    .map(|v| {
                        if let Some(s) = v.as_str() {
                            s.to_string()
                        } else {
                            serde_json::to_string_pretty(v).unwrap_or_else(|_| v.to_string())
                        }
                    })
                    .or_else(|| {
                        payload
                            .pointer("/result/result/description")
                            .and_then(Value::as_str)
                            .map(str::to_string)
                    })
                    .unwrap_or_else(|| "undefined".to_string());

                return Ok(DiagnosticEntry {
                    severity: "info".into(),
                    code: "EVAL".into(),
                    message: val_str,
                    detail: format!("> {} · {}", expr, fallback_url),
                });
            }
        }
        Err("CDP WebSocket closed before returning evaluation result.".to_string())
    })
    .await
    .map_err(|_| "CDP expression evaluation timed out (3s).".to_string())??;

    let _ = write.close().await;
    Ok(result)
}

/// Activates native Chrome/Edge/WebView2 click-to-select overlay (`Overlay.setInspectMode`)
/// on the attached loopback tab and returns the clicked node's tag, attributes, and selector.
pub async fn pick_element_via_cdp(port: u16, active_ws: Option<&str>) -> Result<KeyValueEntry, String> {
    let (ws_url, _) = resolve_target_ws(port, active_ws).await?;

    let (ws_stream, _) = connect_async(ws_url.as_str())
        .await
        .map_err(|e| format!("Failed to open CDP WebSocket: {}", e))?;
    let (mut write, mut read) = ws_stream.split();

    let init_cmds = [
        json!({ "id": 1, "method": "DOM.enable" }),
        json!({ "id": 2, "method": "Overlay.enable" }),
        json!({
            "id": 3,
            "method": "Overlay.setInspectMode",
            "params": {
                "mode": "searchForNode",
                "highlightConfig": {
                    "showInfo": true,
                    "showStyles": false,
                    "contentColor": { "r": 56, "g": 189, "b": 248, "a": 0.25 },
                    "borderColor": { "r": 56, "g": 189, "b": 248, "a": 0.9 }
                }
            }
        }),
    ];

    for cmd in &init_cmds {
        write
            .send(Message::Text(cmd.to_string()))
            .await
            .map_err(|e| format!("Failed to enable CDP element picker: {}", e))?;
    }

    let picked = tokio::time::timeout(Duration::from_secs(20), async {
        let mut requested_backend_id: Option<i64> = None;

        while let Some(msg_res) = read.next().await {
            let Ok(Message::Text(text)) = msg_res else {
                continue;
            };
            let Ok(payload) = serde_json::from_str::<Value>(&text) else {
                continue;
            };

            if payload.get("method").and_then(Value::as_str) == Some("Overlay.inspectNodeRequested") {
                if let Some(backend_id) = payload.pointer("/params/backendNodeId").and_then(Value::as_i64) {
                    requested_backend_id = Some(backend_id);
                    let describe_cmd = json!({
                        "id": 4,
                        "method": "DOM.describeNode",
                        "params": { "backendNodeId": backend_id }
                    });
                    let _ = write.send(Message::Text(describe_cmd.to_string())).await;
                }
            } else if payload.get("id").and_then(Value::as_u64) == Some(4) && requested_backend_id.is_some() {
                let node = payload.pointer("/result/node").cloned().unwrap_or(Value::Null);
                return Ok(describe_cdp_node(&node));
            }
        }
        Err("CDP WebSocket closed before an element was clicked.".to_string())
    })
    .await
    .map_err(|_| "Timed out waiting for element click in the attached browser (20s).".to_string())?;

    let reset_cmd = json!({
        "id": 5,
        "method": "Overlay.setInspectMode",
        "params": { "mode": "none", "highlightConfig": {} }
    });
    let _ = write.send(Message::Text(reset_cmd.to_string())).await;
    let _ = write.close().await;

    picked
}

fn collect_dom_preview(node: &Value, depth: usize, out: &mut Vec<KeyValueEntry>) {
    if out.len() >= 300 || depth > 10 {
        return;
    }
    let name = node
        .get("localName")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .or_else(|| node.get("nodeName").and_then(Value::as_str))
        .unwrap_or("#node");

    // Skip empty text/comment noise so the Elements tree stays crisp and accurate
    if name == "#text" || name == "#comment" || name == "#document" {
        if name == "#document" {
            if let Some(children) = node.get("children").and_then(Value::as_array) {
                for child in children.iter().take(24) {
                    collect_dom_preview(child, depth, out);
                }
            }
        }
        return;
    }

    let indent = "  ".repeat(depth);
    let attrs = node
        .get("attributes")
        .and_then(Value::as_array)
        .map(|arr| {
            let mut pairs = Vec::new();
            let mut i = 0;
            while i + 1 < arr.len() && pairs.len() < 5 {
                if let (Some(k), Some(v)) = (arr[i].as_str(), arr[i + 1].as_str()) {
                    let short_v: String = v.chars().take(48).collect();
                    pairs.push(format!("{}=\"{}\"", k, short_v));
                }
                i += 2;
            }
            pairs.join(" ")
        })
        .unwrap_or_default();

    let mut text_hint = String::new();
    if let Some(children) = node.get("children").and_then(Value::as_array) {
        for c in children {
            if c.get("nodeName").and_then(Value::as_str) == Some("#text") {
                if let Some(val) = c.get("nodeValue").and_then(Value::as_str) {
                    let t = val.trim();
                    if !t.is_empty() {
                        text_hint = t.chars().take(60).collect();
                        break;
                    }
                }
            }
        }
    }

    let note = if text_hint.is_empty() {
        format!("DOM Node · d{}", depth)
    } else {
        format!("DOM Node · {}", text_hint)
    };

    out.push(KeyValueEntry {
        key: format!("{}<{}>", indent, name.to_ascii_lowercase()),
        value: if attrs.is_empty() { "—".into() } else { attrs },
        note,
    });

    if let Some(children) = node.get("children").and_then(Value::as_array) {
        for child in children.iter().take(40) {
            collect_dom_preview(child, depth + 1, out);
        }
    }
}
