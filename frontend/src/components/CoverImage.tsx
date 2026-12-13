import { Disc3 } from "lucide-react";
import { useEffect, useState } from "react";

interface Props {
  src?: string | null;
  fallback?: string | null;
  alt?: string;
  className?: string;
}

/**
 * Обложка с автоматическим откатом размера CDN (-t500x500 -> -t200x200 -> -large -> fallback)
 * и плавным появлением без рывков.
 */
export function CoverImage({ src, fallback, alt = "", className = "w-full h-full object-cover" }: Props) {
  const [candidates, setCandidates] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const list: string[] = [];
    const push = (u?: string | null) => {
      if (u && !list.includes(u)) list.push(u);
    };
    if (src) {
      push(src);
      if (src.includes("-t500x500.")) push(src.replace("-t500x500.", "-t200x200."));
      if (src.includes("-t500x500.") || src.includes("-t200x200.")) {
        push(src.replace(/-t\d+x\d+\./, "-large."));
      }
    }
    if (fallback) {
      push(fallback);
      if (fallback.includes("-t500x500.") || fallback.includes("-t200x200.")) {
        push(fallback.replace(/-t\d+x\d+\./, "-large."));
      }
    }
    setCandidates(list);
    setIdx(0);
    setLoaded(false);
  }, [src, fallback]);

  const currentUrl = candidates[idx];

  if (!currentUrl) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-[color-mix(in_srgb,var(--accent)_18%,transparent)] text-white/30">
        <Disc3 className="w-1/3 h-1/3 max-w-10 max-h-10" />
      </div>
    );
  }

  return (
    <img
      src={currentUrl}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => {
        setLoaded(false);
        setIdx((i) => i + 1);
      }}
      className={`${className} transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
    />
  );
}
