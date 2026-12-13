//! Вход в SoundCloud через обычный браузер: локальный сервер на 127.0.0.1 + запись кук в WebView.
use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const DEFAULT_PORT: u16 = 45821;

pub struct Session {
    pub oauth_token: String,
    pub refresh_token: Option<String>,
}

struct State {
    port: u16,
    nonce: String,
    started_at: Option<Instant>,
}

#[derive(Clone)]
pub struct Auth {
    state: Arc<Mutex<State>>,
}

fn random_hex() -> String {
    let mut h1 = RandomState::new().build_hasher();
    h1.write_u64(0x564f_4c4e_415f_31);
    let mut h2 = RandomState::new().build_hasher();
    h2.write_u64(0x564f_4c4e_415f_32);
    format!("{:016x}{:016x}", h1.finish(), h2.finish())
}

impl Auth {
    pub fn start(on_session: impl Fn(Session) + Send + 'static) -> Option<Self> {
        let listener = TcpListener::bind(("127.0.0.1", DEFAULT_PORT))
            .or_else(|_| TcpListener::bind(("127.0.0.1", 0)))
            .ok()?;
        let port = listener.local_addr().ok()?.port();
        let state = Arc::new(Mutex::new(State {
            port,
            nonce: random_hex(),
            started_at: None,
        }));
        let shared = Arc::clone(&state);
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                handle_client(stream, &shared, &on_session);
            }
        });
        Some(Self { state })
    }

    /// Открывает страницу входа в обычном системном браузере.
    pub fn open_browser(&self) {
        let url = {
            let mut s = self.state.lock().unwrap();
            s.nonce = random_hex();
            s.started_at = Some(Instant::now());
            format!("http://127.0.0.1:{}/start?s={}", s.port, s.nonce)
        };
        let _ = open::that(url);
    }

    pub fn port(&self) -> u16 {
        self.state.lock().unwrap().port
    }
}

fn handle_client(mut stream: TcpStream, state: &Arc<Mutex<State>>, on_session: &dyn Fn(Session)) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let Some(req) = read_http_request(&mut stream) else { return };

    let (port, nonce, fresh) = {
        let s = state.lock().unwrap();
        let fresh = s.started_at.is_some_and(|t| t.elapsed() < Duration::from_secs(900));
        (s.port, s.nonce.clone(), fresh)
    };

    let (path, query) = req.target.split_once('?').unwrap_or((&req.target, ""));
    let params = parse_form(query);

    match (req.method.as_str(), path) {
        ("GET", "/start") => {
            if params.iter().any(|(k, v)| k == "s" && v == &nonce) {
                let headers = format!(
                    "HTTP/1.1 302 Found\r\nLocation: /\r\nSet-Cookie: volna_s={nonce}; Path=/; Max-Age=900; HttpOnly; SameSite=Lax\r\nCache-Control: no-store\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
                );
                let _ = stream.write_all(headers.as_bytes());
            } else {
                respond_html(&mut stream, "302 Found\r\nLocation: /", "");
            }
        }
        ("GET", "/") => {
            let need_token = params.iter().any(|(k, v)| k == "need_token" && v == "1");
            respond_html(&mut stream, "200 OK", &render_home(port, &nonce, need_token));
        }
        ("GET", "/callback") => {
            let raw = params
                .iter()
                .find(|(k, _)| k == "oauth_token" || k == "token")
                .map(|(_, v)| v.as_str())
                .unwrap_or("");
            let refresh = params
                .iter()
                .find(|(k, _)| k == "oauth_refresh_token")
                .map(|(_, v)| v.as_str());
            let Some(session) = parse_tokens(raw, refresh) else {
                respond_html(&mut stream, "302 Found\r\nLocation: /?need_token=1", "");
                return;
            };
            if fresh && req.cookie("volna_s").as_deref() == Some(nonce.as_str()) {
                finish_login(&mut stream, state, on_session, session);
            } else {
                // Если закладку нажали без предварительного клика в приложении — просим 1 клик подтверждения.
                respond_html(&mut stream, "200 OK", &render_confirm(&nonce, &session));
            }
        }
        ("POST", "/token") => {
            let form = parse_form(&req.body);
            let valid_nonce = form.iter().any(|(k, v)| k == "s" && v == &nonce);
            if !valid_nonce {
                respond_html(&mut stream, "403 Forbidden", "<h3>Сессия устарела — обновите страницу.</h3>");
                return;
            }
            let raw = form
                .iter()
                .find(|(k, _)| k == "oauth_token" || k == "token")
                .map(|(_, v)| v.as_str())
                .unwrap_or("");
            let refresh = form
                .iter()
                .find(|(k, _)| k == "oauth_refresh_token")
                .map(|(_, v)| v.as_str());
            if let Some(session) = parse_tokens(raw, refresh) {
                finish_login(&mut stream, state, on_session, session);
            } else {
                respond_html(&mut stream, "302 Found\r\nLocation: /?need_token=1", "");
            }
        }
        _ => {
            respond_html(&mut stream, "404 Not Found", "");
        }
    }
}

