import { motion } from "framer-motion";
import { Loader2, Play, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { scApi } from "../api/soundcloud";
import { CoverImage } from "../components/CoverImage";
import { TrackRow } from "../components/TrackRow";
import { useAppStore } from "../store/useAppStore";
import { playlistArtwork, type ScMixedSelection, type ScPlaylist, type ScTrack } from "../types";

export function HomePage() {
  const { me, playTrack, navigate } = useAppStore();
  const [selections, setSelections] = useState<ScMixedSelection[]>([]);
  const [selectedGenreId, setSelectedGenreId] = useState<string>("");
  const [genreTracks, setGenreTracks] = useState<ScTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [genreLoading, setGenreLoading] = useState(false);
  const [err, setErr] = useState("");
  const [waveLoading, setWaveLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErr("");
    scApi
      .getMixedSelections()
      .then((sel) => {
        if (!alive) return;
        setSelections(sel);
        const trending = sel.find((s) => s.title.toLowerCase().includes("trending"));
        const playlists = (trending?.items?.collection ?? []).filter(
          (x): x is ScPlaylist => "tracks" in x || "track_count" in x
        );
        const allGenres =
          playlists.find((p) => p.title.toLowerCase().includes("all")) ?? playlists[0];
        if (allGenres) {
          setSelectedGenreId(String(allGenres.urn || allGenres.id));
        }
        setLoading(false);
      })
      .catch((e) => {
        if (!alive) return;
        setErr(e instanceof Error ? e.message : "Не удалось загрузить SoundCloud");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const trendingPlaylists = useMemo(() => {
    const trending = selections.find((s) => s.title.toLowerCase().includes("trending"));
    return (trending?.items?.collection ?? []).filter(
      (x): x is ScPlaylist => "tracks" in x || "track_count" in x
    );
  }, [selections]);

  useEffect(() => {
    if (!selectedGenreId) return;
    const pl = trendingPlaylists.find((p) => String(p.urn || p.id) === selectedGenreId);
    if (!pl) return;

    let alive = true;
    const rawTracks = pl.tracks ?? [];
    const ready = rawTracks.filter((t) => !!t.title);
    const missing = rawTracks.filter((t) => !t.title).map((t) => t.id).slice(0, 25);

    setGenreTracks(ready);
    if (missing.length) {
      setGenreLoading(true);
      scApi
        .getTracksByIds(missing)
        .then((loaded) => {
          if (!alive) return;
          const byId = new Map(loaded.map((t) => [t.id, t]));
          const merged = rawTracks
            .map((t) => (t.title ? t : byId.get(t.id) ?? t))
            .filter((t) => !!t.title);
          setGenreTracks(merged);
        })
        .finally(() => {
          if (alive) setGenreLoading(false);
        });
    }
    return () => {
      alive = false;
    };
  }, [selectedGenreId, trendingPlaylists]);

  const startWave = async () => {
    setWaveLoading(true);
    try {
      if (me) {
        const likes = await scApi.getLikedTracks(me.id);
        if (likes.tracks.length) {
          const seed = likes.tracks[Math.floor(Math.random() * Math.min(10, likes.tracks.length))];
          const related = await scApi.getRelatedTracks(seed.id, 20);
          const list = related.length ? [seed, ...related] : likes.tracks;
          await playTrack(list[0], list);
          setWaveLoading(false);
          return;
        }
      }
      if (genreTracks.length) {
        const shuffled = [...genreTracks].sort(() => Math.random() - 0.5);
        await playTrack(shuffled[0], shuffled);
      }
    } finally {
      setWaveLoading(false);
    }
  };

  const cardSelections = selections.filter((s) => !s.title.toLowerCase().includes("trending"));

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-6 flex flex-col gap-7">
      {/* Баннер «Моя Волна» */}
      <section className="glass-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Персональный поток</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Моя Волна</h1>
          <p className="text-sm text-white/55 mt-1">
            Бесконечный поток треков по твоим лайкам и вкусу — без рекламы.
          </p>
        </div>
        <button
          onClick={() => void startWave()}
          disabled={waveLoading}
          className="h-11 px-6 rounded-full bg-[var(--accent)] text-white font-semibold text-sm inline-flex items-center gap-2 hover:brightness-110 active:scale-95 transition-all cursor-pointer shadow-[0_8px_24px_-6px_color-mix(in_srgb,var(--accent)_60%,transparent)]"
        >
          {waveLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          <span>Включить Волну</span>
        </button>
      </section>

      {loading ? (
        <div className="py-16 flex justify-center text-white/45">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : err ? (
        <div className="glass-card p-6 text-center text-sm text-rose-300">{err}</div>
      ) : (
        <>
          {/* Персональные подборки SoundCloud */}
          {cardSelections.slice(0, 3).map((sel) => {
            const pls = (sel.items?.collection ?? []).filter(
              (x): x is ScPlaylist => "track_count" in x || "tracks" in x
            );
            if (!pls.length) return null;
            return (
              <section key={sel.id}>
                <h2 className="text-lg font-semibold text-white mb-3">{sel.title}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                  {pls.slice(0, 6).map((pl, idx) => {
                    const pid = pl.urn || pl.id;
                    const img = playlistArtwork(pl, "t500x500");
                    return (
                      <motion.button
                        key={String(pid)}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.24, delay: idx * 0.03, ease: [0.22, 1, 0.36, 1] }}
                        whileHover={{ y: -4 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => navigate({ name: "playlist", id: pid })}
                        className="glass-card p-2.5 text-left group cursor-pointer"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden bg-white/10 mb-2.5">
                          <CoverImage
                            src={img}
                            fallback={pl.user?.avatar_url}
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                          />
                        </div>
                        <div className="text-[13px] font-medium text-white truncate">{pl.title}</div>
                        <div className="text-[11.5px] text-white/45 truncate mt-0.5">
                          {pl.user?.username || `${pl.tracks?.length ?? pl.track_count ?? 0} треков`}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Тренды по жанрам (замена устаревшего /charts) */}
          {trendingPlaylists.length > 0 && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-semibold text-white">Тренды SoundCloud</h2>
                <div className="flex flex-wrap gap-1.5">
                  {trendingPlaylists.slice(0, 10).map((pl) => {
                    const pid = String(pl.urn || pl.id);
                    const isSel = selectedGenreId === pid;
                    return (
                      <button
                        key={pid}
                        onClick={() => setSelectedGenreId(pid)}
                        className={`relative px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          isSel
                            ? "border-transparent text-white"
                            : "bg-white/[0.04] border-white/[0.08] text-white/55 hover:text-white hover:bg-white/[0.08]"
                        }`}
                      >
                        {isSel && (
                          <motion.span
                            layoutId="home-genre-pill"
                            transition={{ type: "spring", stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full bg-white/[0.14] border border-white/[0.2]"
                          />
                        )}
                        <span className="relative z-10">{pl.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                {genreTracks.slice(0, 30).map((t, i) => (
                  <TrackRow key={t.id} track={t} list={genreTracks} index={i} />
                ))}
              </div>
              {genreLoading && (
                <div className="py-6 flex justify-center text-white/45">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
