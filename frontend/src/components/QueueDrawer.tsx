import { AnimatePresence, motion } from "framer-motion";
import { Trash2, X } from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtMs } from "../types";
import { CoverImage } from "./CoverImage";

export function QueueDrawer() {
  const { queueOpen, setQueueOpen, queue, queueIndex, playing, playTrack, removeFromQueue } = useAppStore();

  return (
    <AnimatePresence>
      {queueOpen && (
        <motion.aside
          initial={{ x: 340, opacity: 0, scale: 0.96 }}
          animate={{ x: 0, opacity: 1, scale: 1 }}
          exit={{ x: 340, opacity: 0, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 360, damping: 32 }}
          className="fixed top-[64px] right-4 bottom-[106px] w-[320px] rounded-[18px] glass-surface z-30 flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
            <div>
              <h3 className="text-[14px] font-semibold text-white">Очередь</h3>
              <p className="text-[11px] text-white/45">{queue.length} треков</p>
            </div>
            <motion.button
              whileHover={{ rotate: 90, scale: 1.1 }}
              whileTap={{ scale: 0.85 }}
              onClick={() => setQueueOpen(false)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-0.5">
            {queue.length === 0 ? (
              <div className="p-6 text-center text-xs text-white/40">Очередь пока пуста</div>
            ) : (
              <AnimatePresence initial={false}>
                {queue.map((t, i) => {
                  const active = i === queueIndex;
                  return (
                    <motion.div
                      key={`${t.id}-${i}`}
                      layout="position"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20, transition: { duration: 0.16 } }}
                      whileHover={{ x: 3 }}
                      transition={{ duration: 0.2 }}
                      onClick={() => void playTrack(t, queue)}
                      className={`group flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition-colors ${
                        active ? "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)]" : "hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="relative w-9 h-9 rounded-lg overflow-hidden bg-white/10 shrink-0">
                        <CoverImage src={artwork(t.artwork_url, t.user?.avatar_url, "t200x200")} />
                        {active && (
                          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                            <span className={`eq-bars ${playing ? "" : "paused"}`}>
                              <i />
                              <i />
                              <i />
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-medium truncate ${active ? "text-[var(--accent)]" : "text-white/90"}`}>
                          {t.title}
                        </div>
                        <div className="text-[11px] text-white/45 truncate">{t.user?.username}</div>
                      </div>
                      <span className="text-[10.5px] text-white/35 tabular">{fmtMs(t.duration)}</span>
                      {!active && (
                        <motion.button
                          whileHover={{ scale: 1.15 }}
                          whileTap={{ scale: 0.85 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFromQueue(i);
                          }}
                          className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-md flex items-center justify-center text-white/45 hover:text-rose-400 hover:bg-white/10 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </motion.button>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
