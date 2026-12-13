import { Check, Copy, Heart, Loader2, Pause, Play, Plus, Repeat2, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { scApi } from "../api/soundcloud";
import { TrackRow } from "../components/TrackRow";
import { useAppStore } from "../store/useAppStore";
import { artwork, fmtMs, fmtNum, type ScComment, type ScTrack } from "../types";

export function TrackPage({ id }: { id: number }) {
  const {
    current,
    playing,
    elapsed,
    duration,
    likedIds,
    repostedIds,
    loggedIn,
    playTrack,
    togglePlay,
    seekRatio,
    toggleLike,
    toggleRepost,
    setPlaylistPickerTrack,
    openLogin,
    navigate,
  } = useAppStore();

  const [track, setTrack] = useState<ScTrack | null>(null);
  const [samples, setSamples] = useState<number[]>([]);
  const [comments, setComments] = useState<ScComment[]>([]);
  const [related, setRelated] = useState<ScTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      scApi.getTrack(id),
      scApi.getTrackComments(id).catch(() => []),
      scApi.getRelatedTracks(id, 10).catch(() => []),
    ])
      .then(async ([tr, cm, rel]) => {
        if (!alive) return;
        setTrack(tr);
        setComments(cm);
        setRelated(rel);
        setLoading(false);
        if (tr.waveform_url) {
          const w = await scApi.getWaveform(tr.waveform_url).catch(() => []);
          if (alive) setSamples(w);
        }
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="py-20 flex justify-center text-white/45">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }
  if (!track) return <div className="p-8 text-center text-white/45">Трек не найден</div>;

  const isCurrent = current?.id === track.id;
  const isPlaying = isCurrent && playing;
  const liked = likedIds.has(track.id);
  const reposted = repostedIds.has(track.id);
  const progressRatio = isCurrent && duration > 0 ? elapsed / duration : 0;

  // Уменьшаем волну до 110 аккуратных столбиков.
  const bars: number[] = [];
  if (samples.length) {
    const count = 110;
    const step = samples.length / count;
    const max = Math.max(1, ...samples);
    for (let i = 0; i < count; i++) {
      bars.push(Math.max(0.08, samples[Math.floor(i * step)] / max));
    }
  }

  const sendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loggedIn) return openLogin();
    if (!commentText.trim() || sending) return;
    setSending(true);
    try {
      const ts = isCurrent ? elapsed * 1000 : 0;
      const created = await scApi.postComment(track.id, commentText.trim(), ts);
      setComments((prev) => [created, ...prev]);
      setCommentText("");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1120px] mx-auto px-6 py-6 flex flex-col gap-7">
      {/* Верхняя карточка трека с Waveform */}
      <div className="glass-card p-6 flex flex-col md:flex-row gap-6">
        <img
          src={artwork(track.artwork_url, track.user?.avatar_url, "t500x500")}
          alt=""
          className="w-48 h-48 rounded-2xl object-cover bg-white/10 shrink-0 shadow-2xl"
        />
        <div className="min-w-0 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-start gap-3">
              <button
                onClick={() => (isCurrent ? togglePlay() : void playTrack(track, [track, ...related]))}
                className="w-12 h-12 rounded-full bg-[var(--accent)] text-white flex items-center justify-center shrink-0 hover:brightness-110 active:scale-95 transition-all cursor-pointer shadow-lg"
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
              </button>
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-white leading-tight">{track.title}</h1>
                <button
                  onClick={() => navigate({ name: "artist", id: track.user.id })}
                  className="text-sm text-white/60 hover:text-white hover:underline mt-0.5 cursor-pointer"
                >
                  {track.user?.username}
                </button>
              </div>
            </div>

            {/* Живая звуковая волна (Waveform) */}
            {bars.length > 0 && (
              <div
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                  if (isCurrent) seekRatio(ratio);
                  else void playTrack(track, [track, ...related]);
                }}
                title="Нажмите на волну для перемотки"
                className="mt-5 h-16 flex items-end gap-[2px] cursor-pointer"
              >
                {bars.map((h, i) => {
                  const active = i / bars.length <= progressRatio;
                  return (
                    <div
                      key={i}
                      style={{ height: `${Math.round(h * 100)}%` }}
                      className={`flex-1 rounded-t-sm transition-colors ${
                        active ? "bg-[var(--accent)]" : "bg-white/25 hover:bg-white/45"
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  const delta = liked ? -1 : 1;
                  setTrack((t) => (t ? { ...t, likes_count: Math.max(0, (t.likes_count ?? 0) + delta) } : t));
                  void toggleLike(track);
                }}
                className={`h-8 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                  liked
                    ? "bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] border-[color-mix(in_srgb,var(--accent)_45%,transparent)] text-[var(--accent)]"
                    : "bg-white/[0.06] border-white/[0.1] text-white/80 hover:bg-white/[0.12]"
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${liked ? "fill-current" : ""}`} />
                <span className="tabular">{fmtNum(track.likes_count)}</span>
              </button>
              <button
                onClick={() => {
                  const delta = reposted ? -1 : 1;
                  setTrack((t) => (t ? { ...t, reposts_count: Math.max(0, (t.reposts_count ?? 0) + delta) } : t));
                  void toggleRepost(track);
                }}
                className={`h-8 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                  reposted
                    ? "bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] border-[color-mix(in_srgb,var(--accent)_45%,transparent)] text-[var(--accent)]"
                    : "bg-white/[0.06] border-white/[0.1] text-white/80 hover:bg-white/[0.12]"
                }`}
              >
                <Repeat2 className="w-3.5 h-3.5" />
                <span className="tabular">{fmtNum(track.reposts_count)}</span>
              </button>
              <button
                onClick={() => setPlaylistPickerTrack(track)}
                className="h-8 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 bg-white/[0.06] border border-white/[0.1] text-white/80 hover:bg-white/[0.12] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>В плейлист</span>
              </button>
              {track.permalink_url && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(track.permalink_url!).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    });
                  }}
                  className="h-8 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 bg-white/[0.06] border border-white/[0.1] text-white/80 hover:bg-white/[0.12] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Скопировано" : "Ссылка"}</span>
                </button>
              )}
            </div>
            <div className="text-xs text-white/45 tabular">
              ▶ {fmtNum(track.playback_count)} · {fmtMs(track.duration)}
              {track.genre ? ` · #${track.genre}` : ""}
            </div>
          </div>
        </div>
      </div>

      {track.description && (
        <div className="glass-card p-4 text-xs leading-relaxed text-white/70 whitespace-pre-wrap">
          {track.description}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Комментарии */}
        <section className="glass-card p-5 flex flex-col gap-4">
          <h2 className="text-sm font-semibold text-white">Комментарии ({comments.length})</h2>
          <form onSubmit={(e) => void sendComment(e)} className="flex gap-2">
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={loggedIn ? "Написать комментарий…" : "Войдите, чтобы комментировать"}
              className="flex-1 h-9 px-3.5 rounded-xl bg-white/[0.06] border border-white/[0.1] text-xs text-white placeholder:text-white/35 outline-none focus:border-white/25"
            />
            <button
              type="submit"
              disabled={sending}
              className="h-9 px-3.5 rounded-xl bg-white text-[#0e0e12] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/90 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
          <div className="flex flex-col gap-3 max-h-[380px] overflow-y-auto pr-1">
            {comments.length === 0 ? (
              <div className="text-xs text-white/40 py-4 text-center">Комментариев пока нет</div>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="flex gap-2.5 text-xs">
                  <img
                    src={artwork(c.user?.avatar_url, null, "t200x200")}
                    alt=""
                    className="w-7 h-7 rounded-full object-cover bg-white/10 shrink-0 mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => navigate({ name: "artist", id: c.user.id })}
                        className="font-medium text-white/85 hover:underline cursor-pointer"
                      >
                        {c.user?.username}
                      </button>
                      {c.timestamp !== undefined && c.timestamp > 0 && (
                        <span className="text-[10.5px] text-[var(--accent)] tabular">{fmtMs(c.timestamp)}</span>
                      )}
                    </div>
                    <p className="text-white/70 mt-0.5 break-words">{c.body}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Похожие треки */}
        <section className="glass-card p-5 flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-white mb-1">Похожие треки</h2>
          {related.map((t) => (
            <TrackRow key={t.id} track={t} list={related} />
          ))}
        </section>
      </div>
    </div>
  );
}
