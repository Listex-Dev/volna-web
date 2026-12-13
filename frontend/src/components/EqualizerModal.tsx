import { AnimatePresence, motion } from "framer-motion";
import { RotateCcw, X } from "lucide-react";
import { EQ_FREQS } from "../audio/engine";
import { useAppStore } from "../store/useAppStore";

const LABELS = ["32", "64", "125", "250", "500", "1K", "2K", "4K", "8K", "16K"];

const PRESETS: Array<{ id: string; name: string; bands: number[] }> = [
  { id: "flat", name: "Плоский", bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: "bass", name: "Bass Boost", bands: [6, 5, 4, 2, 0, 0, 0, 1, 2, 2] },
  { id: "electronic", name: "Электроника", bands: [5, 4, 2, 0, -1, 1, 2, 3, 4, 4] },
  { id: "hiphop", name: "Hip-Hop", bands: [5, 4, 2, 1, -1, -1, 1, 2, 3, 3] },
  { id: "rock", name: "Рок", bands: [4, 3, 1, -1, -2, 0, 2, 3, 4, 3] },
  { id: "pop", name: "Поп", bands: [-1, 1, 3, 4, 3, 1, 0, 1, 2, 2] },
  { id: "vocal", name: "Вокал", bands: [-2, -2, -1, 1, 4, 5, 4, 2, 0, -1] },
  { id: "night", name: "Ночной", bands: [2, 1, 0, 0, 0, -1, -1, -2, -3, -3] },
];

function buildCurvePath(bands: number[], width: number, height: number): { line: string; area: string } {
  const pts = bands.map((db, i) => {
    const x = (i / (bands.length - 1)) * width;
    const y = height / 2 - (db / 12) * (height / 2 - 10);
    return [x, y] as const;
  });
  let line = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const cx = (x0 + x1) / 2;
    line += ` C ${cx.toFixed(1)} ${y0.toFixed(1)}, ${cx.toFixed(1)} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  return { line, area };
}

export function EqualizerModal() {
  const { eqOpen, setEqOpen, settings, updateSettings, currentIsDrm } = useAppStore();
  const bands = settings.eqBands?.length === EQ_FREQS.length ? settings.eqBands : PRESETS[0].bands;
  const { line, area } = buildCurvePath(bands, 520, 110);

  const setBand = (idx: number, val: number) => {
    const next = [...bands];
    next[idx] = val;
    updateSettings({ eqEnabled: true, eqPreset: "custom", eqBands: next });
  };

  return (
    <AnimatePresence>
      {eqOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setEqOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[600px] rounded-[22px] glass-surface p-6"
          >
            {/* Шапка */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <h2 className="text-base font-semibold text-white">10-полосный эквалайзер</h2>
                <button
                  type="button"
                  onClick={() => updateSettings({ eqEnabled: !settings.eqEnabled })}
                  className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    settings.eqEnabled ? "bg-[#30d158]" : "bg-white/[0.16]"
                  }`}
                >
                  <div
                    className={`w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                      settings.eqEnabled ? "translate-x-4.5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => updateSettings({ eqPreset: "flat", eqBands: [...PRESETS[0].bands] })}
                  title="Сбросить в 0 дБ"
                  className="h-7 px-2.5 rounded-lg bg-white/[0.06] border border-white/[0.1] text-[11.5px] text-white/70 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Сброс</span>
                </button>
                <button
                  onClick={() => setEqOpen(false)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Пресеты */}
            {currentIsDrm && (
              <div className="mb-4 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/25 text-[11.5px] text-amber-200">
                Сейчас играет DRM-трек — браузерный движок блокирует Web Audio EQ для защищённых потоков. На обычных треках эквалайзер работает в реальном времени.
              </div>
            )}
            <div className="flex flex-wrap gap-1.5 mb-5">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => updateSettings({ eqEnabled: true, eqPreset: p.id, eqBands: [...p.bands] })}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    settings.eqPreset === p.id && settings.eqEnabled
                      ? "bg-[color-mix(in_srgb,var(--accent)_22%,transparent)] border-[color-mix(in_srgb,var(--accent)_55%,transparent)] text-white"
                      : "bg-white/[0.04] border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.09]"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            {/* Живая SVG-кривая АЧХ */}
            <div className={`rounded-2xl bg-black/25 border border-white/[0.07] p-3 mb-5 transition-opacity ${settings.eqEnabled ? "opacity-100" : "opacity-40"}`}>
              <svg viewBox="0 0 520 110" className="w-full h-[96px] overflow-visible">
                <defs>
                  <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line x1="0" y1="55" x2="520" y2="55" stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
                <path d={area} fill="url(#eqFill)" />
                <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>

            {/* 10 вертикальных ползунков */}
            <div className={`grid grid-cols-10 gap-2 transition-opacity ${settings.eqEnabled ? "opacity-100" : "opacity-45"}`}>
              {bands.map((val, i) => (
                <div key={LABELS[i]} className="flex flex-col items-center gap-2">
                  <span className="text-[10px] text-white/55 tabular h-4">
                    {val > 0 ? `+${val}` : val}
                  </span>
                  <div className="h-32 flex items-center justify-center">
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={val}
                      onChange={(e) => setBand(i, Number(e.target.value))}
                      style={{ writingMode: "vertical-lr", direction: "rtl" }}
                      className="h-28 w-4 accent-[var(--accent)] cursor-pointer"
                    />
                  </div>
                  <span className="text-[10.5px] font-medium text-white/50 tabular">{LABELS[i]}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
