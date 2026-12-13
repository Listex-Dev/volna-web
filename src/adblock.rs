//! Встроенный сетевой блокировщик рекламы для SoundCloud на уровне WebView2.
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;

#[derive(Clone)]
pub struct AdBlock {
    enabled: Arc<AtomicBool>,
    blocked: Arc<AtomicU64>,
}

impl AdBlock {
    pub fn attach(webview: &wry::WebView) -> Self {
        let state = Self {
            enabled: Arc::new(AtomicBool::new(true)),
            blocked: Arc::new(AtomicU64::new(0)),
        };
        #[cfg(windows)]
        let _ = install_webview2_filter(webview, state.enabled.clone(), state.blocked.clone());
        #[cfg(not(windows))]
        let _ = webview;
        state
    }

    pub fn set_enabled(&self, on: bool) {
        self.enabled.store(on, Ordering::Relaxed);
    }

    pub fn blocked_count(&self) -> u64 {
        self.blocked.load(Ordering::Relaxed)
    }
}

#[cfg(windows)]
const AD_FILTERS: &[&str] = &[
    // Рекламные сети (аудио, видео и баннеры)
    "*://*.doubleclick.net/*",
    "*://*.googlesyndication.com/*",
    "*://*.googleadservices.com/*",
    "*://*.googletagservices.com/*",
    "*://adservice.google.com/*",
    "*://imasdk.googleapis.com/*",
    "*://*.adswizz.com/*",
    "*://*.tritondigital.com/*",
    "*://*.amazon-adsystem.com/*",
    "*://*.adnxs.com/*",
    "*://*.adsrvr.org/*",
    "*://*.rubiconproject.com/*",
    "*://*.pubmatic.com/*",
    "*://*.openx.net/*",
    "*://*.criteo.com/*",
    "*://*.criteo.net/*",
    "*://*.moatads.com/*",
    "*://*.adsafeprotected.com/*",
    "*://*.taboola.com/*",
    "*://*.outbrain.com/*",
    "*://*.scorecardresearch.com/*",
    "*://*.quantserve.com/*",
    "*://*.innovid.com/*",
    "*://*.flashtalking.com/*",
    "*://*.spotxchange.com/*",
    // Собственные рекламные эндпоинты SoundCloud
    "*://promote.soundcloud.com/*",
    "*://api-v2.soundcloud.com/*audio-ad*",
    "*://api-v2.soundcloud.com/*video-ad*",
    "*://api-v2.soundcloud.com/*display-ad*",
    "*://api-v2.soundcloud.com/ads*",
    "*://api-v2.soundcloud.com/*/ads*",
    "*://api-v2.soundcloud.com/*vast*",
    "*://api-v2.soundcloud.com/*promoted*",
];

#[cfg(windows)]
fn install_webview2_filter(
    webview: &wry::WebView,
    enabled: Arc<AtomicBool>,
    blocked: Arc<AtomicU64>,
) -> windows_core::Result<()> {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_2, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
    };
    use webview2_com::WebResourceRequestedEventHandler;
    use windows_core::{Interface, HSTRING};
    use wry::WebViewExtWindows;

    unsafe {
        let core = webview.controller().CoreWebView2()?;
        let env = core.cast::<ICoreWebView2_2>()?.Environment()?;

        for pattern in AD_FILTERS {
            let filter = HSTRING::from(*pattern);
            let _ = core.AddWebResourceRequestedFilter(&filter, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
        }

        let mut token = std::mem::zeroed();
        core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |_, args| {
                if !enabled.load(Ordering::Relaxed) {
                    return Ok(());
                }
                let Some(args) = args else { return Ok(()) };
                let reason = HSTRING::from("No Content");
                let headers = HSTRING::from("Access-Control-Allow-Origin: https://soundcloud.com\r\nAccess-Control-Allow-Credentials: true");
                if let Ok(resp) = env.CreateWebResourceResponse(None, 204, &reason, &headers) {
                    let _ = args.SetResponse(&resp);
                    blocked.fetch_add(1, Ordering::Relaxed);
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}
