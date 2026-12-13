import { AnimatePresence, motion } from "framer-motion";
import { Check, Info, Sparkles, XCircle } from "lucide-react";
import { useAppStore } from "../store/useAppStore";

export function ToastStack() {
  const { toasts } = useAppStore();

  return (
    <div className="pointer-events-none fixed top-[64px] left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.88, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, scale: 0.9, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 460, damping: 30 }}
            className="glass-surface px-3.5 py-2 rounded-full flex items-center gap-2 text-xs font-medium text-white shadow-2xl"
          >
            {t.tone === "error" ? (
              <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            ) : t.tone === "accent" ? (
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            ) : t.tone === "info" ? (
              <Info className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            ) : (
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span>{t.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
