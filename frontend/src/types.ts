export interface ScUser {
  id: number;
  username: string;
  full_name?: string;
  avatar_url?: string;
  permalink_url?: string;
  followers_count?: number;
  followings_count?: number;
  track_count?: number;
  description?: string;
  city?: string;
  country_code?: string;
  verified?: boolean;
  visuals?: {
    visuals?: Array<{ visual_url: string }>;
  };
}

export interface ScTranscoding {
  url: string;
  preset?: string;
  snipped?: boolean;
  format?: {
    protocol?: "progressive" | "hls" | string;
    mime_type?: string;
  };
}

export interface ScTrack {
  id: number;
  title: string;
  duration: number; // ms
  full_duration?: number;
  artwork_url?: string | null;
  permalink_url?: string;
  waveform_url?: string;
  genre?: string;
  tag_list?: string;
  description?: string;
  playback_count?: number;
  likes_count?: number;
  reposts_count?: number;
  comment_count?: number;
  created_at?: string;
  track_authorization?: string;
  user: ScUser;
  media?: {
    transcodings?: ScTranscoding[];
  };
}

export interface ScPlaylist {
  id: number | string;
  urn?: string;
  kind?: string;
  title: string;
  artwork_url?: string | null;
  permalink_url?: string;
  description?: string;
  track_count?: number;
  likes_count?: number;
  is_album?: boolean;
  sharing?: string;
  user?: ScUser;
  tracks?: ScTrack[];
}

export interface ScComment {
  id: number;
  body: string;
  timestamp?: number;
  created_at: string;
  user: ScUser;
}

export interface ScMixedSelection {
  id: string;
  title: string;
  description?: string;
  items?: {
    collection?: Array<ScPlaylist | ScTrack>;
  };
}

export interface ScFeedItem {
  type: string;
  created_at?: string;
  user?: ScUser;
  track?: ScTrack;
  playlist?: ScPlaylist;
}

export interface LyricsData {
  syncedLyrics?: string;
  plainLyrics?: string;
}

export type Route =
  | { name: "home" }
  | { name: "feed" }
  | { name: "search"; query?: string }
  | { name: "library"; tab?: "likes" | "playlists" | "following" | "history" }
  | { name: "artist"; id: number }
  | { name: "playlist"; id: number | string }
  | { name: "track"; id: number };

export interface AppSettings {
  accent: string;
  frost: number;
  tint: number;
  radius: number;
  bg: "art" | "none";
  bgBlur: number;
  dim: number;
  labels: boolean;
  tray: boolean;
  top: boolean;
  zoom: number;
  popup: boolean;
  side: "right" | "left";
  corner: "top" | "bottom";
  seconds: number;
  island: boolean;
  islandDock: "float" | "dock";
  islandClock: boolean;
  islandHover: boolean;
  islandScale: number;
  islandOnlyPlaying: boolean;
  discord: boolean;
  discordId: string;
  block: string;
  maxMin: number;
  eqEnabled: boolean;
  eqPreset: string;
  eqBands: number[];
}

export function artwork(url?: string | null, fallback?: string | null, size: "t200x200" | "t500x500" = "t500x500"): string {
  const src = url || fallback || "";
  if (!src) return "";
  // default_avatar_large не имеет вариантов -t500x500/-t200x200 на CDN SoundCloud
  if (src.includes("default_avatar")) return src;
  return src
    .replace(/-large(\.\w+)$/, `-${size}$1`)
    .replace(/-t50x50(\.\w+)$/, `-${size}$1`)
    .replace(/-small(\.\w+)$/, `-${size}$1`)
    .replace(/-badge(\.\w+)$/, `-${size}$1`)
    .replace(/-t67x67(\.\w+)$/, `-${size}$1`)
    .replace(/-t120x120(\.\w+)$/, `-${size}$1`)
    .replace(/-t300x300(\.\w+)$/, `-${size}$1`);
}

export function playlistArtwork(pl: ScPlaylist, size: "t200x200" | "t500x500" = "t500x500"): string {
  const trackArt = pl.tracks?.find((t) => t?.artwork_url)?.artwork_url;
  const trackUserArt = pl.tracks?.find((t) => t?.user?.avatar_url)?.user?.avatar_url;
  return artwork(pl.artwork_url || trackArt, trackUserArt || pl.user?.avatar_url, size);
}

export function fmtMs(ms: number): string {
  const sec = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function fmtSec(sec: number): string {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function fmtNum(n?: number): string {
  if (!n) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}
