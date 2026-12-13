import { AnimatePresence, motion } from "framer-motion";
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtSec } from "../types";
import { CoverImage } from "./CoverImage";

export function NowPlayingBar() {
  const {
    current,
    playing,
    loadingTrack,
    playerError,
    elapsed,
    duration,
    volume,
    muted,
    repeat,
    shuffle,
    likedIds,
    repostedIds,
    queueOpen,
    eqOpen,
    settings,
    togglePlay,
    next,
    prev,
    seekRatio,
    setVolume,
    toggleMute,
    cycleRepeat,
    toggleShuffle,
    toggleLike,
    toggleRepost,
    setQueueOpen,
    setEqOpen,
    setNowPlayingOpen,
    setPlaylistPickerTrack,
    navigate,
  } = useAppStore();

  const art = current ? artwork(current.artwork_url, current.user?.avatar_url, "t200x200") : "";
  const pct = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;
  const liked = current ? likedIds.has(current.id) : false;
  const reposted = current ? repostedIds.has(current.id) : false;

  return (
    <div className="pointer-events-none fixed bottom-3 left-0 right-0 z-30 flex justify-center px-4">
      <motion.div
        initial={{ y: 40, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        style={{ marginLeft: "var(--dock-offset, 0px)" }}
        className="pointer-events-auto w-full max-w-[1080px] rounded-[18px] glass-surface px-4 py-2.5 transition-[margin] duration-300"
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          {/* Левый блок: обложка и название */}
          <div className="flex items-center gap-3 min-w-0">
            <motion.button
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.92 }}
              animate={{ scale: playing ? 1.02 : 1 }}
              transition={{ type: "spring", stiffness: 360, damping: 24 }}
              onClick={() => current && setNowPlayingOpen(true)}
              className={`w-11 h-11 rounded-xl overflow-hidden bg-white/[0.08] shrink-0 cursor-pointer border border-white/[0.1] ${
                playing ? "playing-glow" : ""
              }`}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={current?.id ?? "empty"}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.06 }}
                  transition={{ duration: 0.22 }}
                  className="w-full h-full"
                >
                  <CoverImage src={art} fallback={current?.user?.avatar_url} />
                </motion.div>
              </AnimatePresence>
            </motion.button>

            <div className="min-w-0 flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                {current ? (
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <button
                      onClick={() => navigate({ name: "track", id: current.id })}
                      className="block max-w-full truncate text-left text-[13px] font-semibold text-white hover:underline cursor-pointer"
                    >
                      {current.title}
                    </button>
                    <button
                      onClick={() => navigate({ name: "artist", id: current.user.id })}
                      className="block max-w-full truncate text-left text-[12px] text-white/55 hover:text-white/90 hover:underline cursor-pointer"
                    >
                      {current.user?.username}
                    </button>
                  </motion.div>
                ) : (
                  <div className="text-[12.5px] text-white/40">Выберите трек для прослушивания</div>
                )}
              </AnimatePresence>
              {playerError && <div className="text-[11px] text-rose-400 truncate">{playerError}</div>}
            </div>

            {current && (
              <div className="hidden sm:flex items-center gap-0.5">
                <motion.button
                  whileHover={{ scale: 1.15 }}
                  whileTap={{ scale: 0.78 }}
                  animate={liked ? { scale: [1, 1.3, 1] } : { scale: 1 }}
                  transition={{ duration: 0.26 }}
                  onClick={() => void toggleLike(current)}
                  title="Лайк"
                  className={`w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/[0.1] cursor-pointer ${
                    liked ? "text-[var(--accent)]" : "text-white/50 hover:text-white"
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${liked ? "fill-current" : ""}`} />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.15, rotate: 12 }}
                  whileTap={{ scale: 0.82 }}
                  onClick={() => void toggleRepost(current)}
                  title="Репост"
                  className={`w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/[0.1] cursor-pointer ${
                    reposted ? "text-[var(--accent)]" : "text-white/50 hover:text-white"
                  }`}
                >
                  <Repeat2 className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.15, rotate: 90 }}
                  whileTap={{ scale: 0.82 }}
                  onClick={() => setPlaylistPickerTrack(current)}
                  title="В плейлист"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/[0.1] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            )}
          </div>

          {/* Центр: кнопки управления */}
          <div className="flex items-center gap-1.5">
            <motion.button
              whileHover={{ scale: 1.14 }}
              whileTap={{ scale: 0.84 }}
              onClick={toggleShuffle}
              title="Перемешать"
              className={`w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.1] cursor-pointer ${
                shuffle ? "text-[var(--accent)] bg-white/[0.06]" : "text-white/50 hover:text-white"
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.14, x: -2 }}
              whileTap={{ scale: 0.84 }}
              onClick={() => void prev()}
              title="Предыдущий"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] cursor-pointer"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.09 }}
              whileTap={{ scale: 0.88 }}
              onClick={togglePlay}
              disabled={!current}
              title={playing ? "Пауза" : "Играть"}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--accent)] text-white hover:brightness-110 disabled:opacity-40 cursor-pointer shadow-[0_6px_18px_-4px_color-mix(in_srgb,var(--accent)_55%,transparent)]"
            >
              <AnimatePresence mode="wait" initial={false}>
                {loadingTrack ? (
                  <motion.span key="load" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}>
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </motion.span>
                ) : playing ? (
                  <motion.span key="pause" initial={{ scale: 0.6, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.6, rotate: 25, opacity: 0 }} transition={{ duration: 0.14 }}>
                    <Pause className="w-4 h-4 fill-current" />
                  </motion.span>
                ) : (
                  <motion.span key="play" initial={{ scale: 0.6, rotate: 25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.6, rotate: -25, opacity: 0 }} transition={{ duration: 0.14 }}>
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.14, x: 2 }}
              whileTap={{ scale: 0.84 }}
              onClick={() => void next()}
              title="Следующий"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.1] cursor-pointer"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.14, rotate: 15 }}
              whileTap={{ scale: 0.84 }}
              onClick={cycleRepeat}
              title={`Повтор: ${repeat}`}
              className={`w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.1] cursor-pointer ${
                repeat !== "off" ? "text-[var(--accent)] bg-white/[0.06]" : "text-white/50 hover:text-white"
              }`}
            >
              {repeat === "one" ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
            </motion.button>
          </div>

          {/* Правый блок: громкость, эквалайзер, очередь, полный экран */}
          <div className="flex items-center justify-end gap-1.5">
            <motion.button
              whileHover={{ scale: 1.14 }}
              whileTap={{ scale: 0.84 }}
              onClick={toggleMute}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.1] cursor-pointer"
              title="Звук"
            >
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </motion.button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-20 accent-[var(--accent)] cursor-pointer"
            />
            <motion.button
              whileHover={{ scale: 1.14 }}
              whileTap={{ scale: 0.84 }}
              onClick={() => setEqOpen(!eqOpen)}
              title="10-полосный эквалайзер"
              className={`w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.1] cursor-pointer ${
                settings.eqEnabled || eqOpen ? "text-[var(--accent)] bg-white/[0.08]" : "text-white/55 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.14 }}
              whileTap={{ scale: 0.84 }}
              onClick={() => setQueueOpen(!queueOpen)}
              title="Очередь"
              className={`w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/[0.1] cursor-pointer ${
                queueOpen ? "text-[var(--accent)] bg-white/[0.08]" : "text-white/55 hover:text-white"
              }`}
            >
              <ListMusic className="w-4 h-4" />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.14 }}
              whileTap={{ scale: 0.84 }}
              onClick={() => setNowPlayingOpen(true)}
              title="Полноэкранный плеер"
              className="w-8 h-8 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.1] cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>

        {/* Линия прогресса с живым бегунком при наведении */}
        <div className="flex items-center gap-2.5 mt-1.5">
          <span className="w-9 text-[10.5px] text-white/45 tabular">{fmtSec(elapsed)}</span>
          <div
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              seekRatio(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
            }}
            className="flex-1 h-4 flex items-center cursor-pointer group relative"
          >
            <div className="w-full h-[3.5px] group-hover:h-[5.5px] transition-all duration-200 rounded-full bg-white/[0.14] relative">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150 relative"
              >
                <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3 h-3 rounded-full bg-white shadow-[0_0_10px_var(--accent)] scale-0 group-hover:scale-100 transition-transform duration-150" />
              </div>
            </div>
          </div>
          <span className="w-9 text-right text-[10.5px] text-white/45 tabular">
            {duration > 0 ? fmtSec(duration) : "0:00"}
          </span>
        </div>
      </motion.div>
    </div>
  );
}
