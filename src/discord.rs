//! Статус «Слушает» в Discord Rich Presence (обложка, живой таймлайн, кнопка SoundCloud).
use discord_rich_presence::{
    activity::{Activity, ActivityType, Assets, Button, StatusDisplayType, Timestamps},
    DiscordIpc, DiscordIpcClient,
};
use std::sync::mpsc::{channel, Sender};
use std::time::{SystemTime, UNIX_EPOCH};

/// Встроенный публичный Application ID, чтобы Discord RPC работал сразу без настроек.
const DEFAULT_CLIENT_ID: &str = "1431978756687265872";

#[derive(Clone, PartialEq)]
pub struct Presence {
    pub client_id: String,
    pub title: String,
    pub artist: String,
    pub art: String,
    pub url: String,
    pub elapsed_sec: i64,
    pub duration_sec: i64,
}

pub type Status = Option<Presence>;

// Discord принимает строки длиной от 2 до 128 символов.
fn fit(s: &str) -> String {
    let trimmed = s.trim();
    if trimmed.chars().count() < 2 {
        format!("{trimmed:<2}")
    } else {
        trimmed.chars().take(128).collect()
    }
}

pub fn start() -> Sender<Status> {
    let (tx, rx) = channel::<Status>();
    std::thread::spawn(move || {
        let mut current: Option<(String, DiscordIpcClient)> = None;
        let mut last_sent: Option<(String, String, String, i64)> = None;

        for status in rx {
            let Some(p) = status else {
                last_sent = None;
                if let Some((_, mut c)) = current.take() {
                    let _ = c.clear_activity();
                    let _ = c.close();
                }
                continue;
            };

            let id = if p.client_id.trim().is_empty() {
                DEFAULT_CLIENT_ID.to_owned()
            } else {
                p.client_id.trim().to_owned()
            };

            // Вычисляем абсолютный start_ts, чтобы не спамить Discord каждую секунду —
            // отправляем обновление только при смене трека, перемотке (>3 с) или переподключении.
            let now = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs() as i64)
                .unwrap_or(0);
            let start_ts = (now - p.elapsed_sec.max(0)).max(0);
            let end_ts = if p.duration_sec > 0 {
                Some(start_ts + p.duration_sec)
            } else {
                None
            };

            let same_track = last_sent.as_ref().is_some_and(|(lt, la, lid, lstart)| {
                lid == &id && lt == &p.title && la == &p.artist && (lstart - start_ts).abs() <= 3
            });
            if same_track && current.is_some() {
                continue;
            }

            if current.as_ref().map_or(true, |(old, _)| *old != id) {
                if let Some((_, mut old_c)) = current.take() {
                    let _ = old_c.clear_activity();
                    let _ = old_c.close();
                }
                let mut client = DiscordIpcClient::new(&id);
                if client.connect().is_ok() {
                    current = Some((id.clone(), client));
                }
            }

            if let Some((_, c)) = &mut current {
                let title = fit(&p.title);
                let artist = fit(&p.artist);
                let mut act = Activity::new()
                    .activity_type(ActivityType::Listening)
                    .status_display_type(StatusDisplayType::Details)
                    .details(&title)
                    .state(&artist);

                let mut ts = Timestamps::new().start(start_ts);
                if let Some(end) = end_ts {
                    ts = ts.end(end);
                }
                act = act.timestamps(ts);

                if p.art.starts_with("https://") {
                    act = act.assets(Assets::new().large_image(&p.art).large_text(&title));
                }
                if p.url.starts_with("https://") {
                    act = act.buttons(vec![Button::new("Слушать в SoundCloud", &p.url)]);
                }

                if c.set_activity(act).is_ok() {
                    last_sent = Some((p.title, p.artist, id, start_ts));
                } else {
                    current = None;
                    last_sent = None;
                }
            }
        }
    });
    tx
}
