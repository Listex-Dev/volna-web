import { motion } from "framer-motion";
import { Heart, ListPlus, Pause, Play, Plus, Repeat2, Trash2 } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtMs, fmtNum, type ScTrack } from "../types";
import { CoverImage } from "./CoverImage";

interface Props {
  track: ScTrack;
  list?: ScTrack[];
  index?: number;
  onRemove?: () => void;
}

export function TrackRow({ track, list, index, onRemove }: Props) {
  const {
    current,
    playing,
    likedIds,
    repostedIds,
    playTrack,
    togglePlay,
    toggleLike,
    toggleRepost,
    enqueueNext,
    setPlaylistPickerTrack,
    navigate,
  } = useAppStore();

  const isCurrent = current?.id === track.id;
  const isPlaying = isCurrent && playing;
  const liked = likedIds.has(track.id);
  const reposted = repostedIds.has(track.id);
  const img = artwork(track.artwork_url, track.user?.avatar_url, "t200x200");

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.16 } }}
      whileHover={{ x: 3 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onDoubleClick={() => (isCurrent ? togglePlay() : void playTrack(track, list))}
      className={`group flex items-center gap-3 px-3 py-2 rounded-xl border transition-colors cursor-default ${
        isCurrent
          ? "bg-[color-mix(in_srgb,var(--accent)_13%,transparent)] border-[color-mix(in_srgb,var(--accent)_32%,transparent)]"
          : "border-transparent hover:bg-white/[0.055] hover:border-white/[0.08]"
      }`}
    >
      {index !== undefined && (
        <span className="w-6 flex justify-end text-xs text-white/35 tabular shrink-0">
          {isCurrent ? (
            <span className={`eq-bars ${isPlaying ? "" : "paused"}`}>
              <i />
              <i />
              <i />
            </span>
          ) : (
            index + 1
          )}
        </span>
      )}

      <motion.button
        whileTap={{ scale: 0.93 }}
        onClick={() => (isCurrent ? togglePlay() : void playTrack(track, list))}
        className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-white/10 cursor-pointer"
        title={isPlaying ? "Пауза" : "Играть"}
      >
        <CoverImage src={img} fallback={track.user?.avatar_url} />
        <div
          className={`absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity ${
            isCurrent ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 text-white fill-white" />
          ) : (
            <Play className="w-4 h-4 text-white fill-white ml-0.5" />
          )}
        </div>
      </motion.button>

      <div className="min-w-0 flex-1">
        <button
          onClick={() => navigate({ name: "track", id: track.id })}
          className={`block max-w-full truncate text-left text-[13.5px] font-medium hover:underline cursor-pointer ${
            isCurrent ? "text-[var(--accent)]" : "text-white/92"
          }`}
        >
          {track.title}
        </button>
        <div className="flex items-center gap-2 text-xs text-white/50 truncate">
          <button
            onClick={() => navigate({ name: "artist", id: track.user.id })}
            className="hover:text-white/90 hover:underline truncate cursor-pointer"
          >
            {track.user?.username}
          </button>
          {track.genre && <span className="text-white/25">·</span>}
          {track.genre && <span className="truncate text-white/40">{track.genre}</span>}
        </div>
      </div>

      <div className="hidden md:flex items-center gap-1 text-[11px] text-white/35 tabular mr-2">
        {track.playback_count ? <span>▶ {fmtNum(track.playback_count)}</span> : null}
      </div>

      <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
        <motion.button
          whileTap={{ scale: 0.78 }}
          animate={liked ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={{ duration: 0.25 }}
          onClick={() => void toggleLike(track)}
          title="Лайк"
          className={`w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer ${
            liked ? "text-[var(--accent)]" : "text-white/55 hover:text-white"
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${liked ? "fill-current" : ""}`} />
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={() => void toggleRepost(track)}
          title="Репост"
          className={`w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer ${
            reposted ? "text-[var(--accent)]" : "text-white/55 hover:text-white"
          }`}
        >
          <Repeat2 className="w-3.5 h-3.5" />
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={() => enqueueNext(track)}
          title="Играть следующим"
          className="w-7 h-7 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <ListPlus className="w-3.5 h-3.5" />
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={() => setPlaylistPickerTrack(track)}
          title="Добавить в плейлист"
          className="w-7 h-7 rounded-full flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </motion.button>
        {onRemove && (
          <motion.button
            whileTap={{ scale: 0.85 }}
            onClick={onRemove}
            title="Убрать из плейлиста"
            className="w-7 h-7 rounded-full flex items-center justify-center text-white/45 hover:text-red-400 hover:bg-red-500/15 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </motion.button>
        )}
      </div>

      <span className="w-10 text-right text-xs text-white/45 tabular shrink-0">
        {fmtMs(track.duration)}
      </span>
    </motion.div>
  );
}