fn finish_login(
    stream: &mut TcpStream,
    state: &Arc<Mutex<State>>,
    on_session: &dyn Fn(Session),
    session: Session,
) {
    {
        let mut s = state.lock().unwrap();
        s.nonce = random_hex();
        s.started_at = None;
    }
    on_session(session);
    respond_html(stream, "200 OK", &render_done());
}

/// Достаёт `oauth_token` (и при наличии `oauth_refresh_token`) из чистого токена или строки Cookie.
pub fn parse_tokens(raw: &str, extra_refresh: Option<&str>) -> Option<Session> {
    let trimmed = raw.trim().trim_matches('"').trim_matches('\'').trim();
    if trimmed.is_empty() {
        return None;
    }
    let mut token = None;
    let mut refresh = extra_refresh.and_then(clean_cookie_val);

    if trimmed.contains(';') || trimmed.starts_with("oauth_token=") {
        for part in trimmed.split(';') {
            let part = part.trim();
            if let Some((k, v)) = part.split_once('=') {
                match k.trim() {
                    "oauth_token" => token = clean_cookie_val(v),
                    "oauth_refresh_token" if refresh.is_none() => refresh = clean_cookie_val(v),
                    _ => {}
                }
            }
        }
    }
    if token.is_none() {
        let stripped = trimmed
            .strip_prefix("OAuth ")
            .or_else(|| trimmed.strip_prefix("oauth "))
            .or_else(|| trimmed.strip_prefix("Bearer "))
            .or_else(|| trimmed.strip_prefix("bearer "))
            .unwrap_or(trimmed);
        token = clean_cookie_val(stripped);
    }
    Some(Session {
        oauth_token: token?,
        refresh_token: refresh,
    })
}

fn clean_cookie_val(s: &str) -> Option<String> {
    let v = s.trim().trim_matches('"').trim_matches('\'').trim();
    if v.len() < 8 || v.chars().any(|c| c.is_control() || c == ';' || c == ' ') {
        return None;
    }
    Some(v.to_owned())
}

struct HttpReq {
    method: String,
    target: String,
    cookies: Vec<(String, String)>,
    body: String,
}

impl HttpReq {
    fn cookie(&self, name: &str) -> Option<String> {
        self.cookies.iter().find(|(k, _)| k == name).map(|(_, v)| v.clone())
    }
}

fn read_http_request(stream: &mut TcpStream) -> Option<HttpReq> {
    let mut buf = Vec::with_capacity(4096);
    let mut chunk = [0u8; 2048];
    let header_end = loop {
        let n = stream.read(&mut chunk).ok()?;
        if n == 0 {
            return None;
        }
        buf.extend_from_slice(&chunk[..n]);
        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
            break pos + 4;
        }
        if buf.len() > 32 * 1024 {
            return None;
        }
    };

    let head = String::from_utf8_lossy(&buf[..header_end]).into_owned();
    let mut lines = head.lines();
    let mut first = lines.next()?.split_whitespace();
    let method = first.next()?.to_owned();
    let target = first.next()?.to_owned();

    let mut content_len = 0usize;
    let mut cookies = Vec::new();
    for line in lines {
        if let Some((k, v)) = line.split_once(':') {
            if k.eq_ignore_ascii_case("content-length") {
                content_len = v.trim().parse().unwrap_or(0).min(64 * 1024);
            } else if k.eq_ignore_ascii_case("cookie") {
                for pair in v.split(';') {
                    if let Some((ck, cv)) = pair.trim().split_once('=') {
                        cookies.push((ck.trim().to_owned(), cv.trim().to_owned()));
                    }
                }
            }
        }
    }

    while buf.len() < header_end + content_len {
        let n = stream.read(&mut chunk).ok()?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);
    }
    let body = String::from_utf8_lossy(&buf[header_end..buf.len().min(header_end + content_len)]).into_owned();
    Some(HttpReq { method, target, cookies, body })
}

