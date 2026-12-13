import { create } from "zustand";
import { resolveBridgeWrite, scApi } from "../api/soundcloud";
import { audioEngine } from "../audio/engine";
import {
  artwork,
  type AppSettings,
  type Route,
  type ScPlaylist,
  type ScTrack,
  type ScUser,
} from "../types";

export const defaultSettings: AppSettings = {
  accent: "#ff5500",
  frost: 36,
  tint: 72,
  radius: 14,
  bg: "art",
  bgBlur: 52,
  dim: 54,
  labels: true,
  tray: true,
  top: false,
  zoom: 1,
  popup: true,
  side: "right",
  corner: "top",
  seconds: 4,
  island: true,
  islandDock: "float",
  islandClock: true,
  islandHover: true,
  islandScale: 1,
  islandOnlyPlaying: false,
  discord: true,
  discordId: "",
  block: "",
  maxMin: 0,
  eqEnabled: false,
  eqPreset: "flat",
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};

function loadSettings(): AppSettings {
  try {
    return { ...defaultSettings, ...JSON.parse(localStorage.getItem("volna-settings-v2") || "{}") };
  } catch {
    return { ...defaultSettings };
  }
}

export function postIpc(msg: Record<string, unknown>) {
  try {
    (window as unknown as { ipc?: { postMessage: (s: string) => void } }).ipc?.postMessage(
      JSON.stringify(msg)
    );
  } catch {}
}

type Stats = { days: Record<string, number>; artists: Record<string, number>; tracks: Record<string, number> };

function loadStats(): Stats {
  try {
    return { days: {}, artists: {}, tracks: {}, ...JSON.parse(localStorage.getItem("volna-stats") || "{}") };
  } catch {
    return { days: {}, artists: {}, tracks: {} };
  }
}

function loadHistory(): ScTrack[] {
  try {
    return JSON.parse(localStorage.getItem("volna-history-v2") || "[]");
  } catch {
    return [];
  }
}

const dayKey = (ago = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return d.toLocaleDateString("sv");
};

interface AppState {
  // Навигация
  route: Route;
  navStack: Route[];
  navPos: number;
  navigate: (r: Route) => void;
  goBack: () => void;
  goForward: () => void;

  // Аккаунт и социалка SoundCloud
  loggedIn: boolean;
  me: ScUser | null;
  likedIds: Set<number>;
  likedTracks: ScTrack[];
  likedNextHref: string | null;
  likesLoading: boolean;
  repostedIds: Set<number>;
  followingIds: Set<number>;
  followingUsers: ScUser[];
  myPlaylists: ScPlaylist[];
  playlistVersion: number;
  authModalOpen: boolean;
  authPort: number;
  authError: string;
  initSession: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  loadMoreLikes: () => Promise<void>;
  openLogin: () => void;
  closeAuth: () => void;
  submitToken: (tok: string) => void;
  logout: () => void;
  toggleLike: (track: ScTrack) => Promise<void>;
  toggleRepost: (track: ScTrack) => Promise<void>;
  toggleFollow: (userId: number, user?: ScUser) => Promise<void>;
  addToPlaylist: (playlistId: number | string, trackId: number) => Promise<void>;
  removeFromPlaylist: (playlistId: number | string, trackId: number) => Promise<void>;
  createPlaylist: (
    title: string,
    trackId?: number,
    sharing?: "public" | "private",
    description?: string
  ) => Promise<ScPlaylist | null>;
  updatePlaylist: (
    playlistId: number | string,
    patch: { title?: string; description?: string; sharing?: "public" | "private" }
  ) => Promise<ScPlaylist | null>;
  deletePlaylist: (playlistId: number | string) => Promise<boolean>;

  // Плеер и очередь
  current: ScTrack | null;
  queue: ScTrack[];
  queueIndex: number;
  playing: boolean;
  currentIsDrm: boolean;
  loadingTrack: boolean;
  playerError: string;
  elapsed: number;
  duration: number;
  volume: number;
  muted: boolean;
  repeat: "off" | "all" | "one";
  shuffle: boolean;
  history: ScTrack[];
  stats: Stats;

