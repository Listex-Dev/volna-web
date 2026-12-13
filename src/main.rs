// Волна — нативный React + TypeScript десктоп-клиент SoundCloud (Liquid Glass + Dynamic Island).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use global_hotkey::hotkey::{Code, HotKey, Modifiers};
use global_hotkey::{GlobalHotKeyEvent, GlobalHotKeyManager, HotKeyState};
use include_dir::{include_dir, Dir};
use std::borrow::Cow;
use std::time::{Duration, Instant};
use tao::dpi::{LogicalSize, PhysicalPosition};
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use tray_icon::menu::{Menu, MenuEvent, MenuItem};
use tray_icon::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use wry::http::{Response, StatusCode};
use wry::WebViewBuilder;

mod auth;
mod discord;
mod sc_api;

static DIST: Dir<'_> = include_dir!("$CARGO_MANIFEST_DIR/frontend/dist");

enum User {
    Key(GlobalHotKeyEvent),
    Page(String),
    Island(String),
    Bridge(String),
    Menu(MenuEvent),
    Tray(TrayIconEvent),
    Login,
    Session(auth::Session),
}

fn mime_for(path: &str) -> &'static str {
    if path.ends_with(".html") {
        "text/html; charset=utf-8"
    } else if path.ends_with(".js") || path.ends_with(".mjs") {
        "application/javascript; charset=utf-8"
    } else if path.ends_with(".css") {
        "text/css; charset=utf-8"
    } else if path.ends_with(".svg") {
        "image/svg+xml"
    } else if path.ends_with(".png") {
        "image/png"
    } else if path.ends_with(".json") {
        "application/json"
    } else if path.ends_with(".woff2") {
        "font/woff2"
    } else {
        "application/octet-stream"
    }
}

fn place_island(island: &tao::window::Window, expanded: bool, scale: f64, docked: bool) {
    let Some(screen) = island.primary_monitor() else { return };
    let scale = scale.clamp(0.8, 1.3);
    let (w, h) = if expanded {
        ((480.0 * scale).ceil(), (240.0 * scale).ceil())
    } else {
        ((284.0 * scale).ceil(), (64.0 * scale).ceil())
    };
    let sf = screen.scale_factor();
    let phys_w = (w * sf).round() as i32;
    let phys_h = (h * sf).round() as i32;
    let origin = screen.position();
    let x = origin.x + (screen.size().width as i32 - phys_w) / 2;
    let y = origin.y + if docked { 0 } else { (6.0 * sf).round() as i32 };
    #[cfg(windows)]
    {
        use tao::platform::windows::WindowExtWindows;
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER};
        unsafe {
            let _ = SetWindowPos(
                HWND(island.hwnd() as _),
                None,
                x,
                y,
                phys_w,
                phys_h,
                SWP_NOACTIVATE | SWP_NOZORDER,
            );
        }
    }
    #[cfg(not(windows))]
    {
        island.set_inner_size(LogicalSize::new(w, h));
        island.set_outer_position(PhysicalPosition::new(x, y));
    }
}