pub fn parse_form(input: &str) -> Vec<(String, String)> {
    input
        .split('&')
        .filter(|s| !s.is_empty())
        .map(|pair| {
            let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
            (url_decode(k), url_decode(v))
        })
        .collect()
}

fn url_decode(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            b'%' if i + 2 < bytes.len() => {
                let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).ok();
                if let Some(b) = hex.and_then(|h| u8::from_str_radix(h, 16).ok()) {
                    out.push(b);
                    i += 3;
                } else {
                    out.push(bytes[i]);
                    i += 1;
                }
            }
            b => {
                out.push(b);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn html_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn respond_html(stream: &mut TcpStream, status: &str, body: &str) {
    let resp = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(resp.as_bytes());
}

fn bookmarklet_href(port: u16) -> String {
    format!(
        "javascript:(()=>{{if(!location.hostname.endsWith('soundcloud.com')){{location.href='https://soundcloud.com/signin';return;}}const c=Object.fromEntries(document.cookie.split(';').map(s=>{{const i=s.indexOf('=');return i>0?[s.slice(0,i).trim(),s.slice(i+1).trim()]:['','']}}));if(c.oauth_token)location.href='http://127.0.0.1:{port}/callback?oauth_token='+encodeURIComponent(c.oauth_token)+(c.oauth_refresh_token?'&oauth_refresh_token='+encodeURIComponent(c.oauth_refresh_token):'');else location.href='http://127.0.0.1:{port}/?need_token=1';}})()"
    )
}

const PAGE_STYLE: &str = r#"
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #18171a;
    color: #f4f3f5; font: 15px/1.55 "Segoe UI Variable", "Segoe UI", system-ui, sans-serif; padding: 20px; box-sizing: border-box; }
  .card { width: min(540px, 96vw); background: rgba(36, 35, 39, .92); border: 1px solid rgba(255,255,255,.12);
    border-radius: 26px; padding: 28px 30px; box-shadow: 0 28px 80px rgba(0,0,0,.5); }
  h1 { margin: 0 0 8px; font-size: 22px; }
  p { margin: 8px 0; color: rgba(255,255,255,.76); }
  .steps { margin: 18px 0; padding: 0; list-style: none; display: grid; gap: 12px; }
  .steps li { background: rgba(255,255,255,.05); border-radius: 16px; padding: 14px 16px; }
  .steps b { color: #fff; }
  .btn, button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 0;
    border-radius: 999px; padding: 10px 20px; font: 600 14px inherit; cursor: pointer; text-decoration: none; }
  .primary { background: #fff; color: #18171a; }
  .primary:hover { background: #e8e7ec; }
  .bookmark { background: #ff5500; color: #fff; cursor: grab; box-shadow: 0 6px 20px rgba(255,85,0,.35); margin-top: 8px; }
  .warn { background: rgba(255, 160, 0, .14); border: 1px solid rgba(255, 160, 0, .4); color: #ffd48a;
    padding: 12px 14px; border-radius: 14px; margin: 12px 0; font-size: 14px; }
  details { margin-top: 16px; background: rgba(0,0,0,.22); border-radius: 16px; padding: 12px 16px; }
  summary { cursor: pointer; font-weight: 600; color: rgba(255,255,255,.9); }
  input[type=text], input[type=password] { width: 100%; box-sizing: border-box; margin: 10px 0; padding: 10px 14px;
    border-radius: 12px; border: 1px solid rgba(255,255,255,.16); background: #2b2a2f; color: #fff; font: 14px Consolas, monospace; }
  code { background: rgba(255,255,255,.1); padding: 2px 6px; border-radius: 6px; font-size: 13px; }
"#;

fn render_home(port: u16, nonce: &str, need_token: bool) -> String {
    let bm = html_escape(&bookmarklet_href(port));
    let nonce = html_escape(nonce);
    let warn = if need_token {
        r#"<div class="warn">Не удалось прочитать <code>oauth_token</code> автоматически (вы ещё не вошли на SoundCloud или браузер скрыл куку флагом <code>HttpOnly</code>). Если вы уже вошли — вставьте <code>oauth_token</code> в блоке ниже.</div>"#
    } else {
        ""
    };
    let open_attr = if need_token { " open" } else { "" };
    format!(
        r#"<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Вход в Волну</title>
<style>{PAGE_STYLE}</style></head><body><div class="card">
  <h1>Вход в «Волну» через браузер</h1>
  <p>Войдите в свой аккаунт SoundCloud в этом браузере и верните сессию в приложение одним нажатием.</p>
  {warn}
  <ol class="steps">
    <li><b>1. Один раз добавьте кнопку на панель закладок</b> (<code>Ctrl+Shift+B</code>, если панель скрыта) — просто перетащите её мышкой наверх:<br>
      <a class="btn bookmark" href="{bm}" onclick="event.preventDefault();alert('Перетащите эту оранжевую кнопку мышкой на панель закладок браузера (Ctrl+Shift+B), а затем нажмите её уже на вкладке soundcloud.com после входа.');">Вернуться в Волну</a>
    </li>
    <li><b>2. Войдите в аккаунт на SoundCloud:</b><br>
      <a class="btn primary" style="margin-top:8px" href="https://soundcloud.com/signin" target="_blank" rel="noreferrer">Открыть SoundCloud для входа →</a>
    </li>
    <li><b>3. На вкладке SoundCloud нажмите закладку «Вернуться в Волну»</b> — вы сразу вернётесь в приложение уже в своём аккаунте.</li>
  </ol>
  <details{open_attr}>
    <summary>Резервный вход: вставить oauth_token вручную (если кука HttpOnly)</summary>
    <p style="font-size:13.5px">На вкладке <code>soundcloud.com</code> после входа нажмите <code>F12</code> → <b>Application</b> (в Firefox: <b>Хранилище</b>) → <b>Cookies</b> → <code>https://soundcloud.com</code> → скопируйте значение строки <code>oauth_token</code>:</p>
    <form method="POST" action="/token">
      <input type="hidden" name="s" value="{nonce}">
      <input type="password" name="oauth_token" placeholder="Вставьте значение oauth_token..." autocomplete="off" required>
      <button class="primary" type="submit">Войти в Волну</button>
    </form>
  </details>
</div></body></html>"#
    )
}

fn render_confirm(nonce: &str, session: &Session) -> String {
    let nonce = html_escape(nonce);
    let tok = html_escape(&session.oauth_token);
    let refresh_input = session
        .refresh_token
        .as_deref()
        .map(|r| format!(r#"<input type="hidden" name="oauth_refresh_token" value="{}">"#, html_escape(r)))
        .unwrap_or_default();
    format!(
        r#"<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Подтверждение входа — Волна</title>
<style>{PAGE_STYLE}</style></head><body><div class="card" style="text-align:center">
  <h1>Вернуться в «Волну»?</h1>
  <p>Нажмите кнопку ниже, чтобы передать ваш вход SoundCloud в приложение «Волна».</p>
  <form method="POST" action="/token" style="margin-top:20px">
    <input type="hidden" name="s" value="{nonce}">
    <input type="hidden" name="oauth_token" value="{tok}">
    {refresh_input}
    <button class="primary" type="submit">Войти в приложение «Волна»</button>
  </form>
</div></body></html>"#
    )
}

fn render_done() -> String {
    format!(
        r#"<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Вход выполнен — Волна</title>
<style>{PAGE_STYLE}</style></head><body><div class="card" style="text-align:center">
  <h1>Готово! Вы вошли в «Волну»</h1>
  <p>Приложение уже открыто и обновляет страницу вашего аккаунта. Эту вкладку браузера можно закрыть.</p>
</div><script>setTimeout(()=>window.close(),1200);</script></body></html>"#
    )
}

/// Записывает сессионные куки SoundCloud в хранилище WebView и перезагружает страницу.
pub fn apply_session(webview: &wry::WebView, session: &Session) {
    #[cfg(windows)]
    let _ = set_webview2_cookies(webview, session);

    // Дублируем через document.cookie на случай не-Windows платформ и сразу переходим в аккаунт.
    if let Ok(tok_json) = serde_json::to_string(&session.oauth_token) {
        let mut js = format!(
            "document.cookie = 'oauth_token=' + {tok_json} + '; domain=.soundcloud.com; path=/; max-age=31536000; secure; samesite=lax';"
        );
        if let Some(r) = &session.refresh_token {
            if let Ok(ref_json) = serde_json::to_string(r) {
                js.push_str(&format!(
                    "document.cookie = 'oauth_refresh_token=' + {ref_json} + '; domain=.soundcloud.com; path=/; max-age=31536000; secure; samesite=lax';"
                ));
            }
        }
        js.push_str("location.replace('https://soundcloud.com/discover');");
        let _ = webview.evaluate_script(&js);
    }
    let _ = webview.load_url("https://soundcloud.com/discover");
}

/// Удаляет куки авторизации SoundCloud из WebView.
pub fn clear_session(webview: &wry::WebView) {
    #[cfg(windows)]
    let _ = delete_webview2_cookies(webview);

    let js = "for (const n of ['oauth_token','oauth_refresh_token']) \
        document.cookie = n + '=; domain=.soundcloud.com; path=/; max-age=0; secure; samesite=lax'; \
        location.replace('https://soundcloud.com/discover');";
    let _ = webview.evaluate_script(js);
}

#[cfg(windows)]
fn set_webview2_cookies(webview: &wry::WebView, session: &Session) -> windows_core::Result<()> {
    use std::time::{SystemTime, UNIX_EPOCH};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_2, COREWEBVIEW2_COOKIE_SAME_SITE_KIND_LAX,
    };
    use windows_core::{Interface, HSTRING};
    use wry::WebViewExtWindows;

    let expires = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64() + 365.0 * 86400.0)
        .unwrap_or(2_000_000_000.0);

    unsafe {
        let core = webview.controller().CoreWebView2()?;
        let manager = core.cast::<ICoreWebView2_2>()?.CookieManager()?;
        let domain = HSTRING::from(".soundcloud.com");
        let path = HSTRING::from("/");

        let set_one = |name: &str, val: &str| -> windows_core::Result<()> {
            let c = manager.CreateCookie(&HSTRING::from(name), &HSTRING::from(val), &domain, &path)?;
            c.SetIsSecure(true)?;
            // HttpOnly = false, так как веб-клиент SoundCloud читает oauth_token из JS для API-запросов.
            c.SetIsHttpOnly(false)?;
            c.SetSameSite(COREWEBVIEW2_COOKIE_SAME_SITE_KIND_LAX)?;
            c.SetExpires(expires)?;
            manager.AddOrUpdateCookie(&c)
        };

        set_one("oauth_token", &session.oauth_token)?;
        if let Some(refresh) = &session.refresh_token {
            set_one("oauth_refresh_token", refresh)?;
        }
    }
    Ok(())
}

#[cfg(windows)]
fn delete_webview2_cookies(webview: &wry::WebView) -> windows_core::Result<()> {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_2;
    use windows_core::{Interface, HSTRING};
    use wry::WebViewExtWindows;

    unsafe {
        let core = webview.controller().CoreWebView2()?;
        let manager = core.cast::<ICoreWebView2_2>()?.CookieManager()?;
        let domain = HSTRING::from(".soundcloud.com");
        let path = HSTRING::from("/");
        for name in ["oauth_token", "oauth_refresh_token"] {
            let _ = manager.DeleteCookiesWithDomainAndPath(&HSTRING::from(name), &domain, &path);
        }
    }
    Ok(())
}
