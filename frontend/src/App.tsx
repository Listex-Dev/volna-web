import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useEffect } from "react";
import { EqualizerModal } from "./components/EqualizerModal";
import { AuthModal, EditPlaylistModal, PlaylistPickerModal, SettingsModal, StatsModal } from "./components/Modals";
import { NowPlayingBar } from "./components/NowPlayingBar";
import { NowPlayingView } from "./components/NowPlayingView";
import { QueueDrawer } from "./components/QueueDrawer";
import { Sidebar } from "./components/Sidebar";
import { ToastStack } from "./components/ToastStack";
import { Topbar } from "./components/Topbar";
import { ArtistPage } from "./pages/ArtistPage";
import { FeedPage } from "./pages/FeedPage";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { PlaylistPage } from "./pages/PlaylistPage";
import { SearchPage } from "./pages/SearchPage";
import { TrackPage } from "./pages/TrackPage";
import { initRuntimeBridge, useAppStore } from "./store/useAppStore";
import { artwork } from "./types";

export function App() {
  const { route, current, settings, miniMode, playing, togglePlay, next, prev } = useAppStore();

  useEffect(() => {
    initRuntimeBridge();
  }, []);

  const bgArt = settings.bg === "art" && current ? artwork(current.artwork_url, current.user?.avatar_url, "t500x500") : "";

  if (miniMode) {
    return (
      <div className="w-full h-full bg-[#121216] flex items-center gap-3 px-3 select-none">
        {current && (
          <img
            src={artwork(current.artwork_url, current.user?.avatar_url, "t200x200")}
            alt=""
            className="w-11 h-11 rounded-lg object-cover bg-white/10 shrink-0"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-white truncate">{current?.title || "Волна"}</div>
          <div className="text-[11px] text-white/50 truncate">{current?.user?.username || "Нет трека"}</div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => void prev()} className="w-7 h-7 rounded-full flex items-center justify-center text-white/75 hover:bg-white/10 cursor-pointer">
            <SkipBack className="w-3.5 h-3.5 fill-current" />
          </button>
          <button onClick={togglePlay} className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--accent)] text-white cursor-pointer">
            {playing ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
          </button>
          <button onClick={() => void next()} className="w-7 h-7 rounded-full flex items-center justify-center text-white/75 hover:bg-white/10 cursor-pointer">
            <SkipForward className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{ "--dock-offset": `${settings.labels ? 216 : 60}px` } as React.CSSProperties}
      className="relative w-full h-full flex overflow-hidden bg-[#08080a]"
    >
      {/* Спокойный живой фон из обложки трека */}
      {bgArt && (
        <div
          style={{
            backgroundImage: `url("${bgArt}")`,
            filter: `blur(${settings.bgBlur}px) saturate(1.25) brightness(${Math.max(0.15, 1 - settings.dim / 100)})`,
          }}
          className="fixed -inset-20 z-0 bg-cover bg-center transition-all duration-700 pointer-events-none"
        />
      )}
      <div className="fixed inset-0 z-0 bg-[#08080a]/55 pointer-events-none" />

      <Sidebar />

      <div className="relative z-10 flex-1 min-w-0 flex flex-col h-full">
        <Topbar />
        <main className="flex-1 min-h-0 overflow-y-auto pb-28">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${route.name}-${"id" in route ? route.id : "tab" in route ? route.tab : "query" in route ? route.query : ""}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {route.name === "home" && <HomePage />}
              {route.name === "feed" && <FeedPage />}
              {route.name === "search" && <SearchPage query={route.query || ""} />}
              {route.name === "library" && <LibraryPage initialTab={route.tab} />}
              {route.name === "artist" && <ArtistPage id={route.id} />}
              {route.name === "playlist" && <PlaylistPage id={route.id} />}
              {route.name === "track" && <TrackPage id={route.id} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <NowPlayingBar />
      <QueueDrawer />
      <NowPlayingView />
      <SettingsModal />
      <StatsModal />
      <EqualizerModal />
      <AuthModal />
      <PlaylistPickerModal />
      <EditPlaylistModal />
      <ToastStack />
    </div>
  );
}
