import { AnimatePresence, motion } from "framer-motion";
import { Disc3, ExternalLink, Globe, Layers, Lock, Palette, Plus, Sliders, Trash2, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAppStore } from "../store/useAppStore";

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={() => onChange(!checked)}
      className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
        checked ? "bg-[#30d158]" : "bg-white/[0.16]"
      }`}
    >
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className={`w-5 h-5 rounded-full bg-white shadow ${checked ? "ml-auto" : "mr-auto"}`}
      />
    </motion.button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 min-h-[44px] border-b border-white/[0.07] last:border-b-0">
      <span className="text-[13px] text-white/90">{label}</span>
      <div>{children}</div>
    </div>
  );
}

export function SettingsModal() {
  const { settingsOpen, setSettingsOpen, settings, updateSettings, resetSettings, openLogin, logout, loggedIn, me } =
    useAppStore();
  const [tab, setTab] = useState<"look" | "island" | "overlay" | "play" | "account">("look");

  const tabs = [
    ["look", "Внешний вид", <Palette className="w-4 h-4" />],
    ["island", "Dynamic Island", <Disc3 className="w-4 h-4" />],
    ["overlay", "Оверлей и окно", <Layers className="w-4 h-4" />],
    ["play", "Воспроизведение", <Sliders className="w-4 h-4" />],
    ["account", "Discord и аккаунт", <User className="w-4 h-4" />],
  ] as const;

  return (
    <AnimatePresence>
      {settingsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSettingsOpen(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.96, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[740px] h-[520px] rounded-[20px] glass-surface flex overflow-hidden"
          >
            <aside className="w-[206px] p-3 bg-black/25 border-r border-white/[0.08] flex flex-col gap-1">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/38">
                Настройки
              </div>
              {tabs.map(([id, label, icon]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`relative flex items-center gap-2.5 h-9 px-3 rounded-[10px] text-[13px] font-medium border cursor-pointer ${
                    tab === id
                      ? "bg-white/[0.11] border-white/[0.14] text-white"
                      : "border-transparent text-white/60 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  {tab === id && (
                    <motion.span
                      layoutId="settings-tab-bar"
                      transition={{ type: "spring", stiffness: 450, damping: 34 }}
                      className="absolute left-1 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[var(--accent)]"
                    />
                  )}
                  {icon}
                  <span>{label}</span>
                </button>
              ))}
              <button
                onClick={resetSettings}
                className="mt-auto h-8 rounded-lg text-xs text-white/45 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                Сбросить вид
              </button>
              <button
                onClick={() => setSettingsOpen(false)}
                className="h-9 rounded-xl bg-white text-[#0e0e12] text-xs font-semibold hover:bg-white/90 cursor-pointer"
              >
                Готово
              </button>
            </aside>

            <main className="flex-1 overflow-y-auto p-6">
              {tab === "look" && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Внешний вид (Liquid Glass)</h3>
                  <div className="rounded-[14px] bg-white/[0.04] border border-white/[0.08] px-4">
                    <Row label="Живой фон из обложки трека">
                      <Toggle checked={settings.bg === "art"} onChange={(v) => updateSettings({ bg: v ? "art" : "none" })} />
                    </Row>
                    <Row label="Цвет акцента">
                      <input
                        type="color"
                        value={settings.accent}
                        onChange={(e) => updateSettings({ accent: e.target.value })}
                        className="w-9 h-7 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                      />
                    </Row>
                    <Row label={`Размытие стекла (${settings.frost}px)`}>
                      <input
                        type="range"
                        min={12}
                        max={60}
                        value={settings.frost}
                        onChange={(e) => updateSettings({ frost: Number(e.target.value) })}
                        className="w-40 accent-[var(--accent)]"
                      />
                    </Row>
                    <Row label={`Плотность стекла (${settings.tint}%)`}>
                      <input
                        type="range"
                        min={30}
                        max={92}
                        value={settings.tint}
                        onChange={(e) => updateSettings({ tint: Number(e.target.value) })}
                        className="w-40 accent-[var(--accent)]"
                      />
                    </Row>
                    <Row label={`Затемнение фона (${settings.dim}%)`}>
                      <input
                        type="range"
                        min={20}
                        max={85}
                        value={settings.dim}
                        onChange={(e) => updateSettings({ dim: Number(e.target.value) })}
                        className="w-40 accent-[var(--accent)]"
                      />
                    </Row>
                  </div>
                </div>
              )}

              {tab === "island" && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Dynamic Island (iOS)</h3>
                  <div className="rounded-[14px] bg-white/[0.04] border border-white/[0.08] px-4">
                    <Row label="Включить Dynamic Island поверх всех окон">
                      <Toggle checked={settings.island} onChange={(v) => updateSettings({ island: v })} />
                    </Row>
                    <Row label="Стиль крепления">
                      <select
                        value={settings.islandDock}
                        onChange={(e) => updateSettings({ islandDock: e.target.value as "float" | "dock" })}
                        className="h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/[0.12] text-xs text-white"
                      >
                        <option value="float" className="bg-[#18181c]">Парящий (iPhone)</option>
                        <option value="dock" className="bg-[#18181c]">К верхнему краю (Notch)</option>
                      </select>
                    </Row>
                    <Row label="Часы в компактной пилюле">
                      <Toggle checked={settings.islandClock} onChange={(v) => updateSettings({ islandClock: v })} />
                    </Row>
                    <Row label="Раскрывать при наведении курсора">
                      <Toggle checked={settings.islandHover} onChange={(v) => updateSettings({ islandHover: v })} />
                    </Row>
                    <Row label="Размер острова">
                      <select
                        value={settings.islandScale}
                        onChange={(e) => updateSettings({ islandScale: Number(e.target.value) })}
                        className="h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/[0.12] text-xs text-white"
                      >
                        {[0.85, 1, 1.15, 1.25].map((s) => (
                          <option key={s} value={s} className="bg-[#18181c]">{Math.round(s * 100)}%</option>
                        ))}
                      </select>
                    </Row>
                    <Row label="Показывать только во время игры">
                      <Toggle checked={settings.islandOnlyPlaying} onChange={(v) => updateSettings({ islandOnlyPlaying: v })} />
                    </Row>
                  </div>
                  <p className="text-xs text-white/45 mt-3">
                    Глобальное сочетание <b>Ctrl+Alt+O</b> раскрывает или сворачивает остров поверх любых приложений Windows.
                  </p>
                </div>
              )}

              {tab === "overlay" && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Оверлей и окно</h3>
                  <div className="rounded-[14px] bg-white/[0.04] border border-white/[0.08] px-4">
                    <Row label="Уведомление при смене трека">
                      <Toggle checked={settings.popup} onChange={(v) => updateSettings({ popup: v })} />
                    </Row>
                    <Row label="Сворачивать в трей при закрытии">
                      <Toggle checked={settings.tray} onChange={(v) => updateSettings({ tray: v })} />
                    </Row>
                    <Row label="Поверх всех окон">
                      <Toggle checked={settings.top} onChange={(v) => updateSettings({ top: v })} />
                    </Row>
                    <Row label="Масштаб окна">
                      <select
                        value={settings.zoom}
                        onChange={(e) => updateSettings({ zoom: Number(e.target.value) })}
                        className="h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/[0.12] text-xs text-white"
                      >
                        {[0.85, 0.9, 1, 1.1, 1.2].map((z) => (
                          <option key={z} value={z} className="bg-[#18181c]">{Math.round(z * 100)}%</option>
                        ))}
                      </select>
                    </Row>
                  </div>
                </div>
              )}

              {tab === "play" && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Воспроизведение</h3>
                  <div className="rounded-[14px] bg-white/[0.04] border border-white/[0.08] px-4">
                    <Row label="Реклама SoundCloud">
                      <span className="text-xs text-emerald-400 font-medium">Отключена (прямой API)</span>
                    </Row>
                    <Row label="Пропускать (слова через запятую)">
                      <input
                        value={settings.block}
                        onChange={(e) => updateSettings({ block: e.target.value })}
                        placeholder="артист, слово"
                        className="w-44 h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/[0.12] text-xs text-white"
                      />
                    </Row>
                    <Row label="Пропускать длиннее">
                      <select
                        value={settings.maxMin}
                        onChange={(e) => updateSettings({ maxMin: Number(e.target.value) })}
                        className="h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/[0.12] text-xs text-white"
                      >
                        <option value={0} className="bg-[#18181c]">Выкл</option>
                        <option value={6} className="bg-[#18181c]">6 мин</option>
                        <option value={10} className="bg-[#18181c]">10 мин</option>
                        <option value={20} className="bg-[#18181c]">20 мин</option>
                      </select>
                    </Row>
                  </div>
                </div>
              )}

              {tab === "account" && (
                <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Discord и аккаунт</h3>
                  <div className="rounded-[14px] bg-white/[0.04] border border-white/[0.08] px-4 mb-4">
                    <Row label="Статус «Слушает» в Discord">
                      <Toggle checked={settings.discord} onChange={(v) => updateSettings({ discord: v })} />
                    </Row>
                    <Row label="Свой Application ID (необязательно)">
                      <input
                        value={settings.discordId}
                        onChange={(e) => updateSettings({ discordId: e.target.value })}
                        placeholder="По умолчанию встроен"
                        className="w-44 h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/[0.12] text-xs text-white placeholder:text-white/35"
                      />
                    </Row>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => {
                        setSettingsOpen(false);
                        openLogin();
                      }}
                      className="h-9 px-4 rounded-full bg-white text-[#0e0e12] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{loggedIn ? `Сменить аккаунт (${me?.username})` : "Войти через браузер"}</span>
                    </button>
                    {loggedIn && (
                      <button
                        onClick={logout}
                        className="h-9 px-4 rounded-full bg-white/[0.08] border border-white/[0.14] text-xs text-white hover:bg-white/[0.14] cursor-pointer"
                      >
                        Выйти
                      </button>
                    )}
                  </div>
                </div>
              )}
            </main>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AuthModal() {
  const { authModalOpen, authPort, authError, closeAuth, openLogin, submitToken } = useAppStore();
  const [tok, setTok] = useState("");

  return (
    <AnimatePresence>
      {authModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeAuth}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.93, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-[20px] glass-surface p-6"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-white">Вход через обычный браузер</h2>
              <button onClick={closeAuth} className="text-white/50 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-white/65 leading-relaxed">
              Страница входа открыта в вашем браузере (<code className="text-white/90">127.0.0.1:{authPort}</code>).
              Войдите в SoundCloud и нажмите на панели закладок кнопку <b>«Вернуться в Волну»</b> — сессия передастся автоматически.
            </p>
            <div className="flex gap-2 mt-4">
              <button
                onClick={openLogin}
                className="h-9 px-4 rounded-full bg-white text-[#0e0e12] text-xs font-semibold cursor-pointer"
              >
                Открыть браузер ещё раз
              </button>
              <button
                onClick={closeAuth}
                className="h-9 px-4 rounded-full bg-white/[0.1] border border-white/[0.14] text-xs text-white cursor-pointer"
              >
                Закрыть
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.08]">
              <div className="text-xs text-white/60 mb-2">
                Резервный вход (если кука <code>HttpOnly</code>): вставьте <code>oauth_token</code> вручную:
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (tok.trim()) submitToken(tok.trim());
                }}
                className="flex gap-2"
              >
                <input
                  type="password"
                  value={tok}
                  onChange={(e) => setTok(e.target.value)}
                  placeholder="Вставьте oauth_token…"
                  className="flex-1 h-9 px-3 rounded-xl bg-black/35 border border-white/[0.14] text-xs text-white font-mono outline-none"
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  Войти
                </button>
              </form>
              {authError && <div className="text-xs text-rose-400 mt-2">{authError}</div>}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function StatsModal() {
  const { statsOpen, setStatsOpen, stats } = useAppStore();

  const dayKey = (ago: number) => {
    const d = new Date();
    d.setDate(d.getDate() - ago);
    return d.toLocaleDateString("sv");
  };
  const clock = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(1)} ч` : `${Math.round(s / 60)} мин`);
  const week = [6, 5, 4, 3, 2, 1, 0].map((ago) => [dayKey(ago), stats.days[dayKey(ago)] || 0] as const);
  const max = Math.max(1, ...week.map((d) => d[1]));
  const topArtists = Object.entries(stats.artists).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topTracks = Object.entries(stats.tracks).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <AnimatePresence>
      {statsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setStatsOpen(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.93, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[82vh] overflow-y-auto rounded-[20px] glass-surface p-6"
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-white">Статистика прослушиваний</h2>
              <button onClick={() => setStatsOpen(false)} className="text-white/50 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-white/60 tabular">
              Сегодня: {clock(week[6][1])} · За 7 дней: {clock(week.reduce((a, d) => a + d[1], 0))}
            </p>
            <div className="h-28 flex items-end gap-2.5 bg-white/[0.04] border border-white/[0.08] rounded-2xl p-3 my-4">
              {week.map(([day, sec], idx) => (
                <div key={day} className="flex-1 flex flex-col items-center gap-1" title={clock(sec)}>
                  <motion.div
                    initial={{ height: 4 }}
                    animate={{ height: Math.max(4, Math.round((sec / max) * 76)) }}
                    transition={{ type: "spring", stiffness: 280, damping: 24, delay: idx * 0.04 }}
                    className="w-full rounded-md bg-[var(--accent)]"
                  />
                  <span className="text-[10px] text-white/45 tabular">{day.slice(8)}</span>
                </div>
              ))}
            </div>

            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45 mt-4 mb-2">Топ артистов</h3>
            {topArtists.map(([k, v], i) => (
              <div key={k} className="flex justify-between text-xs py-1 text-white/85">
                <span className="truncate">{i + 1}. {k}</span>
                <span className="text-white/45 tabular">{clock(v)}</span>
              </div>
            ))}

            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/45 mt-4 mb-2">Топ треков</h3>
            {topTracks.map(([k, v], i) => (
              <div key={k} className="flex justify-between text-xs py-1 text-white/85">
                <span className="truncate">{i + 1}. {k}</span>
                <span className="text-white/45 tabular">{clock(v)}</span>
              </div>
            ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PlaylistPickerModal() {
  const { playlistPickerTrack, setPlaylistPickerTrack, myPlaylists, addToPlaylist, createPlaylist, loggedIn, openLogin } =
    useAppStore();
  const [title, setTitle] = useState("");

  return (
    <AnimatePresence>
      {playlistPickerTrack && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setPlaylistPickerTrack(null)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.94, y: 10, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 8, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] rounded-[20px] glass-surface p-5"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white truncate">Добавить в плейлист</h3>
              <button onClick={() => setPlaylistPickerTrack(null)} className="text-white/50 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!loggedIn ? (
              <button
                onClick={() => {
                  setPlaylistPickerTrack(null);
                  openLogin();
                }}
                className="w-full h-9 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                Войти в аккаунт
              </button>
            ) : (
              <>
                <div className="flex flex-col gap-1 max-h-56 overflow-y-auto mb-3">
                  {myPlaylists.map((pl) => (
                    <motion.button
                      key={pl.id}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => void addToPlaylist(pl.id, playlistPickerTrack.id)}
                      className="flex items-center justify-between px-3 py-2 rounded-xl text-xs text-white/85 hover:bg-white/[0.08] cursor-pointer text-left"
                    >
                      <span className="truncate">{pl.title}</span>
                      <span className="text-white/40">{pl.track_count ?? 0}</span>
                    </motion.button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = title.trim();
                    if (!name) return;
                    setTitle("");
                    void createPlaylist(name, playlistPickerTrack.id);
                  }}
                  className="flex gap-2 pt-2 border-t border-white/[0.08]"
                >
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Новый плейлист…"
                    className="flex-1 h-8 px-3 rounded-lg bg-white/[0.07] border border-white/[0.12] text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="h-8 px-3 rounded-lg bg-white text-[#0e0e12] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Создать</span>
                  </button>
                </form>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function EditPlaylistModal() {
  const { editingPlaylist, setEditingPlaylist, updatePlaylist, deletePlaylist } = useAppStore();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sharing, setSharing] = useState<"public" | "private">("private");
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (editingPlaylist) {
      setTitle(editingPlaylist.title || "");
      setDescription(editingPlaylist.description || "");
      setSharing(editingPlaylist.sharing === "public" ? "public" : "private");
      setConfirmDel(false);
    }
  }, [editingPlaylist]);

  return (
    <AnimatePresence>
      {editingPlaylist && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setEditingPlaylist(null)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.94, y: 10, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 8, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-[20px] glass-surface p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Редактировать плейлист</h3>
              <button onClick={() => setEditingPlaylist(null)} className="text-white/50 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!title.trim()) return;
                void updatePlaylist(editingPlaylist.id, {
                  title: title.trim(),
                  description: description.trim(),
                  sharing,
                });
              }}
              className="flex flex-col gap-3"
            >
              <div>
                <label className="block text-[11px] text-white/45 mb-1">Название</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-white/[0.07] border border-white/[0.12] text-xs text-white outline-none focus:border-white/30"
                />
              </div>

              <div>
                <label className="block text-[11px] text-white/45 mb-1">Описание</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Добавьте описание…"
                  className="w-full p-3 rounded-xl bg-white/[0.07] border border-white/[0.12] text-xs text-white placeholder:text-white/30 outline-none focus:border-white/30 resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-white/45 mb-1">Доступ</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["private", "Приватный", <Lock className="w-3.5 h-3.5" />],
                      ["public", "Публичный", <Globe className="w-3.5 h-3.5" />],
                    ] as const
                  ).map(([val, label, icon]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSharing(val)}
                      className={`h-9 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        sharing === val
                          ? "bg-white/[0.14] border-white/25 text-white"
                          : "bg-white/[0.04] border-white/[0.08] text-white/55 hover:text-white"
                      }`}
                    >
                      {icon}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
                {!confirmDel ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDel(true)}
                    className="h-9 px-3 rounded-xl text-xs text-red-400/85 hover:text-red-300 hover:bg-red-500/10 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Удалить</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void deletePlaylist(editingPlaylist.id)}
                      className="h-8 px-3 rounded-lg bg-red-500 text-white text-xs font-semibold hover:bg-red-600 cursor-pointer"
                    >
                      Удалить точно
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDel(false)}
                      className="h-8 px-2 text-xs text-white/55 hover:text-white cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                )}

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  className="h-9 px-5 rounded-xl bg-white text-[#0e0e12] text-xs font-semibold hover:bg-white/90 cursor-pointer"
                >
                  Сохранить
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