  playTrack: (track: ScTrack, list?: ScTrack[]) => Promise<void>;
  enqueueNext: (track: ScTrack) => void;
  removeFromQueue: (index: number) => void;
  togglePlay: () => void;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  seek: (sec: number) => void;
  seekRatio: (ratio: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;

  // Модалки и панели
  queueOpen: boolean;
  nowPlayingOpen: boolean;
  settingsOpen: boolean;
  statsOpen: boolean;
  eqOpen: boolean;
  miniMode: boolean;
  playlistPickerTrack: ScTrack | null;
  editingPlaylist: ScPlaylist | null;
  toasts: Array<{ id: number; text: string; tone?: "ok" | "accent" | "info" | "error" }>;
  notify: (text: string, tone?: "ok" | "accent" | "info" | "error") => void;
  setQueueOpen: (v: boolean) => void;
  setNowPlayingOpen: (v: boolean) => void;
  setSettingsOpen: (v: boolean) => void;
  setStatsOpen: (v: boolean) => void;
  setEqOpen: (v: boolean) => void;
  setPlaylistPickerTrack: (t: ScTrack | null) => void;
  setEditingPlaylist: (pl: ScPlaylist | null) => void;

  // Настройки
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  syncNative: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  route: { name: "home" },
  navStack: [{ name: "home" }],
  navPos: 0,
  navigate: (r) => {
    const { navStack, navPos } = get();
    const nextStack = [...navStack.slice(0, navPos + 1), r].slice(-40);
    set({ route: r, navStack: nextStack, navPos: nextStack.length - 1 });
  },
  goBack: () => {
    const { navStack, navPos } = get();
    if (navPos > 0) set({ navPos: navPos - 1, route: navStack[navPos - 1] });
  },
  goForward: () => {
    const { navStack, navPos } = get();
    if (navPos < navStack.length - 1) set({ navPos: navPos + 1, route: navStack[navPos + 1] });
  },

  loggedIn: false,
  me: null,
  likedIds: new Set<number>(),
  likedTracks: [],
  likedNextHref: null,
  likesLoading: false,
  repostedIds: new Set<number>(),
  followingIds: new Set<number>(),
  followingUsers: [],
  myPlaylists: [],
  playlistVersion: 0,
  authModalOpen: false,
  authPort: 45821,
  authError: "",

  initSession: async () => {
    try {
      const { loggedIn } = await scApi.getSession();
      if (!loggedIn) {
        set({
          loggedIn: false,
          me: null,
          likedIds: new Set(),
          likedTracks: [],
          likedNextHref: null,
          followingIds: new Set(),
          followingUsers: [],
          myPlaylists: [],
        });
        return;
      }
      const me = await scApi.getMe();
      set({ loggedIn: true, me, authModalOpen: false, authError: "" });
      await get().refreshLibrary();
    } catch {
      set({ loggedIn: false, me: null });
    }
  },

  refreshLibrary: async () => {
    const { me } = get();
    if (!me) return;
    const [likes, pls, fol] = await Promise.all([
      scApi.getLikedTracks(me.id).catch(() => null),
      scApi.getMyPlaylists().catch(() => null),
      scApi.getFollowings(me.id).catch(() => null),
    ]);
    set((s) => ({
      ...(likes
        ? {
            likedTracks: likes.tracks,
            likedNextHref: likes.nextHref,
            likedIds: new Set(likes.tracks.map((t) => t.id)),
          }
        : {}),
      ...(pls ? { myPlaylists: pls } : {}),
      ...(fol ? { followingUsers: fol, followingIds: new Set(fol.map((u) => u.id)) } : {}),
      playlistVersion: s.playlistVersion + 1,
    }));
  },

  loadMoreLikes: async () => {
    const { me, likedNextHref, likesLoading } = get();
    if (!me || !likedNextHref || likesLoading) return;
    set({ likesLoading: true });
    try {
      const r = await scApi.getLikedTracks(me.id, likedNextHref);
      set((s) => {
        const merged = [...s.likedTracks, ...r.tracks.filter((t) => !s.likedTracks.some((x) => x.id === t.id))];
        return {
          likedTracks: merged,
          likedNextHref: r.nextHref,
          likedIds: new Set(merged.map((t) => t.id)),
        };
      });
    } finally {
      set({ likesLoading: false });
    }
  },

  openLogin: () => {
    set({ authModalOpen: true, authError: "" });
    postIpc({ type: "login" });
  },
  closeAuth: () => set({ authModalOpen: false, authError: "" }),
  submitToken: (tok) => postIpc({ type: "token", token: tok }),
  logout: () => postIpc({ type: "logout" }),

  toggleLike: async (track) => {
    const { me, likedIds, likedTracks, openLogin } = get();
    if (!me) return openLogin();
    const nextIds = new Set(likedIds);
    const willLike = !nextIds.has(track.id);
    if (willLike) nextIds.add(track.id);
    else nextIds.delete(track.id);
    const nextTracks = willLike
      ? [track, ...likedTracks.filter((t) => t.id !== track.id)]
      : likedTracks.filter((t) => t.id !== track.id);
    set({ likedIds: nextIds, likedTracks: nextTracks });
    get().notify(willLike ? "Добавлено в лайки" : "Убрано из лайков", willLike ? "accent" : "info");
    get().syncNative();
    try {
      await scApi.likeTrack(me.id, track.id, willLike);
    } catch {
      set({ likedIds, likedTracks });
      get().notify("Не удалось обновить лайк", "error");
      get().syncNative();
    }
  },

  toggleRepost: async (track) => {
    const { me, repostedIds, openLogin } = get();
    if (!me) return openLogin();
    const next = new Set(repostedIds);
    const willRepost = !next.has(track.id);
    if (willRepost) next.add(track.id);
    else next.delete(track.id);
    set({ repostedIds: next });
    get().notify(willRepost ? "Репост выполнен" : "Репост снят", willRepost ? "accent" : "info");
    try {
      await scApi.repostTrack(track.id, willRepost);
    } catch {
      set({ repostedIds });
      get().notify("Не удалось выполнить репост", "error");
    }
  },

  toggleFollow: async (userId, user) => {
    const { me, followingIds, followingUsers, openLogin } = get();
    if (!me) return openLogin();
    const nextIds = new Set(followingIds);
    const willFollow = !nextIds.has(userId);
    if (willFollow) nextIds.add(userId);
    else nextIds.delete(userId);
    const nextUsers = willFollow
      ? user
        ? [user, ...followingUsers.filter((u) => u.id !== userId)]
        : followingUsers
      : followingUsers.filter((u) => u.id !== userId);
    set({ followingIds: nextIds, followingUsers: nextUsers });
    get().notify(willFollow ? "Вы подписались" : "Подписка отменена", willFollow ? "ok" : "info");
    try {
      await scApi.followUser(userId, willFollow);
    } catch {
      set({ followingIds, followingUsers });
      get().notify("Не удалось обновить подписку", "error");
    }
  },

  addToPlaylist: async (playlistId, trackId) => {
    const prevPlaylists = get().myPlaylists;
    set((s) => ({
      myPlaylists: s.myPlaylists.map((p) =>
        p.id === playlistId ? { ...p, track_count: (p.track_count ?? 0) + 1 } : p
      ),
      playlistPickerTrack: null,
    }));
    get().notify("Трек добавлен в плейлист", "ok");
    try {
      const pl = await scApi.getPlaylist(playlistId);
      const ids = (pl.tracks ?? []).map((t) => t.id);
      if (ids.includes(trackId)) {
        set({ myPlaylists: prevPlaylists });
        get().notify("Трек уже в этом плейлисте", "info");
        return;
      }
      await scApi.updatePlaylistTracks(playlistId, [...ids, trackId]);
      set((s) => ({
        myPlaylists: s.myPlaylists.map((p) =>
          p.id === playlistId ? { ...p, track_count: ids.length + 1 } : p
        ),
        playlistVersion: s.playlistVersion + 1,
      }));
      void scApi.getMyPlaylists().then((pls) => set({ myPlaylists: pls })).catch(() => {});
    } catch {
      set({ myPlaylists: prevPlaylists });
      get().notify("Не удалось добавить в плейлист", "error");
    }
  },

  removeFromPlaylist: async (playlistId, trackId) => {
    const prevPlaylists = get().myPlaylists;
    set((s) => ({
      myPlaylists: s.myPlaylists.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              track_count: Math.max(0, (p.track_count ?? 1) - 1),
              tracks: p.tracks?.filter((t) => t.id !== trackId),
            }
          : p
      ),
    }));
    get().notify("Трек убран из плейлиста", "info");
    try {
      const pl = await scApi.getPlaylist(playlistId);
      const nextIds = (pl.tracks ?? []).map((t) => t.id).filter((id) => id !== trackId);
      await scApi.updatePlaylistTracks(playlistId, nextIds);
      set((s) => ({
        myPlaylists: s.myPlaylists.map((p) =>
          p.id === playlistId ? { ...p, track_count: nextIds.length } : p
        ),
        playlistVersion: s.playlistVersion + 1,
      }));
      void scApi.getMyPlaylists().then((pls) => set({ myPlaylists: pls })).catch(() => {});
    } catch {
      set({ myPlaylists: prevPlaylists });
      get().notify("Не удалось убрать трек", "error");
    }
  },

  createPlaylist: async (title, trackId, sharing = "private", description = "") => {
    const { me, openLogin } = get();
    if (!me) {
      openLogin();
      return null;
    }
    const tempId = -Date.now();
    const optimistic: ScPlaylist = {
      id: tempId,
      title,
      description,
      sharing,
      track_count: trackId ? 1 : 0,
      user: me,
      tracks: [],
    };
    set((s) => ({
      myPlaylists: [optimistic, ...s.myPlaylists],
      playlistVersion: s.playlistVersion + 1,
      playlistPickerTrack: null,
    }));
    get().notify(`Плейлист «${title}» создаётся…`, "accent");
    try {
      const created = await scApi.createPlaylist(title, trackId ? [trackId] : [], sharing, description);
      set((s) => ({
        myPlaylists: [
          created,
          ...s.myPlaylists.filter((p) => p.id !== tempId && p.id !== created.id),
        ],
        playlistVersion: s.playlistVersion + 1,
      }));
      get().notify(`Плейлист «${created.title}» создан`, "ok");
      void scApi.getMyPlaylists().then((pls) => {
        if (pls.length) set({ myPlaylists: pls });
      }).catch(() => {});
      return created;
    } catch {
      set((s) => ({
        myPlaylists: s.myPlaylists.filter((p) => p.id !== tempId),
      }));
      get().notify("Не удалось создать плейлист", "error");
      return null;
    }
  },

  updatePlaylist: async (playlistId, patch) => {
    const prevPlaylists = get().myPlaylists;
    set((s) => ({
      myPlaylists: s.myPlaylists.map((p) => (p.id === playlistId ? { ...p, ...patch } : p)),
      editingPlaylist: null,
    }));
    get().notify("Плейлист обновлён", "ok");
    try {
      const updated = await scApi.updatePlaylist(playlistId, patch);
      set((s) => ({
        myPlaylists: s.myPlaylists.map((p) => (p.id === playlistId ? { ...p, ...updated } : p)),
        playlistVersion: s.playlistVersion + 1,
      }));
      return updated;
    } catch {
      set({ myPlaylists: prevPlaylists });
      get().notify("Не удалось обновить плейлист", "error");
      return null;
    }
  },

  deletePlaylist: async (playlistId) => {
    const prevPlaylists = get().myPlaylists;
    const { route, navigate } = get();
    set((s) => ({
      myPlaylists: s.myPlaylists.filter((p) => p.id !== playlistId),
      editingPlaylist: s.editingPlaylist?.id === playlistId ? null : s.editingPlaylist,
      playlistVersion: s.playlistVersion + 1,
    }));
    if (route.name === "playlist" && route.id === playlistId) {
      navigate({ name: "library", tab: "playlists" });
    }
    get().notify("Плейлист удалён", "info");
    try {
      await scApi.deletePlaylist(playlistId);
      return true;
    } catch {
      set({ myPlaylists: prevPlaylists });
      get().notify("Не удалось удалить плейлист", "error");
      return false;
    }
  },

  current: null,
  queue: [],
  queueIndex: -1,
  playing: false,
  currentIsDrm: false,
  loadingTrack: false,
  playerError: "",
  elapsed: 0,
  duration: 0,
  volume: Number(localStorage.getItem("volna-vol") ?? 0.85),
  muted: false,
  repeat: "off",
  shuffle: false,
  history: loadHistory(),
  stats: loadStats(),

  playTrack: async (track, list) => {
    const state = get();
    const queue = list && list.length ? list : state.queue.length ? state.queue : [track];
    let idx = queue.findIndex((t) => t.id === track.id);
    const finalQueue = idx >= 0 ? queue : [track, ...queue];
    if (idx < 0) idx = 0;

    // Проверка автопропуска по стоп-словам / длительности
    const { block, maxMin } = state.settings;
    const words = block.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    const label = `${track.user?.username || ""} ${track.title}`.toLowerCase();
    if (
      (words.length && words.some((w) => label.includes(w))) ||
      (maxMin > 0 && track.duration > maxMin * 60_000)
    ) {
      if (idx + 1 < finalQueue.length) {
        return get().playTrack(finalQueue[idx + 1], finalQueue);
      }
    }

    const nextHist = [track, ...state.history.filter((h) => h.id !== track.id)].slice(0, 50);
    try {
      localStorage.setItem("volna-history-v2", JSON.stringify(nextHist));
    } catch {}

    set({
      current: track,
      queue: finalQueue,
      queueIndex: idx,
      loadingTrack: true,
      playerError: "",
      elapsed: 0,
      duration: (track.duration || 0) / 1000,
      history: nextHist,
    });

    if (state.settings.popup) {
      postIpc({
        type: "track",
        title: track.title,
        artist: track.user?.username || "",
        art: artwork(track.artwork_url, track.user?.avatar_url, "t200x200"),
        accent: state.settings.accent,
        seconds: state.settings.seconds,
        corner: state.settings.corner,
        side: state.settings.side,
      });
    }

    try {
      const { url, isHls, isDrm } = await scApi.resolveStream(track);
      audioEngine.setVolume(get().volume, get().muted);
      audioEngine.load(url, isHls, isDrm);
      set({ loadingTrack: false, currentIsDrm: isDrm });
      get().syncNative();
    } catch (e) {
      set({
        loadingTrack: false,
        playing: false,
        playerError: e instanceof Error ? e.message : "Ошибка воспроизведения",
      });
    }
  },

  enqueueNext: (track) => {
    const { queue, queueIndex } = get();
    const copy = [...queue];
    copy.splice(Math.max(0, queueIndex + 1), 0, track);
    set({ queue: copy });
    get().notify(`Далее: ${track.title}`, "info");
  },

  removeFromQueue: (index) => {
    const { queue, queueIndex } = get();
    if (index === queueIndex) return;
    const copy = queue.filter((_, i) => i !== index);
    set({ queue: copy, queueIndex: index < queueIndex ? queueIndex - 1 : queueIndex });
  },

  togglePlay: () => {
    if (!get().current) return;
    audioEngine.toggle();
  },

  next: async () => {
    const { queue, queueIndex, repeat, shuffle, current } = get();
    if (!queue.length) return;
    if (repeat === "one" && current) {
      audioEngine.seek(0);
      audioEngine.play();
      return;
    }
    if (shuffle && queue.length > 1) {
      let r = queueIndex;
      while (r === queueIndex) r = Math.floor(Math.random() * queue.length);
      return get().playTrack(queue[r], queue);
    }
    if (queueIndex + 1 < queue.length) {
      return get().playTrack(queue[queueIndex + 1], queue);
    }
    if (repeat === "all") {
      return get().playTrack(queue[0], queue);
    }
    // Автоподбор похожих треков (режим «Волна»), когда очередь закончилась!
    if (current) {
      try {
        const related = await scApi.getRelatedTracks(current.id, 12);
        const fresh = related.filter((t) => !queue.some((q) => q.id === t.id));
        if (fresh.length) {
          const extended = [...queue, ...fresh];
          return get().playTrack(fresh[0], extended);
        }
      } catch {}
    }
  },

  prev: async () => {
    const { queue, queueIndex, elapsed } = get();
    if (elapsed > 3) {
      audioEngine.seek(0);
      return;
    }
    if (queueIndex > 0) {
      return get().playTrack(queue[queueIndex - 1], queue);
    }
  },

  seek: (sec) => {
    audioEngine.seek(sec);
    set({ elapsed: sec });
  },

  seekRatio: (ratio) => {
    const d = get().duration;
    if (d > 0) get().seek(ratio * d);
  },

  setVolume: (vol) => {
    const v = Math.max(0, Math.min(1, vol));
    localStorage.setItem("volna-vol", String(v));
    audioEngine.setVolume(v, false);
    set({ volume: v, muted: false });
  },

  toggleMute: () => {
    const muted = !get().muted;
    audioEngine.setVolume(get().volume, muted);
    set({ muted });
  },

  cycleRepeat: () => {
    const order: Array<"off" | "all" | "one"> = ["off", "all", "one"];
    const next = order[(order.indexOf(get().repeat) + 1) % order.length];
    set({ repeat: next });
    get().notify(
      next === "off" ? "Повтор выключен" : next === "all" ? "Повтор очереди" : "Повтор одного трека",
      "info"
    );
  },

  toggleShuffle: () => {
    const next = !get().shuffle;
    set({ shuffle: next });
    get().notify(next ? "Перемешивание включено" : "Перемешивание выключено", "info");
  },

  queueOpen: false,
  nowPlayingOpen: false,
  settingsOpen: false,
  statsOpen: false,
  eqOpen: false,
  miniMode: false,
  playlistPickerTrack: null,
  editingPlaylist: null,
  toasts: [],
  notify: (text, tone = "ok") => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 2400);
  },
  setQueueOpen: (v) => set({ queueOpen: v }),
  setNowPlayingOpen: (v) => set({ nowPlayingOpen: v }),
  setSettingsOpen: (v) => set({ settingsOpen: v }),
  setStatsOpen: (v) => set({ statsOpen: v }),
  setEqOpen: (v) => set({ eqOpen: v }),
  setPlaylistPickerTrack: (t) => set({ playlistPickerTrack: t }),
  setEditingPlaylist: (pl) => set({ editingPlaylist: pl }),

  settings: loadSettings(),
  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    try {
      localStorage.setItem("volna-settings-v2", JSON.stringify(next));
    } catch {}
    set({ settings: next });
    applyCssSettings(next);
    audioEngine.setEq(next.eqEnabled, next.eqBands);
    postIpc({ type: "window", top: next.top, zoom: next.zoom, tray: next.tray });
    get().syncNative();
  },

  resetSettings: () => {
    const { discord, discordId } = get().settings;
    get().updateSettings({ ...defaultSettings, discord, discordId });
  },

  syncNative: () => {
    const { current, playing, elapsed, duration, likedIds, settings } = get();
    const art = current ? artwork(current.artwork_url, current.user?.avatar_url, "t200x200") : "";
    postIpc({
      type: "island",
      enabled: settings.island,
      dock: settings.islandDock,
      clock: settings.islandClock,
      hover: settings.islandHover,
      scale: settings.islandScale,
      onlyPlaying: settings.islandOnlyPlaying,
      accent: settings.accent,
      playing,
      liked: current ? likedIds.has(current.id) : false,
      title: current?.title || "",
      artist: current?.user?.username || "",
      art,
      elapsed,
      duration,
    });
    postIpc({
      type: "presence",
      on: settings.discord && playing && !!current,
      id: settings.discordId.trim(),
      title: current?.title || "",
      artist: current?.user?.username || "",
      art: current ? artwork(current.artwork_url, current.user?.avatar_url, "t500x500") : "",
      url: current?.permalink_url || "",
      elapsed,
      duration,
    });
  },
}));

