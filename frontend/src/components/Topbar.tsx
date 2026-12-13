import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../store/useAppStore";

export function Topbar() {
  const { route, navPos, navStack, goBack, goForward, navigate } = useAppStore();
  const [q, setQ] = useState(route.name === "search" ? route.query || "" : "");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = q.trim();
    navigate({ name: "search", query: trimmed });
  };

  return (
    <header className="h-[52px] shrink-0 flex items-center justify-between gap-4 px-5 border-b border-white/[0.08] bg-[rgba(12,12,16,var(--tint))] backdrop-blur-[var(--frost)] z-10">
      <div className="flex items-center gap-1.5">
        <motion.button
          whileHover={navPos > 0 ? { scale: 1.1, x: -2 } : undefined}
          whileTap={navPos > 0 ? { scale: 0.88 } : undefined}
          onClick={goBack}
          disabled={navPos <= 0}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer disabled:cursor-default"
          title="Назад"
        >
          <ChevronLeft className="w-4 h-4" />
        </motion.button>
        <motion.button
          whileHover={navPos < navStack.length - 1 ? { scale: 1.1, x: 2 } : undefined}
          whileTap={navPos < navStack.length - 1 ? { scale: 0.88 } : undefined}
          onClick={goForward}
          disabled={navPos >= navStack.length - 1}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 cursor-pointer disabled:cursor-default"
          title="Вперёд"
        >
          <ChevronRight className="w-4 h-4" />
        </motion.button>
      </div>

      <motion.form
        onSubmit={submit}
        animate={{ scale: focused ? 1.015 : 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
        className="relative flex-1 max-w-[460px]"
      >
        <Search
          className={`w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
            focused ? "text-[var(--accent)]" : "text-white/40"
          }`}
        />
        <input
          ref={inputRef}
          value={q}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Поиск треков, артистов, плейлистов… (Ctrl+K)"
          className="w-full h-8 pl-9 pr-8 rounded-full bg-white/[0.07] border border-white/[0.09] text-[13px] text-white placeholder:text-white/38 outline-none focus:bg-white/[0.11] focus:border-white/[0.22]"
        />
        <AnimatePresence>
          {q && (
            <motion.button
              type="button"
              initial={{ scale: 0.5, opacity: 0, rotate: -45 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.5, opacity: 0, rotate: 45 }}
              whileHover={{ scale: 1.15 }}
              whileTap={{ scale: 0.85 }}
              onClick={() => setQ("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </motion.button>
          )}
        </AnimatePresence>
      </motion.form>

      <div className="w-14" />
    </header>
  );
}
