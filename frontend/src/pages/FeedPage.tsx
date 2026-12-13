import { AnimatePresence, motion } from "framer-motion";
import { ListMusic, Loader2, LogIn, RefreshCw, Repeat2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { scApi } from "../api/soundcloud";
import { CoverImage } from "../components/CoverImage";
import { TrackRow } from "../components/TrackRow";
import { useAppStore } from "../store/useAppStore";
import { playlistArtwork, type ScFeedItem, type ScTrack } from "../types";

export function FeedPage() {
  const { loggedIn, likedTracks, followingUsers, openLogin, navigate } = useAppStore();
  const [items, setItems] = useState<ScFeedItem[]>([]);
  const [nextHref, setNextHref] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [recommended, setRecommended] = useState<ScTrack[]>([]);
  const [recLoading, setRecLoading] = useState(false);

  const load = async (cursor?: string | null) => {
    setLoading(true);
    setErr("");
    try {
      const res = await scApi.getFeed(cursor);
      setItems((prev) => (cursor ? [...prev, ...res.items] : res.items));
      setNextHref(res.nextHref);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не удалось загрузить ленту");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (loggedIn) void load(null);
  }, [loggedIn]);

  // Если лента подписок пустая — подгружаем персональные рекомендации по последним лайкам.
  useEffect(() => {
    if (!loggedIn || loading || items.length > 0 || recommended.length > 0) return;
    const seed = likedTracks[0];
    if (!seed) return;
    let alive = true;
    setRecLoading(true);
    scApi
      .getRelatedTracks(seed.id, 20)
      .then((list) => {
        if (alive) setRecommended(list);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setRecLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [loggedIn, loading, items.length, likedTracks]);

  if (!loggedIn) {
    return (
      <div className="max-w-[520px] mx-auto mt-20 px-6 text-center glass-card p-8">
        <h2 className="text-xl font-bold text-white">Лента подписок</h2>
        <p className="text-sm text-white/55 mt-2">
          Войдите в свой аккаунт SoundCloud через браузер, чтобы видеть свежие релизы и репосты любимых артистов.
        </p>
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={openLogin}
          className="mt-5 h-10 px-6 rounded-full bg-[var(--accent)] text-white text-sm font-semibold inline-flex items-center gap-2 hover:brightness-110 cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>Войти через браузер</span>
        </motion.button>
      </div>
    );
  }

  const tracks = items.map((i) => i.track).filter((t): t is ScTrack => !!t?.id);
  const visibleItems = items.filter((i) => i.track?.id || i.playlist?.id);

  return (
    <div className="max-w-[1060px] mx-auto px-6 py-6 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Лента</h1>
          <p className="text-xs text-white/45 mt-0.5">
            Свежие треки, плейлисты и репосты от артистов из ваших подписок ({followingUsers.length})
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.94 }}
          disabled={loading}
          onClick={() => void load(null)}
          className="h-9 px-3.5 rounded-full bg-white/[0.07] border border-white/[0.12] text-xs font-medium text-white/80 hover:text-white hover:bg-white/[0.12] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Обновить</span>
        </motion.button>
      </div>

      {err && <div className="glass-card p-4 text-xs text-rose-300">{err}</div>}

      {visibleItems.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {visibleItems.map((item, idx) => {
              const isRepost = item.type?.includes("repost");
              if (item.track?.id) {
                return (
                  <div key={`t-${item.track.id}-${idx}`}>
                    {isRepost && item.user && (
                      <div className="flex items-center gap-1.5 px-3 pt-1.5 pb-0.5 text-[11px] text-white/40">
                        <Repeat2 className="w-3 h-3" />
                        <span>{item.user.username} сделал(а) репост</span>
                      </div>
                    )}
                    <TrackRow track={item.track} list={tracks} />
                  </div>
                );
              }
              if (item.playlist?.id) {
                const pl = item.playlist;
                return (
                  <motion.button
                    key={`p-${pl.id}-${idx}`}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => navigate({ name: "playlist", id: pl.id })}
                    className="glass-card p-3 flex items-center gap-3.5 text-left cursor-pointer"
                  >
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-white/10 shrink-0">
                      <CoverImage src={playlistArtwork(pl, "t200x200")} fallback={pl.user?.avatar_url} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--accent)]">
                        <ListMusic className="w-3 h-3" />
                        <span>{isRepost && item.user ? `${item.user.username} репостнул(а) плейлист` : "Новый плейлист"}</span>
                      </div>
                      <div className="text-sm font-semibold text-white truncate mt-0.5">{pl.title}</div>
                      <div className="text-xs text-white/45 truncate">
                        {pl.user?.username} · {pl.track_count ?? pl.tracks?.length ?? 0} треков
                      </div>
                    </div>
                  </motion.button>
                );
              }
              return null;
            })}
          </AnimatePresence>
        </div>
      )}

      {!loading && visibleItems.length === 0 && !err && (
        <div className="flex flex-col gap-5">
          <div className="glass-card p-6 text-center">
            <h2 className="text-base font-semibold text-white">В ленте подписок пока пусто</h2>
            <p className="text-xs text-white/55 mt-1.5 max-w-[440px] mx-auto">
              Здесь появляются свежие треки, альбомы и репосты от артистов, на которых вы подписаны. Подпишитесь на
              любимых исполнителей — и лента сразу оживёт.
            </p>
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate({ name: "search", query: "" })}
              className="mt-4 h-9 px-5 rounded-full bg-white text-[#0e0e12] text-xs font-semibold cursor-pointer"
            >
              Найти артистов
            </motion.button>
          </div>

          {(recLoading || recommended.length > 0) && (
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                <span>Подобрано по вашим лайкам</span>
              </div>
              {recLoading ? (
                <div className="py-8 flex justify-center text-white/45">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {recommended.map((t, i) => (
                    <TrackRow key={t.id} track={t} list={recommended} index={i} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="py-8 flex justify-center text-white/45">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      )}

      {!loading && nextHref && (
        <div className="mt-4 flex justify-center">
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => void load(nextHref)}
            className="h-9 px-5 rounded-full bg-white/[0.08] border border-white/[0.12] text-xs font-medium text-white hover:bg-white/[0.14] cursor-pointer"
          >
            Загрузить ещё
          </motion.button>
        </div>
      )}
    </div>
  );
}
