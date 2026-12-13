import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Compass,
  Disc3,
  Heart,
  Library,
  ListMusic,
  LogIn,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Search,
  Settings,
} from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { artwork, type Route } from "../types";

export function Sidebar() {
  const {
    route,
    navigate,
    settings,
    updateSettings,
    loggedIn,
    me,
    playing,
    myPlaylists,
    openLogin,
    setNowPlayingOpen,
    setStatsOpen,
    setSettingsOpen,
  } = useAppStore();

  const expanded = settings.labels;
  const isActive = (r: Route["name"], tab?: string) =>
    route.name === r && (!tab || (route.name === "library" && (route.tab ?? "likes") === tab));

  const navItems: Array<{ label: string; icon: React.ReactNode; active: boolean; onClick: () => void }> = [
    {
      label: "Главная",
      icon: <Compass className="w-[18px] h-[18px]" />,
      active: isActive("home"),
      onClick: () => navigate({ name: "home" }),
    },
    {
      label: "Лента",
      icon: <Radio className="w-[18px] h-[18px]" />,
      active: isActive("feed"),
      onClick: () => navigate({ name: "feed" }),
    },
    {
      label: "Поиск",
      icon: <Search className="w-[18px] h-[18px]" />,
      active: isActive("search"),
      onClick: () => navigate({ name: "search" }),
    },
    {
      label: "Лайки",
      icon: <Heart className="w-[18px] h-[18px]" />,
      active: isActive("library", "likes"),
      onClick: () => navigate({ name: "library", tab: "likes" }),
    },
    {
      label: "Библиотека",
      icon: <Library className="w-[18px] h-[18px]" />,
      active: route.name === "library" && route.tab !== "likes",
      onClick: () => navigate({ name: "library", tab: "playlists" }),
    },
  ];

  return (
    <aside
      style={{ width: expanded ? 216 : 60, transition: "width 260ms var(--ease-apple)" }}
      className="h-full shrink-0 flex flex-col border-r border-white/[0.08] bg-[rgba(14,14,18,var(--tint))] backdrop-blur-[var(--frost)] select-none z-20"
    >
      {/* Шапка панели */}
      <div className={`flex items-center h-[52px] px-2.5 border-b border-white/[0.06] ${expanded ? "justify-between" : "justify-center"}`}>
        {expanded && (
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => navigate({ name: "home" })}
            className="flex items-center gap-2.5 pl-1 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-white/[0.09] border border-white/[0.14] flex items-center justify-center">
              <span className={`eq-bars ${playing ? "" : "paused"}`}>
                <i />
                <i />
                <i />
              </span>
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-white">Волна</span>
          </motion.button>
        )}
        <button
          onClick={() => updateSettings({ labels: !expanded })}
          title={expanded ? "Свернуть меню" : "Развернуть меню"}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-white/45 hover:text-white hover:bg-white/[0.08] cursor-pointer"
        >
          {expanded ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
        </button>
      </div>

      {/* Основная навигация */}
      <nav className="flex flex-col gap-0.5 p-2">
        {navItems.map((it) => (
          <motion.button
            key={it.label}
            whileHover={{ x: expanded ? 3 : 0, scale: expanded ? 1 : 1.08 }}
            whileTap={{ scale: 0.95 }}
            onClick={it.onClick}
            title={it.label}
            className={`relative flex items-center h-9 rounded-[10px] border transition-colors cursor-pointer ${
              expanded ? "px-3 gap-3 justify-start" : "justify-center"
            } ${
              it.active
                ? "bg-gradient-to-r from-white/[0.11] to-white/[0.04] border-white/[0.15] text-white"
                : "border-transparent text-white/55 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            {it.active && (
              <motion.span
                layoutId="sidebar-active-bar"
                transition={{ type: "spring", stiffness: 440, damping: 34 }}
                className="absolute left-1 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[var(--accent)]"
              />
            )}
            <span className="shrink-0">{it.icon}</span>
            {expanded && <span className="text-[13px] font-medium truncate">{it.label}</span>}
          </motion.button>
        ))}
      </nav>

      {/* Плейлисты пользователя */}
      {expanded && loggedIn && (
        <div className="flex-1 min-h-0 overflow-y-auto px-2 pt-2 border-t border-white/[0.06]">
          <div className="px-2.5 pb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-white/35">
            <span>Плейлисты</span>
            <button
              onClick={() => navigate({ name: "library", tab: "playlists" })}
              title="Создать плейлист"
              className="w-5 h-5 rounded-md flex items-center justify-center text-white/45 hover:text-white hover:bg-white/[0.08] cursor-pointer text-sm leading-none"
            >
              +
            </button>
          </div>
          <div className="flex flex-col gap-0.5">
            <AnimatePresence initial={false}>
              {myPlaylists.slice(0, 14).map((pl) => {
                const isPending = typeof pl.id === "number" && pl.id < 0;
                const active = !isPending && route.name === "playlist" && route.id === pl.id;
                return (
                  <motion.button
                    key={pl.id}
                    layout="position"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: isPending ? 0.55 : 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.18 }}
                    disabled={isPending}
                    onClick={() => navigate({ name: "playlist", id: pl.id })}
                    className={`flex items-center gap-2.5 h-8 px-2.5 rounded-lg text-left text-[12.5px] transition-colors ${
                      isPending
                        ? "cursor-wait text-white/70"
                        : active
                          ? "bg-white/[0.1] text-white cursor-pointer"
                          : "text-white/55 hover:text-white hover:bg-white/[0.05] cursor-pointer"
                    }`}
                  >
                    <ListMusic className="w-3.5 h-3.5 shrink-0 opacity-65" />
                    <span className="truncate">{pl.title}</span>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}
      {(!expanded || !loggedIn || myPlaylists.length === 0) && <div className="flex-1" />}

      {/* Нижние инструменты и аккаунт */}
      <div className="p-2 border-t border-white/[0.06] flex flex-col gap-0.5">
        <button
          onClick={() => setNowPlayingOpen(true)}
          title="Сейчас играет"
          className={`flex items-center h-9 rounded-[10px] text-white/55 hover:text-white hover:bg-white/[0.05] cursor-pointer ${
            expanded ? "px-3 gap-3 justify-start" : "justify-center"
          }`}
        >
          <Disc3 className="w-[18px] h-[18px] shrink-0" />
          {expanded && <span className="text-[13px] font-medium">Сейчас играет</span>}
        </button>
        <button
          onClick={() => setStatsOpen(true)}
          title="Статистика"
          className={`flex items-center h-9 rounded-[10px] text-white/55 hover:text-white hover:bg-white/[0.05] cursor-pointer ${
            expanded ? "px-3 gap-3 justify-start" : "justify-center"
          }`}
        >
          <BarChart3 className="w-[18px] h-[18px] shrink-0" />
          {expanded && <span className="text-[13px] font-medium">Статистика</span>}
        </button>
        <button
          onClick={() => setSettingsOpen(true)}
          title="Настройки"
          className={`flex items-center h-9 rounded-[10px] text-white/55 hover:text-white hover:bg-white/[0.05] cursor-pointer ${
            expanded ? "px-3 gap-3 justify-start" : "justify-center"
          }`}
        >
          <Settings className="w-[18px] h-[18px] shrink-0" />
          {expanded && <span className="text-[13px] font-medium">Настройки</span>}
        </button>

        <div className="mt-1 pt-1.5 border-t border-white/[0.06]">
          {loggedIn && me ? (
            <button
              onClick={() => navigate({ name: "artist", id: me.id })}
              title={me.username}
              className={`w-full flex items-center h-10 rounded-[10px] hover:bg-white/[0.06] transition-colors cursor-pointer ${
                expanded ? "px-2 gap-2.5 justify-start" : "justify-center"
              }`}
            >
              <img
                src={artwork(me.avatar_url, null, "t200x200")}
                alt=""
                className="w-7 h-7 rounded-full object-cover bg-white/10 shrink-0"
              />
              {expanded && (
                <div className="min-w-0 text-left">
                  <div className="text-[12.5px] font-medium text-white truncate">{me.username}</div>
                  <div className="text-[10.5px] text-white/40 truncate">В аккаунте</div>
                </div>
              )}
            </button>
          ) : (
            <button
              onClick={openLogin}
              title="Войти в SoundCloud"
              className={`w-full flex items-center h-9 rounded-[10px] bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] border border-[color-mix(in_srgb,var(--accent)_40%,transparent)] text-white hover:bg-[color-mix(in_srgb,var(--accent)_28%,transparent)] transition-colors cursor-pointer ${
                expanded ? "px-3 gap-2.5 justify-start" : "justify-center"
              }`}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              {expanded && <span className="text-[12.5px] font-semibold">Войти в аккаунт</span>}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
