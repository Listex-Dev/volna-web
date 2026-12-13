import { motion } from "framer-motion";
import { Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { scApi } from "../api/soundcloud";
import { CoverImage } from "../components/CoverImage";
import { TrackRow } from "../components/TrackRow";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtNum, playlistArtwork, type ScPlaylist, type ScTrack, type ScUser } from "../types";

export function SearchPage({ query }: { query: string }) {
  const { navigate } = useAppStore();
  const [tab, setTab] = useState<"all" | "tracks" | "users" | "playlists">("all");
  const [tracks, setTracks] = useState<ScTrack[]>([]);
  const [users, setUsers] = useState<ScUser[]>([]);
  const [playlists, setPlaylists] = useState<ScPlaylist[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) return;
    let alive = true;
    setLoading(true);
    scApi
      .search(query, tab)
      .then((res) => {
        if (!alive) return;
        setTracks(res.tracks);
        setUsers(res.users);
        setPlaylists(res.playlists);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query, tab]);

  if (!query.trim()) {
    return (
      <div className="max-w-[520px] mx-auto mt-24 text-center text-white/45">
        <Search className="w-10 h-10 mx-auto mb-3 opacity-35" />
        <p className="text-sm">Введите запрос в строку поиска сверху или нажмите Ctrl+K</p>
      </div>
    );
  }

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-white">Поиск: «{query}»</h1>
        <div className="flex gap-1.5">
          {(
            [
              ["all", "Всё"],
              ["tracks", "Треки"],
              ["users", "Артисты"],
              ["playlists", "Плейлисты"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                tab === id
                  ? "bg-white/[0.14] border-white/[0.2] text-white"
                  : "bg-white/[0.04] border-white/[0.08] text-white/55 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-white/45">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : (
        <>
          {users.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45 mb-3">Артисты</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {users.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => navigate({ name: "artist", id: u.id })}
                    className="glass-card p-3 flex flex-col items-center text-center cursor-pointer"
                  >
                    <img
                      src={artwork(u.avatar_url, null, "t200x200")}
                      alt=""
                      className="w-20 h-20 rounded-full object-cover bg-white/10 mb-2.5"
                    />
                    <div className="text-[13px] font-medium text-white truncate w-full">{u.username}</div>
                    <div className="text-[11px] text-white/45">{fmtNum(u.followers_count)} подп.</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {playlists.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45 mb-3">Плейлисты</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {playlists.map((pl) => (
                  <motion.button
                    key={pl.id}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => navigate({ name: "playlist", id: pl.id })}
                    className="glass-card p-3 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-white/10 shrink-0">
                      <CoverImage src={playlistArtwork(pl, "t200x200")} fallback={pl.user?.avatar_url} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-white truncate">{pl.title}</div>
                      <div className="text-[11.5px] text-white/45 truncate">
                        {pl.user?.username} · {pl.track_count ?? 0} треков
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </section>
          )}

          {tracks.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-white/45 mb-3">Треки</h2>
              <div className="flex flex-col gap-1">
                {tracks.map((t) => (
                  <TrackRow key={t.id} track={t} list={tracks} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
