use std::net::{IpAddr, ToSocketAddrs};
use thiserror::Error;
use url::{Host, Url};

#[derive(Debug, Error)]
pub enum UrlValidationError {
    #[error("Invalid URL format: {0}")]
    Parse(String),
    #[error("Only http:// and https:// URLs are allowed")]
    UnsupportedScheme,
    #[error("Target URL must include a valid host name")]
    MissingHost,
    #[error("Local, loopback, and private network addresses are blocked for safety")]
    DisallowedHost,
    #[error("Could not resolve host address")]
    DnsResolutionFailed,
}

/// Parses and validates an untrusted user URL before outbound inspection.
/// Blocks non-HTTP(S) schemes, loopback, link-local, and private network IPs.
pub fn validate_public_url(raw: &str) -> Result<Url, UrlValidationError> {
    let trimmed = raw.trim();
    let candidate = if trimmed.contains("://") {
        trimmed.to_string()
    } else {
        format!("https://{}", trimmed)
    };

    let parsed = Url::parse(&candidate).map_err(|e| UrlValidationError::Parse(e.to_string()))?;
    match parsed.scheme() {
        "http" | "https" => {}
        _ => return Err(UrlValidationError::UnsupportedScheme),
    }

    let host = parsed.host().ok_or(UrlValidationError::MissingHost)?;
    let port = parsed.port_or_known_default().unwrap_or(80);

    match host {
        Host::Ipv4(ip) => {
            if is_disallowed_ip(IpAddr::V4(ip)) {
                return Err(UrlValidationError::DisallowedHost);
            }
        }
        Host::Ipv6(ip) => {
            if is_disallowed_ip(IpAddr::V6(ip)) {
                return Err(UrlValidationError::DisallowedHost);
            }
        }
        Host::Domain(domain) => {
            let lower = domain.to_ascii_lowercase();
            if lower == "localhost"
                || lower.ends_with(".localhost")
                || lower.ends_with(".local")
                || lower == "metadata.google.internal"
            {
                return Err(UrlValidationError::DisallowedHost);
            }

            let addrs = (domain, port)
                .to_socket_addrs()
                .map_err(|_| UrlValidationError::DnsResolutionFailed)?;
            let mut found_any = false;
            for socket_addr in addrs {
                found_any = true;
                if is_disallowed_ip(socket_addr.ip()) {
                    return Err(UrlValidationError::DisallowedHost);
                }
            }
            if !found_any {
                return Err(UrlValidationError::DnsResolutionFailed);
            }
        }
    }

    Ok(parsed)
}

fn is_disallowed_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            let octets = v4.octets();
            v4.is_loopback()
                || v4.is_private()
                || v4.is_link_local()
                || v4.is_unspecified()
                || v4.is_broadcast()
                || v4.is_multicast()
                || (octets[0] == 100 && (64..=127).contains(&octets[1]))
        }
        IpAddr::V6(v6) => {
            v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                || ((v6.segments()[0] & 0xfe00) == 0xfc00)
                || ((v6.segments()[0] & 0xffc0) == 0xfe80)
        }
    }
}
