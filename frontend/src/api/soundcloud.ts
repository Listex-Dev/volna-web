import type {
  LyricsData,
  ScComment,
  ScFeedItem,
  ScMixedSelection,
  ScPlaylist,
  ScTrack,
  ScUser,
} from "../types";

type WritePending = { resolve: (val: { ok: boolean; status: number; text: string }) => void };
const pendingWrites = new Map<number, WritePending>();
let nextWriteId = 1;

export function resolveBridgeWrite(res: { reqId: number; ok: boolean; status: number; text: string }) {
  const p = pendingWrites.get(res.reqId);
  if (!p) return;
  pendingWrites.delete(res.reqId);
  p.resolve({ ok: res.ok, status: res.status, text: res.text });
}

function bridgeWrite(method: string, path: string, body?: string): Promise<{ ok: boolean; status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const ipc = (window as unknown as { ipc?: { postMessage: (s: string) => void } }).ipc;
    if (!ipc) return reject(new Error("IPC unavailable"));
    const reqId = nextWriteId++;
    pendingWrites.set(reqId, { resolve });
    setTimeout(() => {
      if (pendingWrites.delete(reqId)) reject(new Error("Write timeout"));
    }, 15000);
    ipc.postMessage(
      JSON.stringify({
        type: "sc_write",
        reqId,
        method,
        path: path.replace(/^\//, ""),
        body: body ?? "",
      })
    );
  });
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET") {
    const r = await bridgeWrite(method, path, typeof init?.body === "string" ? init.body : undefined);
    if (!r.ok) {
      console.error(`[SC WRITE ${r.status}] ${method} ${path}:`, r.text);
      throw new Error(`HTTP ${r.status}`);
    }
    return (r.text ? JSON.parse(r.text) : {}) as T;
  }
  const res = await fetch(`/sc-api/${path.replace(/^\//, "")}`, init);
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

