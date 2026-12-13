import { motion } from "framer-motion";
import { Loader2, Play, UserCheck, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { scApi } from "../api/soundcloud";
import { CoverImage } from "../components/CoverImage";
import { TrackRow } from "../components/TrackRow";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtNum, playlistArtwork, type ScPlaylist, type ScTrack, type ScUser } from "../types";

export function ArtistPage({ id }: { id: number }) {
  const { followingIds, toggleFollow, playTrack, navigate, me } = useAppStore();
  const [user, setUser] = useState<ScUser | null>(null);
  const [tracks, setTracks] = useState<ScTrack[]>([]);
  const [topTracks, setTopTracks] = useState<ScTrack[]>([]);
  const [playlists, setPlaylists] = useState<ScPlaylist[]>([]);
  const [tab, setTab] = useState<"tracks" | "top" | "playlists">("tracks");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      scApi.getUser(id),
      scApi.getUserTracks(id).catch(() => []),
      scApi.getUserTopTracks(id).catch(() => []),
      scApi.getUserPlaylists(id).catch(() => []),
    ])
      .then(([u, tr, top, pl]) => {
        if (!alive) return;
        setUser(u);
        setTracks(tr);
        setTopTracks(top);
        setPlaylists(pl);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="py-20 flex justify-center text-white/45">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }
  if (!user) return <div className="p-8 text-center text-white/45">Профиль не найден</div>;

  const banner = user.visuals?.visuals?.[0]?.visual_url;
  const following = followingIds.has(user.id);
  const list = tab === "top" ? topTracks : tracks;

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-6 flex flex-col gap-6">
      <div className="relative rounded-[20px] overflow-hidden border border-white/[0.1] bg-white/[0.04]">
        {banner && (
          <div
            style={{ backgroundImage: `url("${banner}")` }}
            className="absolute inset-0 bg-cover bg-center opacity-35 blur-[2px]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/60 to-transparent" />
        <div className="relative z-10 p-6 flex flex-wrap items-end gap-5">
          <img
            src={artwork(user.avatar_url, null, "t500x500")}
            alt=""
            className="w-28 h-28 rounded-full object-cover border-2 border-white/20 shadow-xl bg-white/10"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-white truncate">{user.username}</h1>
            <div className="text-xs text-white/60 mt-1 flex flex-wrap gap-3 tabular">
              <span>{fmtNum(user.followers_count)} подписчиков</span>
              <span>·</span>
              <span>{fmtNum(user.track_count)} треков</span>
              {user.city && (
                <>
                  <span>·</span>
                  <span>{user.city}</span>
                </>
              )}
            </div>
            {user.description && (
              <p className="text-xs text-white/55 mt-2 line-clamp-2 max-w-[680px]">{user.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {tracks.length > 0 && (
              <button
                onClick={() => void playTrack(tracks[0], tracks)}
                className="h-9 px-5 rounded-full bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Играть</span>
              </button>
            )}
            {me?.id !== user.id && (
              <button
                onClick={() => {
                  const delta = following ? -1 : 1;
                  setUser((u) => (u ? { ...u, followers_count: Math.max(0, (u.followers_count ?? 0) + delta) } : u));
                  void toggleFollow(user.id, user);
                }}
                className={`h-9 px-4 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                  following
                    ? "bg-white/[0.14] border-white/20 text-white"
                    : "bg-white/[0.07] border-white/[0.12] text-white/85 hover:bg-white/[0.14]"
                }`}
              >
                {following ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                <span>{following ? "Вы подписаны" : "Подписаться"}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(
          [
            ["tracks", `Треки (${tracks.length})`],
            ["top", `Популярное (${topTracks.length})`],
            ["playlists", `Плейлисты (${playlists.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
              tab === k
                ? "bg-white/[0.14] border-white/[0.2] text-white"
                : "bg-white/[0.04] border-white/[0.08] text-white/55 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "playlists" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3.5">
          {playlists.map((pl) => (
            <motion.button
              key={pl.id}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate({ name: "playlist", id: pl.id })}
              className="glass-card p-3 text-left cursor-pointer"
            >
              <div className="aspect-square rounded-xl overflow-hidden bg-white/10 mb-2">
                <CoverImage src={playlistArtwork(pl, "t500x500")} fallback={user.avatar_url} />
              </div>
              <div className="text-[13px] font-medium text-white truncate">{pl.title}</div>
              <div className="text-[11px] text-white/45">{pl.track_count ?? 0} треков</div>
            </motion.button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {list.map((t, i) => (
            <TrackRow key={t.id} track={t} list={list} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