export function applyCssSettings(s: AppSettings) {
  const r = document.documentElement.style;
  r.setProperty("--accent", s.accent);
  r.setProperty("--frost", `${s.frost}px`);
  r.setProperty("--tint", String(s.tint / 100));
  r.setProperty("--radius", `${s.radius}px`);
}

// Подключаем аудиодвижок и глобальный IPC-мост от Rust (горячие клавиши, Dynamic Island, трей, вход).
let initialized = false;
export function initRuntimeBridge() {
  if (initialized) return;
  initialized = true;

  const s = useAppStore.getState().settings;
  applyCssSettings(s);
  postIpc({ type: "ua", ua: navigator.userAgent });
  postIpc({ type: "window", top: s.top, zoom: s.zoom, tray: s.tray });
  audioEngine.setVolume(useAppStore.getState().volume, false);
  audioEngine.setEq(s.eqEnabled, s.eqBands);

  audioEngine.bind({
    onTime: (elapsed, duration) => {
      useAppStore.setState({ elapsed, duration: duration || useAppStore.getState().duration });
    },
    onState: (playing) => {
      useAppStore.setState({ playing });
      useAppStore.getState().syncNative();
    },
    onEnded: () => {
      void useAppStore.getState().next();
    },
    onError: (msg) => {
      useAppStore.setState({ playerError: msg, playing: false, loadingTrack: false });
    },
  });

  // Обновляем статистику и Dynamic Island каждую секунду.
  setInterval(() => {
    const st = useAppStore.getState();
    if (st.playing && st.current) {
      const nextStats: Stats = {
        days: { ...st.stats.days },
        artists: { ...st.stats.artists },
        tracks: { ...st.stats.tracks },
      };
      const dk = dayKey(0);
      const artist = st.current.user?.username || "Unknown";
      const title = st.current.title;
      nextStats.days[dk] = (nextStats.days[dk] || 0) + 1;
      nextStats.artists[artist] = (nextStats.artists[artist] || 0) + 1;
      nextStats.tracks[title] = (nextStats.tracks[title] || 0) + 1;
      useAppStore.setState({ stats: nextStats });
      try {
        localStorage.setItem("volna-stats", JSON.stringify(nextStats));
      } catch {}
    }
    st.syncNative();
  }, 1000);

  (window as unknown as { __volna?: unknown }).__volna = {
    cmd(name: string, arg?: unknown) {
      const st = useAppStore.getState();
      if (name === "play") st.togglePlay();
      else if (name === "next") void st.next();
      else if (name === "prev") void st.prev();
      else if (name === "like" && st.current) void st.toggleLike(st.current);
      else if (name === "seek" && typeof arg === "number") st.seekRatio(arg);
      else if (name === "settings") st.setSettingsOpen(!st.settingsOpen);
      else if (name === "mini") useAppStore.setState({ miniMode: Boolean(arg) });
      else if (name === "toast" && st.current) {
        postIpc({
          type: "track",
          title: st.current.title,
          artist: st.current.user?.username || "",
          art: artwork(st.current.artwork_url, st.current.user?.avatar_url, "t200x200"),
          accent: st.settings.accent,
          seconds: st.settings.seconds,
          corner: st.settings.corner,
          side: st.settings.side,
        });
      }
    },
    showAuth(port: number) {
      useAppStore.setState({ authModalOpen: true, authPort: port || 45821, authError: "" });
    },
    authError(msg: string) {
      useAppStore.setState({ authError: msg });
    },
    onWriteResult(res: { reqId: number; ok: boolean; status: number; text: string }) {
      resolveBridgeWrite(res);
    },
    onSession(loggedIn: boolean) {
      if (loggedIn) {
        void useAppStore.getState().initSession();
      } else {
        useAppStore.setState({ loggedIn: false, me: null, likedIds: new Set(), myPlaylists: [] });
      }
    },
  };

  void useAppStore.getState().initSession();

  // Живая автосинхронизация лайков, плейлистов и подписок при возврате фокуса и раз в минуту.
  let lastSync = Date.now();
  const maybeSync = () => {
    if (!useAppStore.getState().loggedIn) return;
    if (Date.now() - lastSync < 15_000) return;
    lastSync = Date.now();
    void useAppStore.getState().refreshLibrary();
  };
  window.addEventListener("focus", maybeSync);
  setInterval(maybeSync, 60_000);
}
