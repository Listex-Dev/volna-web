//! Прямой клиент и локальный прокси к SoundCloud API v2 (без загрузки сайта и без рекламы).
use std::path::PathBuf;
use std::sync::{Arc, RwLock};
use std::time::Duration;

pub const SC_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

#[derive(Clone)]
pub struct ScApi {
    agent: ureq::Agent,
    user_agent: Arc<RwLock<String>>,
    client_id: Arc<RwLock<Option<String>>>,
    oauth_token: Arc<RwLock<Option<String>>>,
    datadome: Arc<RwLock<Option<String>>>,
    session_path: PathBuf,
}

impl ScApi {
    pub fn new() -> Self {
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(8))
            .timeout_read(Duration::from_secs(15))
            .user_agent(SC_UA)
            .build();

        let session_path = std::env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("."))
            .join("Volna")
            .join("session.json");

        let saved_json = std::fs::read_to_string(&session_path)
            .ok()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok());
        let saved_token = saved_json
            .as_ref()
            .and_then(|v| v["oauth_token"].as_str().map(str::to_owned))
            .filter(|t| !t.is_empty());
        let saved_dd = saved_json
            .as_ref()
            .and_then(|v| v["datadome"].as_str().map(str::to_owned))
            .filter(|t| !t.is_empty());

        let api = Self {
            agent,
            user_agent: Arc::new(RwLock::new(SC_UA.to_owned())),
            client_id: Arc::new(RwLock::new(None)),
            oauth_token: Arc::new(RwLock::new(saved_token)),
            datadome: Arc::new(RwLock::new(saved_dd)),
            session_path,
        };

        // Прогреваем client_id в фоне сразу при старте приложения.
        let bg = api.clone();
        std::thread::spawn(move || {
            let _ = bg.ensure_client_id(false);
        });
        api
    }

    pub fn set_user_agent(&self, ua: String) {
        if !ua.trim().is_empty() {
            *self.user_agent.write().unwrap() = ua;
        }
    }

    pub fn is_logged_in(&self) -> bool {
        self.oauth_token.read().unwrap().is_some()
    }

    pub fn set_token(&self, token: String, refresh: Option<String>) {
        *self.oauth_token.write().unwrap() = Some(token);
        self.save_session(refresh);
    }

    pub fn set_datadome(&self, raw: String) {
        let val = extract_datadome_val(&raw);
        if val.is_empty() {
            return;
        }
        *self.datadome.write().unwrap() = Some(val);
        self.save_session(None);
    }

    fn save_session(&self, refresh: Option<String>) {
        if let Some(parent) = self.session_path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let body = serde_json::json!({
            "oauth_token": self.oauth_token.read().unwrap().as_deref().unwrap_or(""),
            "refresh_token": refresh,
            "datadome": self.datadome.read().unwrap().as_deref().unwrap_or(""),
        });
        let _ = std::fs::write(&self.session_path, body.to_string());
    }

    pub fn clear_token(&self) {
        *self.oauth_token.write().unwrap() = None;
        let _ = std::fs::remove_file(&self.session_path);
    }

    pub fn token(&self) -> Option<String> {
        self.oauth_token.read().unwrap().clone()
    }

    fn datadome(&self) -> Option<String> {
        self.datadome.read().unwrap().clone()
    }

    /// Автоматически извлекает актуальный публичный `client_id` из JS-бандлов soundcloud.com.
    pub fn ensure_client_id(&self, force: bool) -> Result<String, String> {
        if !force {
            if let Some(id) = self.client_id.read().unwrap().clone() {
                return Ok(id);
            }
        }
        let html = self
            .agent
            .get("https://soundcloud.com")
            .call()
            .map_err(|e| format!("soundcloud.com: {e}"))?
            .into_string()
            .map_err(|e| format!("html: {e}"))?;

        let mut scripts = Vec::new();
        let mut rest = html.as_str();
        while let Some(pos) = rest.find("https://a-v2.sndcdn.com/assets/") {
            let tail = &rest[pos..];
            if let Some(end) = tail.find('"') {
                let url = &tail[..end];
                if url.ends_with(".js") {
                    scripts.push(url.to_owned());
                }
                rest = &tail[end..];
            } else {
                break;
            }
        }

        // Ищем с конца — основной бандл с client_id обычно в последних скриптах.
        for url in scripts.into_iter().rev().take(8) {
            let Ok(resp) = self.agent.get(&url).call() else { continue };
            let Ok(js) = resp.into_string() else { continue };
            if let Some(id) = find_client_id(&js) {
                *self.client_id.write().unwrap() = Some(id.clone());
                return Ok(id);
            }
        }
        Err("Не удалось получить client_id SoundCloud".into())
    }

    /// Проксирует запрос к `https://api-v2.soundcloud.com/...` с client_id и OAuth-токеном.
    pub fn proxy_api(&self, method: &str, path_and_query: &str, body: &[u8]) -> (u16, String, Vec<u8>) {
        match self.proxy_api_once(method, path_and_query, body, false) {
            Ok((401, _, _)) => {
                // Возможно устарел client_id — обновляем один раз и повторяем.
                match self.proxy_api_once(method, path_and_query, body, true) {
                    Ok(r) => r,
                    Err(e) => json_err(502, &e),
                }
            }
            Ok(r) => r,
            Err(e) => json_err(502, &e),
        }
    }

    fn proxy_api_once(
        &self,
        method: &str,
        path_and_query: &str,
        body: &[u8],
        force_cid: bool,
    ) -> Result<(u16, String, Vec<u8>), String> {
        let cid = self.ensure_client_id(force_cid)?;
        let sep = if path_and_query.contains('?') { '&' } else { '?' };
        let url = if path_and_query.starts_with("https://api-v2.soundcloud.com/") {
            if path_and_query.contains("client_id=") {
                path_and_query.to_owned()
            } else {
                format!("{path_and_query}{sep}client_id={cid}")
            }
        } else {
            let clean = path_and_query.trim_start_matches('/');
            format!("https://api-v2.soundcloud.com/{clean}{sep}client_id={cid}")
        };
        self.call_sc(method, &url, body)
    }

    /// Резолвит transcoding URL (progressive MP3 или HLS) в прямую ссылку на аудиопоток.
    pub fn resolve_stream(&self, transcoding_url: &str, track_auth: Option<&str>) -> (u16, String, Vec<u8>) {
        if !transcoding_url.starts_with("https://api-v2.soundcloud.com/") {
            return json_err(400, "Invalid stream URL");
        }
        let Ok(cid) = self.ensure_client_id(false) else {
            return json_err(502, "No client_id");
        };
        let sep = if transcoding_url.contains('?') { '&' } else { '?' };
        let mut url = format!("{transcoding_url}{sep}client_id={cid}");
        if let Some(auth) = track_auth.filter(|s| !s.is_empty()) {
            url.push_str("&track_authorization=");
            url.push_str(auth);
        }
        match self.call_sc("GET", &url, &[]) {
            Ok(r) => r,
            Err(e) => json_err(502, &e),
        }
    }

    /// Проксирует аудиопотоки, HLS-сегменты и ключи SoundCloud CDN (без CORS-блокировок, с поддержкой Range).
    pub fn proxy_media(&self, media_url: &str, range: Option<&str>) -> (u16, String, Option<String>, Vec<u8>) {
        let allowed = media_url.starts_with("https://")
            && (media_url.contains(".sndcdn.com/")
                || media_url.contains(".soundcloud.cloud/")
                || media_url.contains(".soundcloud.com/"));
        if !allowed {
            let (s, ct, b) = json_err(400, "Invalid media URL");
            return (s, ct, None, b);
        }
        let mut req = self
            .agent
            .get(media_url)
            .set("Origin", "https://soundcloud.com")
            .set("Referer", "https://soundcloud.com/");
        if media_url.contains(".soundcloud.com/") {
            if let Some(tok) = self.token() {
                req = req.set("Authorization", &format!("OAuth {tok}"));
            }
        }
        if let Some(r) = range {
            req = req.set("Range", r);
        }
        match req.call() {
            Ok(resp) => {
                let status = resp.status();
                let ct = resp.content_type().to_owned();
                let cr = resp.header("Content-Range").map(str::to_owned);
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                (status, ct, cr, buf)
            }
            Err(ureq::Error::Status(code, resp)) => {
                let ct = resp.content_type().to_owned();
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                (code, ct, None, buf)
            }
            Err(e) => {
                let (s, ct, b) = json_err(502, &e.to_string());
                (s, ct, None, b)
            }
        }
    }

    /// Проксирует официальные EME-запросы лицензий Widevine/PlayReady к серверу SoundCloud.
    pub fn proxy_license(&self, license_url: &str, content_type: Option<&str>, body: &[u8]) -> (u16, String, Vec<u8>) {
        if !license_url.starts_with("https://license.media-streaming.soundcloud.cloud/") {
            return json_err(400, "Invalid license URL");
        }
        let mut req = self
            .agent
            .post(license_url)
            .set("Origin", "https://soundcloud.com")
            .set("Referer", "https://soundcloud.com/")
            .set("Content-Type", content_type.unwrap_or("application/octet-stream"));
        if let Some(tok) = self.token() {
            req = req.set("Authorization", &format!("OAuth {tok}"));
        }
        if let Some(dd) = self.datadome() {
            req = req.set("Cookie", &format!("datadome={dd}"));
        }
        match req.send_bytes(body) {
            Ok(resp) => {
                let status = resp.status();
                let ct = resp.content_type().to_owned();
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                (status, ct, buf)
            }
            Err(ureq::Error::Status(code, resp)) => {
                let ct = resp.content_type().to_owned();
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                (code, ct, buf)
            }
            Err(e) => json_err(502, &e.to_string()),
        }
    }

    /// Загружает JSON звуковой волны (waveform) с wave.sndcdn.com.
    pub fn fetch_waveform(&self, wave_url: &str) -> (u16, String, Vec<u8>) {
        if !wave_url.starts_with("https://wave.sndcdn.com/") {
            return json_err(400, "Invalid waveform URL");
        }
        match self.agent.get(wave_url).call() {
            Ok(resp) => {
                let status = resp.status();
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                (status, "application/json".into(), buf)
            }
            Err(e) => json_err(502, &e.to_string()),
        }
    }

    /// Загружает синхронизированные тексты песен с lrclib.net.
    pub fn fetch_lyrics(&self, query: &str) -> (u16, String, Vec<u8>) {
        let url = format!("https://lrclib.net/api/get?{query}");
        match self.agent.get(&url).call() {
            Ok(resp) => {
                let status = resp.status();
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                (status, "application/json".into(), buf)
            }
            Err(ureq::Error::Status(code, resp)) => {
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                (code, "application/json".into(), buf)
            }
            Err(e) => json_err(502, &e.to_string()),
        }
    }

    fn call_sc(&self, method: &str, url: &str, body: &[u8]) -> Result<(u16, String, Vec<u8>), String> {
        let ua = self.user_agent.read().unwrap().clone();
        let mut req = self
            .agent
            .request(method, url)
            .set("User-Agent", &ua)
            .set("Accept", "application/json, text/javascript, */*; q=0.01")
            .set("Origin", "https://soundcloud.com")
            .set("Referer", "https://soundcloud.com/");
        if let Some(tok) = self.token() {
            req = req.set("Authorization", &format!("OAuth {tok}"));
        }
        if let Some(dd) = self.datadome() {
            req = req.set("Cookie", &format!("datadome={dd}"));
        }
        let result = if !body.is_empty() && matches!(method, "POST" | "PUT" | "PATCH") {
            req.set("Content-Type", "application/json").send_bytes(body)
        } else {
            req.call()
        };
        match result {
            Ok(resp) => {
                let status = resp.status();
                let ct = resp.content_type().to_owned();
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                Ok((status, ct, buf))
            }
            Err(ureq::Error::Status(code, resp)) => {
                let ct = resp.content_type().to_owned();
                let mut buf = Vec::new();
                let _ = std::io::Read::read_to_end(&mut resp.into_reader(), &mut buf);
                Ok((code, ct, buf))
            }
            Err(e) => Err(e.to_string()),
        }
    }
}