function nextToRel(nextHref?: string | null): string | null {
  if (!nextHref) return null;
  return nextHref.replace(/^https:\/\/api-v2\.soundcloud\.com\//, "");
}

export const scApi = {
  async getSession(): Promise<{ loggedIn: boolean }> {
    const res = await fetch("/sc-session");
    return res.json();
  },

  getMe: () => req<ScUser>("me"),

  async getMixedSelections(): Promise<ScMixedSelection[]> {
    const data = await req<{ collection?: ScMixedSelection[] }>("mixed-selections?limit=12");
    return data.collection ?? [];
  },

  async getFeed(nextHref?: string | null): Promise<{ items: ScFeedItem[]; nextHref: string | null }> {
    const path = nextToRel(nextHref) ?? "stream?limit=25";
    const data = await req<{ collection?: ScFeedItem[]; next_href?: string }>(path);
    return { items: data.collection ?? [], nextHref: data.next_href ?? null };
  },

  async search(query: string, kind: "all" | "tracks" | "users" | "playlists" = "all", limit = 24) {
    const q = encodeURIComponent(query);
    if (kind === "tracks") {
      const d = await req<{ collection?: ScTrack[] }>(`search/tracks?q=${q}&limit=${limit}`);
      return { tracks: d.collection ?? [], users: [] as ScUser[], playlists: [] as ScPlaylist[] };
    }
    if (kind === "users") {
      const d = await req<{ collection?: ScUser[] }>(`search/users?q=${q}&limit=${limit}`);
      return { tracks: [] as ScTrack[], users: d.collection ?? [], playlists: [] as ScPlaylist[] };
    }
    if (kind === "playlists") {
      const d = await req<{ collection?: ScPlaylist[] }>(`search/playlists_without_albums?q=${q}&limit=${limit}`);
      return { tracks: [] as ScTrack[], users: [] as ScUser[], playlists: d.collection ?? [] };
    }
    const [tr, us, pl] = await Promise.all([
      req<{ collection?: ScTrack[] }>(`search/tracks?q=${q}&limit=16`).catch(() => ({ collection: [] })),
      req<{ collection?: ScUser[] }>(`search/users?q=${q}&limit=8`).catch(() => ({ collection: [] })),
      req<{ collection?: ScPlaylist[] }>(`search/playlists_without_albums?q=${q}&limit=8`).catch(() => ({ collection: [] })),
    ]);
    return { tracks: tr.collection ?? [], users: us.collection ?? [], playlists: pl.collection ?? [] };
  },

  async getLikedTracks(userId: number, nextHref?: string | null): Promise<{ tracks: ScTrack[]; nextHref: string | null }> {
    const path = nextToRel(nextHref) ?? `users/${userId}/track_likes?limit=40`;
    const data = await req<{ collection?: Array<{ track?: ScTrack }>; next_href?: string }>(path);
    const tracks = (data.collection ?? []).map((i) => i.track).filter((t): t is ScTrack => !!t?.id);
    return { tracks, nextHref: data.next_href ?? null };
  },

  async getMyPlaylists(): Promise<ScPlaylist[]> {
    const data = await req<{ collection?: Array<{ playlist?: ScPlaylist } & ScPlaylist> }>("me/library/all?limit=40");
    return (data.collection ?? [])
      .map((item) => item.playlist ?? (item.tracks || item.track_count !== undefined ? item : null))
      .filter((p): p is ScPlaylist => !!p?.id);
  },

  async getFollowings(userId: number): Promise<ScUser[]> {
    const data = await req<{ collection?: ScUser[] }>(`users/${userId}/followings?limit=50`);
    return data.collection ?? [];
  },

  getTrack: (id: number) => req<ScTrack>(`tracks/${id}`),

  async getTracksByIds(ids: number[]): Promise<ScTrack[]> {
    if (!ids.length) return [];
    const chunks: ScTrack[] = [];
    for (let i = 0; i < ids.length; i += 40) {
      const part = ids.slice(i, i + 40).join(",");
      const list = await req<ScTrack[]>(`tracks?ids=${part}`);
      chunks.push(...list);
    }
    return chunks;
  },

  async getRelatedTracks(id: number, limit = 15): Promise<ScTrack[]> {
    const data = await req<{ collection?: ScTrack[] }>(`tracks/${id}/related?limit=${limit}`);
    return data.collection ?? [];
  },

  async getTrackComments(id: number, limit = 40): Promise<ScComment[]> {
    const data = await req<{ collection?: ScComment[] }>(`tracks/${id}/comments?threaded=0&limit=${limit}`);
    return data.collection ?? [];
  },

  postComment(trackId: number, body: string, timestampMs = 0) {
    return req<ScComment>(`tracks/${trackId}/comments`, {
      method: "POST",
      body: JSON.stringify({ comment: { body, timestamp: Math.floor(timestampMs) } }),
    });
  },

  getUser: (id: number) => req<ScUser>(`users/${id}`),

  async getUserTracks(id: number, limit = 30): Promise<ScTrack[]> {
    const data = await req<{ collection?: ScTrack[] }>(`users/${id}/tracks?limit=${limit}`);
    return data.collection ?? [];
  },

  async getUserTopTracks(id: number, limit = 15): Promise<ScTrack[]> {
    const data = await req<{ collection?: ScTrack[] }>(`users/${id}/toptracks?limit=${limit}`);
    return data.collection ?? [];
  },

  async getUserPlaylists(id: number, limit = 20): Promise<ScPlaylist[]> {
    const data = await req<{ collection?: ScPlaylist[] }>(`users/${id}/playlists_without_albums?limit=${limit}`);
    return data.collection ?? [];
  },

  async getPlaylist(id: number | string): Promise<ScPlaylist> {
    const isSystem = typeof id === "string" && id.includes("system-playlists");
    const path = isSystem ? `system-playlists/${id}` : `playlists/${id}`;
    const pl = await req<ScPlaylist>(path);
    // SoundCloud часто возвращает только id для треков после первых 5 — догружаем полные объекты.
    if (pl.tracks?.length) {
      const missing = pl.tracks.filter((t) => !t.title).map((t) => t.id);
      if (missing.length) {
        const loaded = await this.getTracksByIds(missing);
        const byId = new Map(loaded.map((t) => [t.id, t]));
        pl.tracks = pl.tracks.map((t) => (t.title ? t : byId.get(t.id) ?? t)).filter((t) => !!t.title);
      }
    }
    return pl;
  },

  createPlaylist(
    title: string,
    trackIds: number[] = [],
    sharing: "public" | "private" = "private",
    description = ""
  ) {
    return req<ScPlaylist>("playlists", {
      method: "POST",
      body: JSON.stringify({ playlist: { title, sharing, description, tracks: trackIds } }),
    });
  },

  updatePlaylist(
    playlistId: number | string,
    patch: { title?: string; description?: string; sharing?: "public" | "private"; tracks?: number[] }
  ) {
    return req<ScPlaylist>(`playlists/${playlistId}`, {
      method: "PUT",
      body: JSON.stringify({ playlist: patch }),
    });
  },

  updatePlaylistTracks(playlistId: number | string, trackIds: number[]) {
    return req<ScPlaylist>(`playlists/${playlistId}`, {
      method: "PUT",
      body: JSON.stringify({ playlist: { tracks: trackIds } }),
    });
  },

  deletePlaylist(playlistId: number | string) {
    return req<unknown>(`playlists/${playlistId}`, {
      method: "DELETE",
    });
  },

  likeTrack(meId: number, trackId: number, like: boolean) {
    return req(`users/${meId}/track_likes/${trackId}`, { method: like ? "PUT" : "DELETE" });
  },

  repostTrack(trackId: number, repost: boolean) {
    return req(`me/track_reposts/${trackId}`, { method: repost ? "PUT" : "DELETE" });
  },

  followUser(userId: number, follow: boolean) {
    return req(`me/followings/${userId}`, { method: follow ? "PUT" : "DELETE" });
  },

  async resolveStream(track: ScTrack): Promise<{ url: string; isHls: boolean; isDrm: boolean }> {
    let transcodings = track.media?.transcodings ?? [];
    let auth = track.track_authorization ?? "";
    if (!transcodings.length) {
      const full = await this.getTrack(track.id);
      transcodings = full.media?.transcodings ?? [];
      auth = full.track_authorization ?? auth;
    }
    const usable = transcodings.filter((t) => !t.snipped);
    const pool = usable.length ? usable : transcodings;
    const score = (t: (typeof pool)[number]) => {
      const proto = t.format?.protocol ?? "";
      const preset = t.preset ?? "";
      if (proto === "progressive" && preset.includes("mp3")) return 0;
      if (proto === "progressive") return 1;
      if (proto === "hls" && preset.includes("mp3")) return 2;
      if (proto === "hls" && preset.includes("aac_160")) return 3;
      if (proto === "hls" && preset.includes("opus")) return 4;
      if (proto === "hls" && preset.includes("aac_96")) return 5;
      if (proto === "hls" && !preset.includes("abr")) return 6;
      // Для DRM-треков используем ctr-encrypted-hls (Widevine/PlayReady CENC в WebView2)
      if (proto === "ctr-encrypted-hls" && preset.includes("aac_160")) return 7;
      if (proto === "ctr-encrypted-hls") return 8;
      if (proto === "cbc-encrypted-hls") return 9;
      return 10;
    };
    const ordered = [...pool].sort((a, b) => score(a) - score(b));
    if (!ordered.length) throw new Error("Аудиопоток недоступен для этого трека");

    for (const picked of ordered) {
      if (!picked.url || picked.preset?.includes("abr")) continue;
      const params = new URLSearchParams({ url: picked.url });
      if (auth) params.set("auth", auth);
      const res = await fetch(`/sc-stream?${params.toString()}`);
      if (!res.ok) continue;
      const json = (await res.json()) as { url?: string };
      if (!json.url) continue;
      const proto = picked.format?.protocol ?? "";
      const isHls = proto.includes("hls") || json.url.includes(".m3u8");
      const isDrm = proto.includes("encrypted") || json.url.includes("/cenc/") || json.url.includes("/cbcs/");
      return { url: json.url, isHls, isDrm };
    }
    throw new Error("Не удалось получить аудиопоток");
  },

  async getWaveform(url: string): Promise<number[]> {
    const res = await fetch(`/sc-wave?url=${encodeURIComponent(url)}`);
    if (!res.ok) return [];
    const data = (await res.json()) as { samples?: number[] };
    return data.samples ?? [];
  },

  async getLyrics(artist: string, title: string, durationSec: number): Promise<LyricsData | null> {
    const p = new URLSearchParams({
      artist_name: artist,
      track_name: title,
      duration: String(Math.round(durationSec)),
    });
    const res = await fetch(`/sc-lyrics?${p.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as LyricsData;
  },
};