/// Значок приложения рисуется кодом: тёмный скруглённый квадрат и три полоски.
fn icon() -> Vec<u8> {
    let mut rgba = Vec::with_capacity(64 * 64 * 4);
    for y in 0..64i32 {
        for x in 0..64i32 {
            let (dx, dy) = ((x - 32).abs() - 16, (y - 32).abs() - 16);
            let inside = dx.max(0).pow(2) + dy.max(0).pow(2) <= 196;
            let bar = [(17, 10), (29, 20), (41, 14)]
                .iter()
                .any(|&(left, half)| (left..left + 6).contains(&x) && (y - 32).abs() <= half);
            let c = if bar { 255 } else { 24 };
            rgba.extend([c, c, c, if inside { 255 } else { 0 }]);
        }
    }
    rgba
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let events = EventLoopBuilder::<User>::with_user_event().build();
    let proxy = events.create_proxy();
    GlobalHotKeyEvent::set_event_handler(Some(move |e| {
        let _ = proxy.send_event(User::Key(e));
    }));

    let sc = sc_api::ScApi::new();
    #[cfg(debug_assertions)]
    sc_api::start_dev_bridge(sc.clone());

    #[cfg(debug_assertions)]
    let start_url = {
        use std::net::{SocketAddr, TcpStream};
        let vite = SocketAddr::from(([127, 0, 0, 1], 5173));
        if TcpStream::connect_timeout(&vite, Duration::from_millis(150)).is_ok() {
            eprintln!("[dev] Подключаюсь к Vite HMR: http://127.0.0.1:5173/");
            "http://127.0.0.1:5173/"
        } else {
            "http://volna.localhost/"
        }
    };
    #[cfg(not(debug_assertions))]
    let start_url = "http://volna.localhost/";
    let auth_proxy = events.create_proxy();
    let auth_server = auth::Auth::start(move |s| {
        let _ = auth_proxy.send_event(User::Session(s));
    });

    let page = events.create_proxy();
    let window = WindowBuilder::new()
        .with_title("Волна")
        .with_window_icon(Some(tao::window::Icon::from_rgba(icon(), 64, 64)?))
        .with_inner_size(LogicalSize::new(1360.0, 860.0))
        .with_theme(Some(tao::window::Theme::Dark))
        .build(&events)?;

    let sc_proto = sc.clone();
    let webview = WebViewBuilder::new()
        .with_background_color((8, 8, 10, 255))
        .with_asynchronous_custom_protocol("volna".into(), move |_id, req, responder| {
            let method = req.method().as_str().to_owned();
            let path = req.uri().path().to_owned();
            let query = req.uri().query().unwrap_or("").to_owned();
            let range_hdr = req
                .headers()
                .get("range")
                .and_then(|v| v.to_str().ok())
                .map(str::to_owned);
            let req_ct = req
                .headers()
                .get("content-type")
                .and_then(|v| v.to_str().ok())
                .map(str::to_owned);
            let body = req.into_body();
            let sc = sc_proto.clone();

            if path == "/sc-session" {
                let json = serde_json::json!({ "loggedIn": sc.is_logged_in() }).to_string();
                let resp = Response::builder()
                    .status(StatusCode::OK)
                    .header("Content-Type", "application/json")
                    .header("Cache-Control", "no-store")
                    .body(Cow::Owned(json.into_bytes()))
                    .unwrap();
                responder.respond(resp);
                return;
            }

            if path.starts_with("/sc-api/")
                || path == "/sc-stream"
                || path == "/sc-media"
                || path == "/sc-license"
                || path == "/sc-wave"
                || path == "/sc-lyrics"
            {
                std::thread::spawn(move || {
                    let mut content_range: Option<String> = None;
                    let (status, ct, bytes) = if let Some(rest) = path.strip_prefix("/sc-api/") {
                        let pq = if query.is_empty() {
                            rest.to_owned()
                        } else {
                            format!("{rest}?{query}")
                        };
                        sc.proxy_api(&method, &pq, &body)
                    } else if path == "/sc-stream" {
                        let params = auth::parse_form(&query);
                        let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
                        let auth_tok = params.iter().find(|(k, _)| k == "auth").map(|(_, v)| v.as_str());
                        sc.resolve_stream(url, auth_tok)
                    } else if path == "/sc-media" {
                        let params = auth::parse_form(&query);
                        let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
                        let (s, ct, cr, b) = sc.proxy_media(url, range_hdr.as_deref());
                        content_range = cr;
                        (s, ct, b)
                    } else if path == "/sc-license" {
                        let params = auth::parse_form(&query);
                        let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
                        sc.proxy_license(url, req_ct.as_deref(), &body)
                    } else if path == "/sc-wave" {
                        let params = auth::parse_form(&query);
                        let url = params.iter().find(|(k, _)| k == "url").map(|(_, v)| v.as_str()).unwrap_or("");
                        sc.fetch_waveform(url)
                    } else {
                        sc.fetch_lyrics(&query)
                    };
                    let mut b = Response::builder()
                        .status(StatusCode::from_u16(status).unwrap_or(StatusCode::BAD_GATEWAY))
                        .header("Content-Type", ct)
                        .header("Accept-Ranges", "bytes")
                        .header("Cache-Control", "no-store");
                    if let Some(cr) = content_range {
                        b = b.header("Content-Range", cr);
                    }
                    responder.respond(b.body(Cow::Owned(bytes)).unwrap());
                });
                return;
            }

            // Раздаём встроенный React-бандл из frontend/dist/
            let rel = path.trim_start_matches('/');
            let (file, resolved_path) = if !rel.is_empty() {
                if let Some(f) = DIST.get_file(rel) {
                    (Some(f), rel)
                } else {
                    (DIST.get_file("index.html"), "index.html")
                }
            } else {
                (DIST.get_file("index.html"), "index.html")
            };

            let resp = match file {
                Some(f) => Response::builder()
                    .status(StatusCode::OK)
                    .header("Content-Type", mime_for(resolved_path))
                    .body(Cow::Borrowed(f.contents()))
                    .unwrap(),
                None => Response::builder()
                    .status(StatusCode::NOT_FOUND)
                    .body(Cow::Borrowed(b"Not found".as_slice()))
                    .unwrap(),
            };
            responder.respond(resp);
        })
        .with_url(start_url)
        .with_ipc_handler(move |req| {
            let _ = page.send_event(User::Page(req.body().clone()));
        })
        .with_new_window_req_handler(|url| {
            if url.starts_with("https://") || url.starts_with("http://") {
                let _ = open::that(&url);
            }
            false
        })
        .build(&window)?;

    // Окно оверлея живёт за экраном: перемещение не отбирает фокус у игры.
    let offscreen = PhysicalPosition::new(-10000, -10000);
    let builder = WindowBuilder::new()
        .with_title("Волна: трек")
        .with_inner_size(LogicalSize::new(360.0, 96.0))
        .with_position(offscreen)
        .with_decorations(false)
        .with_transparent(true)
        .with_resizable(false)
        .with_focused(false)
        .with_always_on_top(true);
    #[cfg(windows)]
    let builder = {
        use tao::platform::windows::WindowBuilderExtWindows;
        builder.with_skip_taskbar(true).with_undecorated_shadow(false)
    };
    let toast = builder.build(&events)?;
    let _ = toast.set_ignore_cursor_events(true);
    let toast_view = WebViewBuilder::new()
        .with_transparent(true)
        .with_html(include_str!("toast.html"))
        .with_focused(false)
        .build(&toast)?;

    // Глобальный Dynamic Island поверх всех окон Windows.
    let island_builder = WindowBuilder::new()
        .with_title("Волна: Dynamic Island")
        .with_inner_size(LogicalSize::new(284.0, 64.0))
        .with_position(offscreen)
        .with_decorations(false)
        .with_transparent(true)
        .with_resizable(false)
        .with_focused(false)
        .with_always_on_top(true)
        .with_visible(false);
    #[cfg(windows)]
    let island_builder = {
        use tao::platform::windows::WindowBuilderExtWindows;
        island_builder.with_skip_taskbar(true).with_undecorated_shadow(false)
    };
    let island = island_builder.build(&events)?;
    let island_ipc = events.create_proxy();
    let island_view = WebViewBuilder::new()
        .with_transparent(true)
        .with_html(include_str!("island.html"))
        .with_focused(false)
        .with_ipc_handler(move |req| {
            let _ = island_ipc.send_event(User::Island(req.body().clone()));
        })
        .build(&island)?;

    // Фоновый WebView2 на реальном https://soundcloud.com для штатного выполнения write-запросов
    // (лайки, репосты, подписки, плейлисты, комментарии) из настоящего браузерного стека Edge.
    // Держим окно за пределами экрана (без with_visible(false)), чтобы WebView2 не приостанавливал JS.
    let bridge_builder = WindowBuilder::new()
        .with_title("Волна: sync")
        .with_inner_size(LogicalSize::new(320.0, 240.0))
        .with_position(offscreen)
        .with_decorations(false)
        .with_focused(false);
    #[cfg(windows)]
    let bridge_builder = {
        use tao::platform::windows::WindowBuilderExtWindows;
        bridge_builder.with_skip_taskbar(true).with_undecorated_shadow(false)
    };
    let bridge_win = bridge_builder.build(&events)?;
    let _ = bridge_win.set_ignore_cursor_events(true);
    let bridge_ipc = events.create_proxy();
    let bridge_view = WebViewBuilder::new()
        .with_url("https://soundcloud.com/discover")
        .with_focused(false)
        .with_ipc_handler(move |req| {
            let _ = bridge_ipc.send_event(User::Bridge(req.body().clone()));
        })
        .build(&bridge_win)?;
    if let Some(tok) = sc.token() {
        auth::apply_session(&bridge_view, &auth::Session { oauth_token: tok, refresh_token: None });
    }

    // Ctrl+Alt + пробел, стрелки, M (мини), H (скрыть), L (вход), S (настройки), T (что играет), O (Dynamic Island).
    let manager = GlobalHotKeyManager::new()?;
    let key = |code| HotKey::new(Some(Modifiers::CONTROL | Modifiers::ALT), code);
    let keys = [
        Code::Space,
        Code::ArrowRight,
        Code::ArrowLeft,
        Code::KeyM,
        Code::KeyH,
        Code::KeyL,
        Code::KeyS,
        Code::KeyT,
        Code::KeyO,
    ]
    .map(key);
    for k in keys {
        if let Err(e) = manager.register(k) {
            eprintln!("Горячая клавиша недоступна: {e}");
        }
    }

    let mut saved = None;
    let mut hidden = false;
    let mut top = false;
    let presence = discord::start();
    let menu = Menu::new();
    let open_item = MenuItem::new("Открыть", true, None);
    let play_item = MenuItem::new("Пауза / играть", true, None);
    let next_item = MenuItem::new("Следующий", true, None);
    let quit_item = MenuItem::new("Выход", true, None);
    menu.append_items(&[&open_item, &play_item, &next_item, &quit_item])?;
    let proxy = events.create_proxy();
    MenuEvent::set_event_handler(Some(move |e| {
        let _ = proxy.send_event(User::Menu(e));
    }));
    let proxy = events.create_proxy();
    TrayIconEvent::set_event_handler(Some(move |e| {
        let _ = proxy.send_event(User::Tray(e));
    }));
    let tray = TrayIconBuilder::new()
        .with_tooltip("Волна")
        .with_icon(tray_icon::Icon::from_rgba(icon(), 64, 64)?)
        .with_menu(Box::new(menu))
        .with_menu_on_left_click(false)
        .build()?;

    let mut to_tray = true;
    let mut hide_at: Option<Instant> = None;
    let mut last_login: Option<Instant> = None;
    let mut island_visible = false;
    let mut island_expanded = false;
    let mut island_docked = false;
    let mut island_scale = 1.0f64;
    let login_proxy = events.create_proxy();
    events.run(move |event, _, flow| {
        let _keep = (&manager, &tray, &bridge_win);
        if hide_at.is_some_and(|t| Instant::now() >= t) {
            toast.set_outer_position(offscreen);
            hide_at = None;
        }
        match event {
            Event::WindowEvent { window_id, event: WindowEvent::CloseRequested, .. } if window_id == bridge_win.id() => {
                let _ = bridge_view.evaluate_script("document.getElementById('volna-verify')?.remove()");
                bridge_win.set_always_on_top(false);
                bridge_win.set_decorations(false);
                bridge_win.set_inner_size(LogicalSize::new(320.0, 240.0));
                bridge_win.set_outer_position(offscreen);
                let _ = bridge_win.set_ignore_cursor_events(true);
            }
            Event::WindowEvent { window_id, event: WindowEvent::CloseRequested, .. } if window_id == window.id() => {
                if to_tray {
                    hidden = true;
                    window.set_visible(false);
                } else {
                    *flow = ControlFlow::Exit;
                }
            }
            Event::UserEvent(User::Tray(TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. })) => {
                hidden = false;
                window.set_visible(true);
                window.set_minimized(false);
                window.set_focus();
            }
            Event::UserEvent(User::Menu(e)) => {
                if e.id == *open_item.id() {
                    hidden = false;
                    window.set_visible(true);
                    window.set_minimized(false);
                    window.set_focus();
                } else if e.id == *play_item.id() {
                    let _ = webview.evaluate_script("window.__volna?.cmd('play')");
                } else if e.id == *next_item.id() {
                    let _ = webview.evaluate_script("window.__volna?.cmd('next')");
                } else if e.id == *quit_item.id() {
                    *flow = ControlFlow::Exit;
                }
            }
            Event::UserEvent(User::Key(e)) if e.state == HotKeyState::Pressed => {
                let id = e.id;
                if id == keys[0].id() {
                    let _ = webview.evaluate_script("window.__volna?.cmd('play')");
                } else if id == keys[1].id() {
                    let _ = webview.evaluate_script("window.__volna?.cmd('next')");
                } else if id == keys[2].id() {
                    let _ = webview.evaluate_script("window.__volna?.cmd('prev')");
                } else if id == keys[3].id() {
                    let mini = saved.is_none();
                    if mini {
                        saved = Some((window.inner_size(), window.outer_position().ok()));
                        window.set_decorations(false);
                        window.set_inner_size(LogicalSize::new(420.0, 88.0));
                        window.set_outer_position(PhysicalPosition::new(24, 24));
                    } else if let Some((size, pos)) = saved.take() {
                        window.set_decorations(true);
                        window.set_inner_size(size);
                        if let Some(p) = pos {
                            window.set_outer_position(p);
                        }
                    }
                    window.set_always_on_top(mini || top);
                    let _ = webview.evaluate_script(&format!("window.__volna?.cmd('mini',{mini})"));
                } else if id == keys[4].id() {
                    hidden = !hidden;
                    window.set_visible(!hidden);
                } else if id == keys[5].id() {
                    let _ = login_proxy.send_event(User::Login);
                } else if id == keys[6].id() {
                    let _ = webview.evaluate_script("window.__volna?.cmd('settings')");
                } else if id == keys[7].id() {
                    let _ = webview.evaluate_script("window.__volna?.cmd('toast')");
                } else if id == keys[8].id() {
                    if island_visible {
                        let _ = island_view.evaluate_script("window.toggleIsland?.()");
                    }
                }
            }
            Event::UserEvent(User::Login) => {
                let port = auth_server.as_ref().map_or(0, auth::Auth::port);
                let _ = webview.evaluate_script(&format!("window.__volna?.showAuth?.({port})"));
                if last_login.is_none_or(|t| t.elapsed() > Duration::from_millis(1200)) {
                    last_login = Some(Instant::now());
                    if let Some(a) = &auth_server {
                        a.open_browser();
                    } else {
                        let _ = open::that("https://soundcloud.com/signin");
                    }
                }
            }
            Event::UserEvent(User::Bridge(payload)) => {
                // Ответ от фонового WebView2 (soundcloud.com) прокидываем обратно в React.
                if let Ok(v) = serde_json::from_str::<serde_json::Value>(&payload) {
                    if v["type"].as_str() == Some("verify_done") {
                        bridge_win.set_always_on_top(false);
                        bridge_win.set_decorations(false);
                        bridge_win.set_inner_size(LogicalSize::new(320.0, 240.0));
                        bridge_win.set_outer_position(offscreen);
                        let _ = bridge_win.set_ignore_cursor_events(true);
                        window.set_focus();
                        return;
                    }
                    if v["ok"].as_bool() != Some(true) {
                        let status = v["status"].as_u64().unwrap_or(0);
                        let txt = v["text"].as_str().unwrap_or("");
                        let preview: String = txt.chars().take(240).collect();
                        eprintln!("[BRIDGE ERR {status}] {preview}");

                        // Если SoundCloud запросил проверку безопасности — показываем окно bridge_win,
                        // чтобы пользователь мог пройти проверку прямо в этой же сессии WebView2.
                        if status == 403 {
                            if let Ok(body_json) = serde_json::from_str::<serde_json::Value>(txt) {
                                if let Some(url) = body_json["url"].as_str() {
                                    if url.starts_with("https://geo.captcha-delivery.com/") {
                                        let url_js = serde_json::to_string(url).unwrap_or_default();
                                        let show_js = format!(
                                            r#"(() => {{
                                              document.getElementById('volna-verify')?.remove();
                                              const wrap = document.createElement('div');
                                              wrap.id = 'volna-verify';
                                              wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#fff;';
                                              const fr = document.createElement('iframe');
                                              fr.src = {url_js};
                                              fr.style.cssText = 'width:100%;height:100%;border:0;';
                                              wrap.appendChild(fr);
                                              document.body.appendChild(wrap);
                                              if (!window.__volnaDdBound) {{
                                                window.__volnaDdBound = true;
                                                window.addEventListener('message', (ev) => {{
                                                  try {{
                                                    const d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
                                                    if (d && typeof d.cookie === 'string' && d.cookie.includes('datadome=')) {{
                                                      document.cookie = d.cookie;
                                                      document.getElementById('volna-verify')?.remove();
                                                      window.ipc.postMessage(JSON.stringify({{ type: 'verify_done' }}));
                                                    }}
                                                  }} catch {{}}
                                                }});
                                              }}
                                            }})();"#
                                        );
                                        let _ = bridge_view.evaluate_script(&show_js);
                                        bridge_win.set_title("Волна — Проверка SoundCloud");
                                        bridge_win.set_decorations(true);
                                        let _ = bridge_win.set_ignore_cursor_events(false);
                                        bridge_win.set_inner_size(LogicalSize::new(460.0, 620.0));
                                        if let Some(m) = window.current_monitor().or_else(|| window.primary_monitor()) {
                                            let sz = m.size();
                                            let pos = m.position();
                                            let scale = m.scale_factor();
                                            let w = (460.0 * scale) as i32;
                                            let h = (620.0 * scale) as i32;
                                            bridge_win.set_outer_position(PhysicalPosition::new(
                                                pos.x + (sz.width as i32 - w) / 2,
                                                pos.y + (sz.height as i32 - h) / 2,
                                            ));
                                        }
                                        bridge_win.set_always_on_top(true);
                                        bridge_win.set_focus();
                                    }
                                }
                            }
                        }
                    }
                }
                let _ = webview.evaluate_script(&format!("window.__volna?.onWriteResult?.({payload})"));
            }
            Event::UserEvent(User::Session(session)) => {
                auth::apply_session(&bridge_view, &session);
                sc.set_token(session.oauth_token, session.refresh_token);
                hidden = false;
                window.set_visible(true);
                window.set_minimized(false);
                window.set_always_on_top(true);
                window.set_focus();
                window.set_always_on_top(top || saved.is_some());
                let _ = webview.focus();
                let _ = webview.evaluate_script("window.__volna?.onSession?.(true)");
            }
            Event::UserEvent(User::Island(text)) => {
                let Ok(m) = serde_json::from_str::<serde_json::Value>(&text) else { return };
                match m["action"].as_str() {
                    Some("resize") => {
                        island_expanded = m["expanded"].as_bool().unwrap_or(false);
                        if let Some(s) = m["scale"].as_f64() {
                            island_scale = s.clamp(0.8, 1.3);
                        }
                        if island_visible {
                            place_island(&island, island_expanded, island_scale, island_docked);
                            if island_expanded {
                                let _ = island_view.evaluate_script("window.startExpand?.()");
                            }
                        }
                    }
                    Some("play") => {
                        let _ = webview.evaluate_script("window.__volna?.cmd('play')");
                    }
                    Some("next") => {
                        let _ = webview.evaluate_script("window.__volna?.cmd('next')");
                    }
                    Some("prev") => {
                        let _ = webview.evaluate_script("window.__volna?.cmd('prev')");
                    }
                    Some("like") => {
                        let _ = webview.evaluate_script("window.__volna?.cmd('like')");
                    }
                    Some("open") => {
                        hidden = false;
                        window.set_visible(true);
                        window.set_minimized(false);
                        window.set_always_on_top(true);
                        window.set_focus();
                        window.set_always_on_top(top || saved.is_some());
                    }
                    Some("seek") => {
                        let ratio = m["ratio"].as_f64().unwrap_or(0.0).clamp(0.0, 1.0);
                        let _ = webview.evaluate_script(&format!("window.__volna?.cmd('seek',{ratio})"));
                    }
                    _ => {}
                }
            }
            Event::UserEvent(User::Page(text)) => {
                let Ok(m) = serde_json::from_str::<serde_json::Value>(&text) else { return };
                match m["type"].as_str() {
                    Some("login") => {
                        let _ = login_proxy.send_event(User::Login);
                    }
                    Some("token") => {
                        let raw = m["token"].as_str().unwrap_or("");
                        if let Some(session) = auth::parse_tokens(raw, None) {
                            auth::apply_session(&bridge_view, &session);
                            sc.set_token(session.oauth_token, session.refresh_token);
                            let _ = webview.evaluate_script("window.__volna?.onSession?.(true)");
                        } else {
                            let _ = webview.evaluate_script(
                                "window.__volna?.authError?.('Не удалось распознать oauth_token')",
                            );
                        }
                    }
                    Some("ua") => {
                        if let Some(ua) = m["ua"].as_str() {
                            sc.set_user_agent(ua.to_owned());
                        }
                    }
                    Some("logout") => {
                        auth::clear_session(&bridge_view);
                        sc.clear_token();
                        let _ = webview.evaluate_script("window.__volna?.onSession?.(false)");
                    }
                    Some("sc_write") => {
                        let req_id = m["reqId"].as_u64().unwrap_or(0);
                        let method = m["method"].as_str().unwrap_or("POST");
                        let path = m["path"].as_str().unwrap_or("");
                        let body = m["body"].as_str().unwrap_or("");
                        eprintln!("[SC_WRITE #{req_id}] {method} {path}");
                        let cid = sc.ensure_client_id(false).unwrap_or_default();
                        let tok = sc.token().unwrap_or_default();
                        let sep = if path.contains('?') { '&' } else { '?' };
                        let full_url = format!(
                            "https://api-v2.soundcloud.com/{}{sep}client_id={cid}",
                            path.trim_start_matches('/')
                        );
                        let url_js = serde_json::to_string(&full_url).unwrap_or_default();
                        let method_js = serde_json::to_string(method).unwrap_or_default();
                        let tok_js = serde_json::to_string(&tok).unwrap_or_default();
                        let body_js = serde_json::to_string(body).unwrap_or_default();
                        let js = format!(
                            r#"(async () => {{
                              try {{
                                const headers = {{ "Accept": "application/json, text/javascript, */*; q=0.01" }};
                                if ({tok_js}) headers["Authorization"] = "OAuth " + {tok_js};
                                const opts = {{ method: {method_js}, credentials: "include", headers }};
                                if ({body_js}) {{ headers["Content-Type"] = "application/json"; opts.body = {body_js}; }}
                                const res = await fetch({url_js}, opts);
                                const text = await res.text();
                                window.ipc.postMessage(JSON.stringify({{ reqId: {req_id}, ok: res.ok, status: res.status, text }}));
                              }} catch (e) {{
                                window.ipc.postMessage(JSON.stringify({{ reqId: {req_id}, ok: false, status: 0, text: String(e) }}));
                              }}
                            }})();"#
                        );
                        if let Err(e) = bridge_view.evaluate_script(&js) {
                            eprintln!("[SC_WRITE #{req_id}] evaluate_script error: {e}");
                        }
                    }
                    Some("openExternal") => {
                        if let Some(url) = m["url"].as_str() {
                            if url.starts_with("https://") || url.starts_with("http://") {
                                let _ = open::that(url);
                            }
                        }
                    }
                    Some("window") => {
                        top = m["top"].as_bool().unwrap_or(false);
                        to_tray = m["tray"].as_bool().unwrap_or(true);
                        window.set_always_on_top(top || saved.is_some());
                        let _ = webview.zoom(m["zoom"].as_f64().unwrap_or(1.0).clamp(0.5, 2.0));
                    }
                    Some("presence") => {
                        let get = |k: &str| m[k].as_str().unwrap_or("").to_owned();
                        let on = m["on"].as_bool() == Some(true);
                        let title = get("title");
                        let status = (on && !title.is_empty()).then(|| discord::Presence {
                            client_id: get("id"),
                            title,
                            artist: get("artist"),
                            art: get("art"),
                            url: get("url"),
                            elapsed_sec: m["elapsed"].as_f64().unwrap_or(0.0).round() as i64,
                            duration_sec: m["duration"].as_f64().unwrap_or(0.0).round() as i64,
                        });
                        let _ = presence.send(status);
                    }
                    Some("island") => {
                        let enabled = m["enabled"].as_bool().unwrap_or(false);
                        let only_playing = m["onlyPlaying"].as_bool().unwrap_or(false);
                        let playing = m["playing"].as_bool().unwrap_or(false);
                        let docked = m["dock"].as_str() == Some("dock");
                        let scale = m["scale"].as_f64().unwrap_or(1.0).clamp(0.8, 1.3);
                        let should_show = enabled && (!only_playing || playing);
                        if should_show {
                            if !island_visible || docked != island_docked || (scale - island_scale).abs() > 0.01 {
                                island_docked = docked;
                                island_scale = scale;
                                place_island(&island, island_expanded, island_scale, island_docked);
                                island.set_visible(true);
                                island.set_always_on_top(true);
                                island_visible = true;
                            }
                            let _ = island_view.evaluate_script(&format!("window.update?.({m})"));
                        } else if island_visible {
                            island_visible = false;
                            island_expanded = false;
                            island.set_visible(false);
                            island.set_outer_position(offscreen);
                        }
                    }
                    Some("track") => {
                        let Some(screen) = toast.primary_monitor() else { return };
                        let (area, this) = (screen.size(), toast.outer_size());
                        let x = if m["side"] == "left" { 24 } else { area.width as i32 - this.width as i32 - 24 };
                        let y = if m["corner"] == "bottom" { area.height as i32 - this.height as i32 - 80 } else { 24 };
                        let origin = screen.position();
                        let _ = toast_view.evaluate_script(&format!("show({m})"));
                        toast.set_outer_position(PhysicalPosition::new(origin.x + x, origin.y + y));
                        let seconds = m["seconds"].as_u64().unwrap_or(4).clamp(1, 30);
                        hide_at = Some(Instant::now() + Duration::from_secs(seconds));
                    }
                    _ => {}
                }
            }
            _ => {}
        }
        if *flow != ControlFlow::Exit {
            *flow = hide_at.map_or(ControlFlow::Wait, ControlFlow::WaitUntil);
        }
    })
}
