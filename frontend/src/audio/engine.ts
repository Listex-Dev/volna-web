import Hls from "hls.js";

export const EQ_FREQS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

type Callbacks = {
  onTime: (elapsed: number, duration: number) => void;
  onState: (playing: boolean) => void;
  onEnded: () => void;
  onError: (msg: string) => void;
};

class AudioEngine {
  // plainAudio подключён к 10-полосному Web Audio EQ; drmAudio не перехватывается Web Audio,
  // чтобы Widevine/PlayReady EME-треки всегда играли со звуком.
  private plainAudio = new Audio();
  private drmAudio = new Audio();
  private active: HTMLAudioElement = this.plainAudio;
  private hls: Hls | null = null;
  private cbs: Callbacks | null = null;

  private ctx: AudioContext | null = null;
  private filters: BiquadFilterNode[] = [];
  private eqEnabled = false;
  private eqGains: number[] = EQ_FREQS.map(() => 0);

  constructor() {
    for (const el of [this.plainAudio, this.drmAudio]) {
      el.preload = "auto";
      el.crossOrigin = "anonymous";
      el.addEventListener("timeupdate", () => {
        if (el === this.active) this.cbs?.onTime(el.currentTime || 0, el.duration || 0);
      });
      el.addEventListener("loadedmetadata", () => {
        if (el === this.active) this.cbs?.onTime(el.currentTime || 0, el.duration || 0);
      });
      el.addEventListener("play", () => {
        if (el === this.active) this.cbs?.onState(true);
      });
      el.addEventListener("pause", () => {
        if (el === this.active) this.cbs?.onState(false);
      });
      el.addEventListener("ended", () => {
        if (el === this.active) this.cbs?.onEnded();
      });
      el.addEventListener("error", () => {
        if (el === this.active) this.cbs?.onError("Не удалось воспроизвести аудиопоток");
      });
    }
  }

  private ensureEqGraph() {
    if (this.ctx) return;
    const ctx = new AudioContext();
    const src = ctx.createMediaElementSource(this.plainAudio);
    const filters = EQ_FREQS.map((freq, i) => {
      const f = ctx.createBiquadFilter();
      f.type = i === 0 ? "lowshelf" : i === EQ_FREQS.length - 1 ? "highshelf" : "peaking";
      f.frequency.value = freq;
      f.Q.value = 1.4;
      f.gain.value = 0;
      return f;
    });
    let node: AudioNode = src;
    for (const f of filters) {
      node.connect(f);
      node = f;
    }
    node.connect(ctx.destination);
    this.ctx = ctx;
    this.filters = filters;
    this.applyEqGains();
  }

  private applyEqGains() {
    if (!this.filters.length || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < this.filters.length; i++) {
      const target = this.eqEnabled ? (this.eqGains[i] ?? 0) : 0;
      this.filters[i].gain.setTargetAtTime(Math.max(-12, Math.min(12, target)), now, 0.015);
    }
  }

  setEq(enabled: boolean, gains: number[]) {
    this.eqEnabled = enabled;
    this.eqGains = gains.slice(0, EQ_FREQS.length);
    if (enabled) {
      this.ensureEqGraph();
      if (this.ctx?.state === "suspended") void this.ctx.resume();
    }
    this.applyEqGains();
  }

  bind(cbs: Callbacks) {
    this.cbs = cbs;
  }

  load(url: string, isHls: boolean, isDrm = false) {
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    this.plainAudio.pause();
    this.drmAudio.pause();
    this.active = isDrm ? this.drmAudio : this.plainAudio;
    this.active.volume = this.plainAudio.volume;
    this.active.muted = this.plainAudio.muted;

    if (!isDrm && this.eqEnabled) {
      this.ensureEqGraph();
      if (this.ctx?.state === "suspended") void this.ctx.resume();
    }

    const proxyUrl = (u: string) =>
      u.startsWith("https://") ? `/sc-media?url=${encodeURIComponent(u)}` : u;

    if (isHls && Hls.isSupported()) {
      const BaseLoader = Hls.DefaultConfig.loader;
      class ProxyLoader extends BaseLoader {
        load(
          context: Parameters<InstanceType<typeof BaseLoader>["load"]>[0],
          config: Parameters<InstanceType<typeof BaseLoader>["load"]>[1],
          callbacks: Parameters<InstanceType<typeof BaseLoader>["load"]>[2]
        ) {
          if (typeof context.url === "string" && context.url.startsWith("https://")) {
            context.url = proxyUrl(context.url);
          }
          super.load(context, config, callbacks);
        }
      }
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        loader: ProxyLoader,
        emeEnabled: true,
        drmSystems: {
          "com.widevine.alpha": {
            licenseUrl: `/sc-license?url=${encodeURIComponent("https://license.media-streaming.soundcloud.cloud/playback/widevine")}`,
          },
          "com.microsoft.playready": {
            licenseUrl: `/sc-license?url=${encodeURIComponent("https://license.media-streaming.soundcloud.cloud/playback/playready")}`,
          },
        },
      });
      this.hls = hls;
      hls.loadSource(url);
      hls.attachMedia(this.active);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        this.active.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) this.cbs?.onError(`Ошибка HLS: ${data.details}`);
      });
    } else {
      this.active.src = proxyUrl(url);
      this.active.play().catch(() => {});
    }
  }

  play() {
    if (this.active === this.plainAudio && this.ctx?.state === "suspended") {
      void this.ctx.resume();
    }
    this.active.play().catch(() => {});
  }

  pause() {
    this.active.pause();
  }

  toggle() {
    if (this.active.paused) this.play();
    else this.pause();
  }

  seek(sec: number) {
    if (Number.isFinite(sec) && Number.isFinite(this.active.duration)) {
      this.active.currentTime = Math.max(0, Math.min(this.active.duration, sec));
    }
  }

  setVolume(vol: number, muted: boolean) {
    const v = Math.max(0, Math.min(1, vol));
    this.plainAudio.volume = v;
    this.plainAudio.muted = muted;
    this.drmAudio.volume = v;
    this.drmAudio.muted = muted;
  }
}

export const audioEngine = new AudioEngine();