fn find_client_id(js: &str) -> Option<String> {
    for needle in ["client_id:\"", "client_id=\"", "client_id:'"] {
        let mut rest = js;
        while let Some(pos) = rest.find(needle) {
            let start = pos + needle.len();
            let tail = &rest[start..];
            let quote = needle.as_bytes()[needle.len() - 1] as char;
            if let Some(end) = tail.find(quote) {
                let cand = &tail[..end];
                if cand.len() == 32 && cand.bytes().all(|b| b.is_ascii_alphanumeric()) {
                    return Some(cand.to_owned());
                }
                rest = &tail[end..];
            } else {
                break;
            }
        }
    }
    None
}

fn extract_datadome_val(raw: &str) -> String {
    for part in raw.split(';') {
        let p = part.trim();
        if let Some(v) = p.strip_prefix("datadome=") {
            return v.trim().to_owned();
        }
    }
    raw.trim().to_owned()
}

fn json_err(status: u16, msg: &str) -> (u16, String, Vec<u8>) {
    let body = serde_json::json!({ "error": msg }).to_string().into_bytes();
    (status, "application/json".into(), body)
}

/// В debug-сборке поднимает локальный HTTP-мост на 127.0.0.1:45822 для Vite HMR-прокси
/// и печатает в терминал все запросы и ошибки API.
#[cfg(debug_assertions)]
pub fn start_dev_bridge(sc: ScApi) {
    use std::io::{Read, Write};
    use std::net::{TcpListener, TcpStream};

    let Ok(listener) = TcpListener::bind(("127.0.0.1", 45822)) else {
        eprintln!("[dev] Не удалось занять 127.0.0.1:45822");
        return;
    };
    eprintln!("[dev] API-мост для Vite HMR запущен на http://127.0.0.1:45822");

    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let sc = sc.clone();
            std::thread::spawn(move || handle_dev_req(stream, &sc));
        }
    });

    fn handle_dev_req(mut stream: TcpStream, sc: &ScApi) {
        let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
        let mut buf = Vec::with_capacity(4096);
        let mut chunk = [0u8; 2048];
        let header_end = loop {
            let Ok(n) = stream.read(&mut chunk) else { return };
            if n == 0 { return; }
            buf.extend_from_slice(&chunk[..n]);
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                break pos + 4;
            }
            if buf.len() > 64 * 1024 { return; }
        };
        let head = String::from_utf8_lossy(&buf[..header_end]).into_owned();
        let mut lines = head.lines();
        let Some(first) = lines.next() else { return };
        let mut parts = first.split_whitespace();
        let (Some(method), Some(target)) = (parts.next(), parts.next()) else { return };

        let mut content_len = 0usize;
        let mut range_hdr: Option<String> = None;
        let mut req_ct: Option<String> = None;
        for line in lines {
            if let Some((k, v)) = line.split_once(':') {
                if k.eq_ignore_ascii_case("content-length") {
                    content_len = v.trim().parse().unwrap_or(0).min(1024 * 1024);
                } else if k.eq_ignore_ascii_case("range") {
                    range_hdr = Some(v.trim().to_owned());
                } else if k.eq_ignore_ascii_case("content-type") {
                    req_ct = Some(v.trim().to_owned());
                }
            }
        }
        while buf.len() < header_end + content_len {
            let Ok(n) = stream.read(&mut chunk) else { break };
            if n == 0 { break; }
            buf.extend_from_slice(&chunk[..n]);
        }
        let body = &buf[header_end..buf.len().min(header_end + content_len)];
        let (path, query) = target.split_once('?').unwrap_or((target, ""));

        let mut content_range: Option<String> = None;
        let (status, ct, bytes) = if path == "/sc-session" {
            let json = serde_json::json!({ "loggedIn": sc.is_logged_in() }).to_string();
            (200, "application/json".to_owned(), json.into_bytes())
        } else if let Some(rest) = path.strip_prefix("/sc-api/") {
            let pq = if query.is_empty() { rest.to_owned() } else { format!("{rest}?{query}") };
            sc.proxy_api(method, &pq, body)
        } else if path == "/sc-stream" {
            let params = crate::auth::parse_form(query);
            let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
            let auth_tok = params.iter().find(|(k, _)| k == "auth").map(|(_, v)| v.as_str());
            sc.resolve_stream(url, auth_tok)
        } else if path == "/sc-media" {
            let params = crate::auth::parse_form(query);
            let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
            let (s, ct, cr, b) = sc.proxy_media(url, range_hdr.as_deref());
            content_range = cr;
            (s, ct, b)
        } else if path == "/sc-license" {
            let params = crate::auth::parse_form(query);
            let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
            sc.proxy_license(url, req_ct.as_deref(), body)
        } else if path == "/sc-wave" {
            let params = crate::auth::parse_form(query);
            let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
            sc.fetch_waveform(url)
        } else if path == "/sc-lyrics" {
            sc.fetch_lyrics(query)
        } else {
            json_err(404, "Not found")
        };

        if status >= 400 {
            eprintln!("[API {status}] {method} {target} -> {}", String::from_utf8_lossy(&bytes).chars().take(240).collect::<String>());
        } else if path != "/sc-media" {
            eprintln!("[API {status}] {method} {path}");
        }

        let cr_line = content_range
            .as_deref()
            .map(|r| format!("Content-Range: {r}\r\n"))
            .unwrap_or_default();
        let resp_head = format!(
            "HTTP/1.1 {status} OK\r\nContent-Type: {ct}\r\nAccept-Ranges: bytes\r\n{cr_line}Cache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            bytes.len()
        );
        let _ = stream.write_all(resp_head.as_bytes());
        let _ = stream.write_all(&bytes);
    }
}
