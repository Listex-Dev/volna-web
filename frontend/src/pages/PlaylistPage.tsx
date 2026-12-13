import { AnimatePresence, motion } from "framer-motion";
import { Globe, Loader2, Lock, Pencil, Play, Shuffle, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { scApi } from "../api/soundcloud";
import { CoverImage } from "../components/CoverImage";
import { TrackRow } from "../components/TrackRow";
import { useAppStore } from "../store/useAppStore";
import { playlistArtwork, type ScPlaylist } from "../types";

export function PlaylistPage({ id }: { id: number | string }) {
  const {
    me,
    playTrack,
    navigate,
    playlistVersion,
    setEditingPlaylist,
    deletePlaylist,
    removeFromPlaylist,
  } = useAppStore();
  const [pl, setPl] = useState<ScPlaylist | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let alive = true;
    setConfirmDelete(false);
    setLoading((prev) => (pl && pl.id === id ? prev : true));
    scApi
      .getPlaylist(id)
      .then((d) => {
        if (alive) {
          setPl(d);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id, playlistVersion]);

  if (loading) {
    return (
      <div className="py-20 flex justify-center text-white/45">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }
  if (!pl) return <div className="p-8 text-center text-white/45">Плейлист не найден</div>;

  const tracks = pl.tracks ?? [];
  const isSystem = typeof pl.id === "string" && pl.id.includes("system-playlists");
  const isOwner = Boolean(me && pl.user?.id === me.id && !isSystem);
  const cover = playlistArtwork(pl, "t500x500");

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-6 flex flex-col gap-6">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="glass-card p-6 flex flex-wrap items-end gap-6"
      >
        <div className="w-40 h-40 rounded-2xl overflow-hidden bg-white/10 shrink-0 shadow-xl">
          <CoverImage src={cover} fallback={pl.user?.avatar_url} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-white/45">
            <span>{pl.is_album ? "Альбом" : "Плейлист"}</span>
            {pl.sharing && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.07] border border-white/[0.1] text-[10px] normal-case tracking-normal text-white/65">
                {pl.sharing === "private" ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                <span>{pl.sharing === "private" ? "Приватный" : "Публичный"}</span>
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-white mt-1 truncate">{pl.title}</h1>
          {pl.description && (
            <p className="text-xs text-white/55 mt-1.5 line-clamp-2 max-w-[600px]">{pl.description}</p>
          )}
          {pl.user && (
            <button
              onClick={() => navigate({ name: "artist", id: pl.user!.id })}
              className="text-sm text-white/60 hover:text-white hover:underline mt-1 cursor-pointer"
            >
              {pl.user.username}
            </button>
          )}
          <div className="text-xs text-white/45 mt-1">{tracks.length} треков</div>

          <div className="flex flex-wrap items-center gap-2 mt-4">
            {tracks.length > 0 && (
              <>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => void playTrack(tracks[0], tracks)}
                  className="h-9 px-5 rounded-full bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Слушать</span>
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    const sh = [...tracks].sort(() => Math.random() - 0.5);
                    void playTrack(sh[0], sh);
                  }}
                  className="h-9 px-4 rounded-full bg-white/[0.08] border border-white/[0.12] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-white/[0.14] cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Перемешать</span>
                </motion.button>
              </>
            )}

            {isOwner && (
              <>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setEditingPlaylist(pl)}
                  className="h-9 px-4 rounded-full bg-white/[0.08] border border-white/[0.12] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-white/[0.14] cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Изменить</span>
                </motion.button>

                {!confirmDelete ? (
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setConfirmDelete(true)}
                    className="h-9 px-3.5 rounded-full bg-white/[0.05] border border-white/[0.1] text-white/65 hover:text-red-400 hover:border-red-500/30 hover:bg-red-500/10 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Удалить</span>
                  </motion.button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-red-500/15 border border-red-500/35">
                    <span className="text-[11px] text-red-200 pl-1.5">Удалить плейлист?</span>
                    <button
                      onClick={() => void deletePlaylist(pl.id)}
                      className="h-7 px-3 rounded-full bg-red-500 text-white text-[11px] font-semibold hover:bg-red-600 cursor-pointer"
                    >
                      Да
                    </button>
                    <button
                      onClick={() => setConfirmDelete(false)}
                      className="h-7 px-2.5 rounded-full text-white/70 hover:text-white text-[11px] cursor-pointer"
                    >
                      Нет
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </motion.div>

      <div className="flex flex-col gap-1">
        <AnimatePresence initial={false}>
          {tracks.map((t, i) => (
            <TrackRow
              key={t.id}
              track={t}
              list={tracks}
              index={i}
              onRemove={
                isOwner
                  ? () => {
                      setPl((cur) =>
                        cur ? { ...cur, tracks: (cur.tracks ?? []).filter((x) => x.id !== t.id) } : cur
                      );
                      void removeFromPlaylist(pl.id, t.id);
                    }
                  : undefined
              }
            />
          ))}
        </AnimatePresence>
        {tracks.length === 0 && (
          <div className="py-12 text-center text-xs text-white/40">
            В этом плейлисте пока нет треков — добавьте их кнопкой «+» рядом с любым треком.
          </div>
        )}
      </div>
    </div>
  );
}
