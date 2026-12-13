import { AnimatePresence, motion } from "framer-motion";
import { Globe, Loader2, Lock, LogIn, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { CoverImage } from "../components/CoverImage";
import { TrackRow } from "../components/TrackRow";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtNum, playlistArtwork } from "../types";

export function LibraryPage({ initialTab = "likes" }: { initialTab?: "likes" | "playlists" | "following" | "history" }) {
  const {
    me,
    loggedIn,
    likedTracks,
    likedNextHref,
    likesLoading,
    loadMoreLikes,
    myPlaylists,
    followingUsers,
    history,
    openLogin,
    navigate,
    createPlaylist,
    setEditingPlaylist,
    deletePlaylist,
  } = useAppStore();
  const [tab, setTab] = useState(initialTab);
  const [filter, setFilter] = useState("");
  const [newPlTitle, setNewPlTitle] = useState("");
  const [newPlSharing, setNewPlSharing] = useState<"private" | "public">("private");
  const [confirmId, setConfirmId] = useState<number | string | null>(null);

  useEffect(() => setTab(initialTab), [initialTab]);

  const filteredLikes = filter.trim()
    ? likedTracks.filter((t) => `${t.title} ${t.user?.username}`.toLowerCase().includes(filter.toLowerCase()))
    : likedTracks;

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-white">Библиотека</h1>
        <div className="flex gap-1.5 p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
          {(
            [
              ["likes", `Лайки (${likedTracks.length})`],
              ["playlists", `Плейлисты (${myPlaylists.length})`],
              ["following", `Подписки (${followingUsers.length})`],
              ["history", "История"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                tab === id ? "text-white" : "text-white/55 hover:text-white"
              }`}
            >
              {tab === id && (
                <motion.span
                  layoutId="library-tab-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-white/[0.14] border border-white/[0.2]"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {!loggedIn && tab !== "history" ? (
        <div className="max-w-[480px] mx-auto mt-12 text-center glass-card p-8">
          <p className="text-sm text-white/60">Войдите в аккаунт SoundCloud, чтобы открыть свои лайки, плейлисты и подписки.</p>
          <button
            onClick={openLogin}
            className="mt-4 h-10 px-6 rounded-full bg-[var(--accent)] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Войти через браузер</span>
          </button>
        </div>
      ) : tab === "likes" ? (
        <div>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Фильтр по лайкам…"
            className="w-full max-w-[320px] h-9 px-3.5 mb-4 rounded-xl bg-white/[0.06] border border-white/[0.09] text-xs text-white placeholder:text-white/35 outline-none focus:border-white/25"
          />
          <div className="flex flex-col gap-1">
            <AnimatePresence initial={false}>
              {filteredLikes.map((t, i) => (
                <TrackRow key={t.id} track={t} list={filteredLikes} index={i} />
              ))}
            </AnimatePresence>
          </div>
          {likesLoading && (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-white/45" />
            </div>
          )}
          {!likesLoading && likedNextHref && (
            <div className="mt-5 flex justify-center">
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => void loadMoreLikes()}
                className="h-9 px-5 rounded-full bg-white/[0.08] border border-white/[0.12] text-xs text-white hover:bg-white/[0.14] cursor-pointer"
              >
                Загрузить ещё
              </motion.button>
            </div>
          )}
        </div>
      ) : tab === "playlists" ? (
        <div className="flex flex-col gap-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = newPlTitle.trim();
              if (!name) return;
              setNewPlTitle("");
              void createPlaylist(name, undefined, newPlSharing);
            }}
            className="flex flex-wrap gap-2 max-w-[560px]"
          >
            <input
              value={newPlTitle}
              onChange={(e) => setNewPlTitle(e.target.value)}
              placeholder="Название нового плейлиста…"
              className="flex-1 min-w-[200px] h-9 px-3.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-xs text-white placeholder:text-white/35 outline-none focus:border-white/25"
            />
            <button
              type="button"
              onClick={() => setNewPlSharing((s) => (s === "private" ? "public" : "private"))}
              title="Видимость плейлиста"
              className="h-9 px-3 rounded-xl bg-white/[0.06] border border-white/[0.1] text-xs text-white/75 hover:text-white hover:bg-white/[0.1] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {newPlSharing === "private" ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
              <span>{newPlSharing === "private" ? "Приватный" : "Публичный"}</span>
            </button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="submit"
              className="h-9 px-4 rounded-xl bg-white text-[#0e0e12] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/90 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Создать</span>
            </motion.button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
            <AnimatePresence initial={false}>
              {myPlaylists.map((pl) => {
                const isPending = typeof pl.id === "number" && pl.id < 0;
                const isOwner = Boolean(me && pl.user?.id === me.id && !isPending);
                const asking = confirmId === pl.id;
                return (
                  <motion.div
                    key={String(pl.id)}
                    layout
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: isPending ? 0.6 : 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    whileHover={isPending ? undefined : { y: -3 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="group relative glass-card p-3 text-left flex flex-col"
                  >
                    <button
                      disabled={isPending}
                      onClick={() => navigate({ name: "playlist", id: pl.id })}
                      className={`text-left w-full ${isPending ? "cursor-wait" : "cursor-pointer"}`}
                    >
                      <div className="relative aspect-square rounded-xl overflow-hidden bg-white/10 mb-2.5">
                        <CoverImage src={playlistArtwork(pl, "t500x500")} fallback={pl.user?.avatar_url} />
                        {pl.sharing === "private" && (
                          <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-white/80">
                            <Lock className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <div className="text-[13px] font-medium text-white truncate">{pl.title}</div>
                      <div className="text-[11px] text-white/45">
                        {isPending ? "Сохранение…" : `${pl.track_count ?? 0} треков`}
                      </div>
                    </button>

                    {isOwner && !asking && (
                      <div className="absolute top-5 right-5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingPlaylist(pl);
                          }}
                          title="Изменить"
                          className="w-7 h-7 rounded-full bg-black/65 backdrop-blur-md border border-white/15 flex items-center justify-center text-white/85 hover:text-white hover:bg-black/85 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmId(pl.id);
                          }}
                          title="Удалить"
                          className="w-7 h-7 rounded-full bg-black/65 backdrop-blur-md border border-white/15 flex items-center justify-center text-white/85 hover:text-red-400 hover:bg-black/85 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {asking && (
                      <div className="mt-2 pt-2 border-t border-white/[0.08] flex items-center justify-between gap-1">
                        <span className="text-[11px] text-red-300">Удалить?</span>
                        <div className="flex gap-1">
                          <button
                            onClick={() => {
                              setConfirmId(null);
                              void deletePlaylist(pl.id);
                            }}
                            className="px-2 py-0.5 rounded-md bg-red-500 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Да
                          </button>
                          <button
                            onClick={() => setConfirmId(null)}
                            className="px-2 py-0.5 rounded-md bg-white/10 text-white/75 text-[11px] cursor-pointer"
                          >
                            Нет
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      ) : tab === "following" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {followingUsers.map((u) => (
            <motion.button
              key={u.id}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate({ name: "artist", id: u.id })}
              className="glass-card p-3 flex flex-col items-center text-center cursor-pointer"
            >
              <div className="w-20 h-20 rounded-full overflow-hidden bg-white/10 mb-2">
                <CoverImage src={artwork(u.avatar_url, null, "t200x200")} />
              </div>
              <div className="text-xs font-medium text-white truncate w-full">{u.username}</div>
              <div className="text-[11px] text-white/40">{fmtNum(u.followers_count)} подп.</div>
            </motion.button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {history.length === 0 ? (
            <div className="py-12 text-center text-xs text-white/45">История прослушиваний пока пуста</div>
          ) : (
            history.map((t, i) => <TrackRow key={`${t.id}-${i}`} track={t} list={history} index={i} />)
          )}
        </div>
      )}
    </div>
  );
}
