use std::collections::HashMap;
use std::time::Duration;

use futures_util::StreamExt;
use serde::Serialize;

const MAX_PROXY_RESPONSE_BYTES: usize = 1_000_000;

#[derive(Serialize)]
struct ProxyResponse {
    status: u16,
    headers: HashMap<String, String>,
    body: String,
}

fn validate_proxy_url(raw: &str) -> Result<reqwest::Url, String> {
    let url = reqwest::Url::parse(raw).map_err(|_| "Invalid provider URL.".to_string())?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err("Provider URL must use http:// or https://.".to_string());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("Provider URL must not embed credentials.".to_string());
    }
    let host = url.host_str().unwrap_or("").to_lowercase();
    if host.is_empty() {
        return Err("Provider URL must include a hostname.".to_string());
    }
    if host == "169.254.169.254"
        || host == "metadata.google.internal"
        || host.ends_with(".metadata.google.internal")
        || host == "metadata"
        || host == "instance-data"
    {
        return Err("Provider URL points to a cloud metadata endpoint; blocked.".to_string());
    }
    Ok(url)
}

/// Fetches a provider endpoint from the Rust side so the WebView is not
/// subject to browser CORS limits (many LLM APIs send no
/// Access-Control-Allow-Origin header). Redirects are refused and the
/// response body is capped, mirroring the frontend safety policy.
/// Loopback endpoints (Ollama/LM Studio/a local mock) stay allowed because
/// testing them is a core local-first use case.
#[tauri::command]
async fn proxy_fetch(
    url: String,
    method: String,
    headers: HashMap<String, String>,
    body: Option<String>,
    timeout_ms: Option<u64>,
) -> Result<ProxyResponse, String> {
    let parsed = validate_proxy_url(&url)?;
    let timeout = Duration::from_millis(timeout_ms.unwrap_or(120_000).max(1));
    let client = reqwest::Client::builder()
        .timeout(timeout)
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|e| e.to_string())?;
    let parsed_method = reqwest::Method::from_bytes(method.as_bytes())
        .map_err(|_| format!("Unsupported HTTP method: {method}"))?;
    let mut request = client.request(parsed_method, parsed);
    for (name, value) in headers {
        if let (Ok(header_name), Ok(header_value)) = (
            name.parse::<reqwest::header::HeaderName>(),
            value.parse::<reqwest::header::HeaderValue>(),
        ) {
            request = request.header(header_name, header_value);
        }
    }
    if let Some(body_text) = body {
        if !body_text.is_empty() {
            request = request.body(body_text);
        }
    }
    let response = request
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                "Provider request timed out.".to_string()
            } else {
                e.to_string()
            }
        })?;
    let status = response.status().as_u16();
    let mut response_headers: HashMap<String, String> = HashMap::new();
    for (name, value) in response.headers().iter() {
        if name.as_str().eq_ignore_ascii_case("set-cookie") {
            continue;
        }
        response_headers.insert(name.as_str().to_lowercase(), value.to_str().unwrap_or("").to_string());
    }
    let mut bytes: Vec<u8> = Vec::new();
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|e| e.to_string())?;
        if bytes.len() + chunk.len() > MAX_PROXY_RESPONSE_BYTES {
            return Ok(ProxyResponse {
                status: 413,
                headers: HashMap::new(),
                body: format!("Provider response exceeded {MAX_PROXY_RESPONSE_BYTES} bytes."),
            });
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(ProxyResponse {
        status,
        headers: response_headers,
        body: String::from_utf8_lossy(&bytes).to_string(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![proxy_fetch])
        .run(tauri::generate_context!())
        .expect("error while running ModelMirage");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    #[test]
    fn blocks_metadata_and_credential_urls() {
        assert!(validate_proxy_url("http://169.254.169.254/latest/meta-data").is_err());
        assert!(validate_proxy_url("https://user:pass@api.example.com/v1").is_err());
        assert!(validate_proxy_url("ftp://api.example.com/v1").is_err());
        assert!(validate_proxy_url("http://127.0.0.1:11434/v1").is_ok());
        assert!(validate_proxy_url("https://api.example.com/v1").is_ok());
    }

    #[test]
    fn proxies_a_local_http_response() {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind test server");
        let port = listener.local_addr().expect("local addr").port();
        let server = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().expect("accept");
            let mut buf = [0u8; 4096];
            let _ = stream.read(&mut buf);
            let body = "{\"ok\":true}";
            let response = format!(
                "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            let _ = stream.write_all(response.as_bytes());
        });

        let result = tauri::async_runtime::block_on(proxy_fetch(
            format!("http://127.0.0.1:{port}/v1/chat/completions"),
            "POST".to_string(),
            HashMap::from([("content-type".to_string(), "application/json".to_string())]),
            Some("{\"ping\":true}".to_string()),
            Some(5_000),
        ));
        server.join().expect("server thread");
        let response = result.expect("proxy should succeed");
        assert_eq!(response.status, 200);
        assert!(response.body.contains("\"ok\":true"));
    }
}
