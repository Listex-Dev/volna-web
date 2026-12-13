import { AnimatePresence, motion } from "framer-motion";
import { Heart, Pause, Play, Repeat2, SkipBack, SkipForward, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { scApi } from "../api/soundcloud";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtSec } from "../types";

interface LrcLine {
  time: number;
  text: string;
}

function parseLrc(raw?: string): LrcLine[] {
  if (!raw) return [];
  const out: LrcLine[] = [];
  for (const line of raw.split("\n")) {
    const m = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
    if (m) out.push({ time: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() });
  }
  return out.filter((l) => l.text.length > 0);
}

export function NowPlayingView() {
  const {
    nowPlayingOpen,
    setNowPlayingOpen,
    current,
    playing,
    elapsed,
    duration,
    likedIds,
    repostedIds,
    togglePlay,
    next,
    prev,
    seekRatio,
    toggleLike,
    toggleRepost,
  } = useAppStore();

  const [lrc, setLrc] = useState<LrcLine[]>([]);
  const [plain, setPlain] = useState("");
  const [lyricsStatus, setLyricsStatus] = useState("");

  useEffect(() => {
    if (!nowPlayingOpen || !current) return;
    let alive = true;
    setLrc([]);
    setPlain("");
    setLyricsStatus("Ищу текст песни…");
    scApi
      .getLyrics(current.user?.username || "", current.title, (current.duration || 0) / 1000)
      .then((data) => {
        if (!alive) return;
        const parsed = parseLrc(data?.syncedLyrics);
        if (parsed.length) {
          setLrc(parsed);
          setLyricsStatus("");
        } else if (data?.plainLyrics) {
          setPlain(data.plainLyrics);
          setLyricsStatus("");
        } else {
          setLyricsStatus("Текст для этого трека не найден");
        }
      })
      .catch(() => {
        if (alive) setLyricsStatus("Текст для этого трека не найден");
      });
    return () => {
      alive = false;
    };
  }, [nowPlayingOpen, current?.id]);

  const activeLine = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < lrc.length; i++) {
      if (lrc[i].time <= elapsed + 0.2) idx = i;
      else break;
    }
    return idx;
  }, [lrc, elapsed]);

  const art = current ? artwork(current.artwork_url, current.user?.avatar_url, "t500x500") : "";
  const pct = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;
  const liked = current ? likedIds.has(current.id) : false;
  const reposted = current ? repostedIds.has(current.id) : false;

  return (
    <AnimatePresence>
      {nowPlayingOpen && (
        <motion.div
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 bg-[#08080a] flex items-center justify-center p-8 overflow-hidden"
        >
          {art && (
            <div
              style={{ backgroundImage: `url("${art}")` }}
              className="absolute -inset-24 bg-cover bg-center blur-[72px] saturate-150 brightness-[0.38]"
            />
          )}
          <div className="absolute inset-0 bg-black/35" />

          <motion.button
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.88 }}
            onClick={() => setNowPlayingOpen(false)}
            className="absolute top-6 right-6 z-10 w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </motion.button>

          <div className="relative z-10 w-full max-w-[960px] grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            {/* Левая колонка: обложка и плеер */}
            <div className="flex flex-col items-center text-center">
              <motion.div
                animate={{ scale: playing ? 1 : 0.91 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                className={`w-[300px] h-[300px] sm:w-[340px] sm:h-[340px] rounded-[24px] overflow-hidden bg-white/10 shadow-[0_28px_72px_rgba(0,0,0,0.65)] border border-white/15 ${
                  playing ? "playing-glow" : ""
                }`}
              >
                {art && <img src={art} alt="" className="w-full h-full object-cover" />}
              </motion.div>
              <h2 className="mt-6 text-xl font-bold text-white max-w-full truncate">
                {current?.title || "Ничего не играет"}
              </h2>
              <p className="mt-1 text-sm text-white/60">{current?.user?.username || "Выберите трек"}</p>

              <div className="w-full max-w-[340px] mt-5">
                <div
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    seekRatio(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
                  }}
                  className="h-4 flex items-center cursor-pointer"
                >
                  <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                    <div style={{ width: `${pct}%` }} className="h-full bg-white rounded-full" />
                  </div>
                </div>
                <div className="flex justify-between text-[11px] text-white/50 tabular">
                  <span>{fmtSec(elapsed)}</span>
                  <span>{fmtSec(duration)}</span>
                </div>
              </div>

              <div className="flex items-center gap-4 mt-4">
                {current && (
                  <button
                    onClick={() => void toggleLike(current)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/18 cursor-pointer ${
                      liked ? "text-[var(--accent)]" : "text-white/75"
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${liked ? "fill-current" : ""}`} />
                  </button>
                )}
                <button
                  onClick={() => void prev()}
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>
                <button
                  onClick={togglePlay}
                  className="w-14 h-14 rounded-full flex items-center justify-center bg-white text-[#0c0c10] hover:scale-105 active:scale-95 transition-transform cursor-pointer shadow-xl"
                >
                  {playing ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
                </button>
                <button
                  onClick={() => void next()}
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>
                {current && (
                  <button
                    onClick={() => void toggleRepost(current)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/18 cursor-pointer ${
                      reposted ? "text-[var(--accent)]" : "text-white/75"
                    }`}
                  >
                    <Repeat2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Правая колонка: тексты песен (Lyrics) */}
            <div className="h-[460px] rounded-[24px] bg-white/[0.06] border border-white/[0.12] backdrop-blur-2xl p-6 overflow-y-auto">
              <div className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-4">Текст песни</div>
              {lrc.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {lrc.map((line, i) => (
                    <div
                      key={i}
                      className={`text-lg leading-snug font-semibold transition-all duration-300 ${
                        i === activeLine
                          ? "text-white scale-[1.02] origin-left"
                          : i < activeLine
                            ? "text-white/35"
                            : "text-white/50"
                      }`}
                    >
                      {line.text}
                    </div>
                  ))}
                </div>
              ) : plain ? (
                <pre className="whitespace-pre-wrap font-sans text-[15px] leading-relaxed text-white/80">{plain}</pre>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-white/45">{lyricsStatus}</div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
