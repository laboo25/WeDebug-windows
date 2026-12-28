use std::collections::HashMap;
use std::time::Duration;
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tokio_tungstenite::connect_async;
use tokio_tungstenite::tungstenite::Message;
use url::Url;

use crate::core::module::{DiagnosticEntry, KeyValueEntry};

/// Default Chrome DevTools Protocol remote debugging port.
pub const DEFAULT_CDP_PORT: u16 = 9222;

/// Structured live telemetry captured from a user's existing Edge/Chrome/WebView2 tab
/// over the loopback Chrome DevTools Protocol WebSocket (0 MB bundled browser engine).
#[derive(Debug, Clone, Default)]
pub struct CdpSnapshot {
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

async fn resolve_loopback_target(port: u16) -> Result<(String, String, String, String), String> {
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
            "No local browser debugger detected on 127.0.0.1:{}. Launch Edge or Chrome with --remote-debugging-port={}",
            port, port
        )
    })?;

    if !resp.status().is_success() {
        return Err(format!("Local CDP endpoint returned HTTP {}.", resp.status()));
    }

    let targets: Vec<Value> = resp
        .json()
        .await
        .map_err(|e| format!("Invalid CDP /json/list response: {}", e))?;

    let target = targets
        .iter()
        .find(|t| {
            t.get("type").and_then(Value::as_str) == Some("page")
                && t.get("webSocketDebuggerUrl")
                    .and_then(Value::as_str)
                    .map(is_loopback_ws_url)
                    .unwrap_or(false)
        })
        .ok_or_else(|| "No attachable local page tab found at CDP endpoint.".to_string())?;

    let ws_url = target
        .get("webSocketDebuggerUrl")
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing webSocketDebuggerUrl on CDP target.".to_string())?
        .to_string();

    if !is_loopback_ws_url(&ws_url) {
        return Err("Refusing to connect to non-loopback WebSocket debugger URL.".into());
    }

    let title = target
        .get("title")
        .and_then(Value::as_str)
        .unwrap_or("Live CDP Tab")
        .to_string();
    let url_str = target
        .get("url")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let origin = Url::parse(&url_str)
        .ok()
        .map(|u| u.origin().ascii_serialization())
        .unwrap_or_default();

    Ok((ws_url, title, url_str, origin))
}

/// Connects strictly to a local loopback CDP endpoint (e.g., 127.0.0.1:9222),
/// collects a bounded snapshot of DOM tree, console/Log events, network requests & failures,
/// cookies (redacted), and storage APIs/keys/IndexedDB/CacheStorage/ServiceWorkers/Quota.
pub async fn attach_and_capture(port: u16) -> Result<CdpSnapshot, String> {
    let (ws_url, title, url_str, origin) = resolve_loopback_target(port).await?;

    let mut snapshot = CdpSnapshot {
        target_title: title,
        target_url: url_str,
        target_origin: origin.clone(),
        ..Default::default()
    };

    let (ws_stream, _) = connect_async(ws_url.as_str())
        .await
        .map_err(|e| format!("Failed to open CDP WebSocket: {}", e))?;

    let (mut write, mut read) = ws_stream.split();

    let storage_expr = r#"(async () => {
        const readKeys = (st) => {
            if (!st) return [];
            const out = [];
            for (let i = 0; i < Math.min(st.length, 60); i++) {
                const k = st.key(i);
                if (!k) continue;
                const v = st.getItem(k) || '';
                out.push({ key: k, bytes: k.length + v.length });
            }
            return out;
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
        return JSON.stringify({
            local: readKeys(window.localStorage),
            session: readKeys(window.sessionStorage),
            cookieCount: document.cookie ? document.cookie.split(';').filter(Boolean).length : 0,
            idb,
            caches: cacheNames,
            serviceWorkers: swList
        });
    })()"#;

    let mut commands = vec![
        json!({ "id": 1, "method": "Runtime.enable" }),
        json!({ "id": 2, "method": "Log.enable" }),
        json!({ "id": 3, "method": "Network.enable" }),
        json!({ "id": 4, "method": "DOM.getDocument", "params": { "depth": 4 } }),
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
                    5 => {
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
                                    for item in local_keys.iter().take(50) {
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
                                    for item in session_keys.iter().take(50) {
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

/// Evaluates a developer-entered JS expression strictly inside their own attached
/// local loopback Edge/Chrome/WebView2 tab and returns the result as a DiagnosticEntry.
pub async fn evaluate_expression(port: u16, expression: &str) -> Result<DiagnosticEntry, String> {
    let expr = expression.trim();
    if expr.is_empty() {
        return Err("Enter a JavaScript expression to evaluate on the attached tab.".into());
    }

    let (ws_url, _title, target_url, _origin) = resolve_loopback_target(port).await?;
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
                    detail: format!("> {} · {}", expr, target_url),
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

fn collect_dom_preview(node: &Value, depth: usize, out: &mut Vec<KeyValueEntry>) {
    if out.len() >= 180 {
        return;
    }
    let name = node
        .get("localName")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .or_else(|| node.get("nodeName").and_then(Value::as_str))
        .unwrap_or("#node");
    let indent = "  ".repeat(depth);
    let attrs = node
        .get("attributes")
        .and_then(Value::as_array)
        .map(|arr| {
            let mut pairs = Vec::new();
            let mut i = 0;
            while i + 1 < arr.len() && pairs.len() < 4 {
                if let (Some(k), Some(v)) = (arr[i].as_str(), arr[i + 1].as_str()) {
                    pairs.push(format!("{}=\"{}\"", k, v));
                }
                i += 2;
            }
            pairs.join(" ")
        })
        .unwrap_or_default();

    out.push(KeyValueEntry {
        key: format!("{}<{}>", indent, name),
        value: if attrs.is_empty() { "—".into() } else { attrs },
        note: format!("Depth {}", depth),
    });

    if let Some(children) = node.get("children").and_then(Value::as_array) {
        for child in children.iter().take(24) {
            collect_dom_preview(child, depth + 1, out);
        }
    }
}
