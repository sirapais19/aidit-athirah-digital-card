import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Download, ImagePlus, Loader2, Plus, Sparkles, X } from "lucide-react";
import {
  renderPhotoStrip,
  STRIP_LAYOUTS,
  type StripLayoutId,
} from "@/lib/photoStripRenderer";

type Shot = { blob: Blob; url: string };

const MAX_SHOTS = 7;

const layoutPreviewStyle = (id: StripLayoutId): React.CSSProperties => {
  switch (id) {
    case "strip-3":
      return {
        background: "repeating-linear-gradient(180deg,#dbe2ec 0 8px,#fff 8px 11px)",
      };
    case "strip-4":
      return {
        background: "repeating-linear-gradient(180deg,#e8ddc9 0 6px,#fff 6px 9px)",
      };
    case "card-4":
      return {
        background:
          "linear-gradient(90deg,#dbe2ec 0 48%,#fff 48% 52%,#e8ddc9 52% 100%)",
      };
    case "polaroid-3":
      return {
        background:
          "radial-gradient(circle at 30% 30%,#fff 0 17%,transparent 18%),radial-gradient(circle at 68% 62%,#fff 0 17%,transparent 18%),linear-gradient(135deg,#dbe2ec,#e8ddc9)",
      };
    case "film-4":
      return {
        background: "repeating-linear-gradient(90deg,#2d3442 0 4px,#dbe2ec 4px 9px)",
      };
    case "grid-6":
    default:
      return {
        background:
          "linear-gradient(90deg,#dbe2ec 0 32%,#fff 32% 34%,#e8ddc9 34% 66%,#fff 66% 68%,#d6e2d8 68% 100%)",
      };
  }
};

const PhotoStripBuilder = ({
  initialShots,
  initialLayout,
  onClose,
  onPost,
}: {
  initialShots: Blob[];
  initialLayout: StripLayoutId;
  onClose: () => void;
  onPost: (blob: Blob) => void;
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef("");
  const shotsRef = useRef<Shot[]>([]);

  const [shots, setShots] = useState<Shot[]>(() =>
    initialShots.map((blob) => ({ blob, url: URL.createObjectURL(blob) })),
  );
  const [layoutId, setLayoutId] = useState<StripLayoutId>(initialLayout);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    shotsRef.current = shots;
  }, [shots]);

  useEffect(() => {
    return () => {
      shotsRef.current.forEach((shot) => URL.revokeObjectURL(shot.url));
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (shots.length === 0) {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = "";
      }
      setPreviewBlob(null);
      setPreviewUrl("");
      setRendering(false);
      setError("");
      return;
    }

    let cancelled = false;
    setRendering(true);
    setError("");

    void renderPhotoStrip(shots.map((shot) => shot.blob), layoutId)
      .then((blob) => {
        if (cancelled) return;
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        setPreviewBlob(blob);
        setPreviewUrl(url);
      })
      .catch((renderError: unknown) => {
        if (cancelled) return;
        console.error("Failed to render photo strip:", renderError);
        setError("Strip gagal dijana. Cuba layout lain atau tambah gambar.");
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shots, layoutId]);

  const layout = STRIP_LAYOUTS.find((item) => item.id === layoutId) ?? STRIP_LAYOUTS[0];

  const addFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    event.target.value = "";

    const remaining = MAX_SHOTS - shots.length;
    const next = files.slice(0, remaining).map((file) => ({
      blob: file,
      url: URL.createObjectURL(file),
    }));

    if (next.length > 0) {
      setShots((current) => [...current, ...next]);
    }
  };

  const removeShot = (index: number) => {
    setShots((current) => {
      const target = current[index];
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  };

  const saveStrip = async () => {
    if (!previewBlob) return;

    const file = new File([previewBlob], "aidit-athirah-photo-strip.jpg", {
      type: "image/jpeg",
    });
    const shareNavigator = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
      share?: (data: ShareData) => Promise<void>;
    };

    if (shareNavigator.canShare?.({ files: [file] }) && shareNavigator.share) {
      try {
        await shareNavigator.share({
          files: [file],
          title: "Aidit & Athirah",
          text: "Memori dari majlis Aidit & Athirah.",
        });
        return;
      } catch {
        // User cancelled or sharing is not available; fall back to download.
      }
    }

    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = "aidit-athirah-photo-strip.jpg";
    link.click();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[93] flex flex-col bg-[#f9f7f1]"
    >
      <header className="flex flex-none items-center gap-3 border-b border-[#e4dccb] bg-white/70 px-4 py-3 backdrop-blur-md">
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e4dccb] bg-white/80 text-slate-500"
          aria-label="Tutup photo strip"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="font-mono text-[7px] uppercase tracking-[0.22em] text-slate-400">
            Step 3 · Susun gambar
          </p>
          <h2 className="mt-0.5 font-display text-xl text-slate-700">Your photo strip</h2>
        </div>
        <span className="w-9" />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-4">
        <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-slate-400">
          Pilih sehingga {MAX_SHOTS} gambar · {shots.length}/{MAX_SHOTS}
        </p>
        <h1 className="mt-1 font-display text-2xl text-slate-700">Pilih gambar untuk strip</h1>
        <p className="mt-1 font-serif text-sm italic leading-relaxed text-slate-500">
          Layout yang dipilih guna {layout.slots} gambar. Kalau kurang, gambar akan berulang.
        </p>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-[72px] w-[58px] flex-none flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#72809c]/45 bg-white/55 text-[#7d889c]"
          >
            <Plus className="h-4 w-4" />
            <span className="font-mono text-[5.5px] uppercase tracking-[0.04em]">Dari telefon</span>
          </button>

          {shots.map((shot, index) => (
            <div
              key={shot.url}
              className="relative h-[72px] w-[58px] flex-none overflow-hidden rounded-xl border-2 border-white shadow-sm"
            >
              <img src={shot.url} alt={`Gambar ${index + 1}`} className="h-full w-full object-cover" />
              <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white/90 font-mono text-[6px] font-semibold text-slate-600">
                {index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeShot(index)}
                className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/65 text-white"
                aria-label={`Buang gambar ${index + 1}`}
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          ))}

          {shots.length < MAX_SHOTS && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-[72px] w-[46px] flex-none flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#e4dccb] bg-white/40 text-[#a2aabb]"
              aria-label="Tambah gambar"
            >
              <ImagePlus className="h-4 w-4" />
              <span className="font-mono text-[5px] uppercase tracking-[0.04em]">Tambah</span>
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between">
          <p className="font-mono text-[7px] uppercase tracking-[0.18em] text-slate-400">Layout</p>
          <p className="font-mono text-[6px] uppercase tracking-[0.08em] text-slate-400">
            {layout.slots} slot
          </p>
        </div>

        <div className="mt-2 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {STRIP_LAYOUTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayoutId(item.id)}
              className={`flex w-[64px] flex-none flex-col items-center gap-1 rounded-xl border bg-white/60 p-1.5 text-[#8a93a4] transition-colors ${
                layoutId === item.id
                  ? "border-[#c9a86a] bg-white shadow-[0_0_0_2px_rgba(201,168,106,0.16)]"
                  : "border-[#e4dccb] hover:bg-white"
              }`}
            >
              <span
                className="block h-11 w-full rounded-md"
                style={layoutPreviewStyle(item.id)}
              />
              <span className="font-mono text-[5.5px] uppercase tracking-[0.02em]">{item.name}</span>
            </button>
          ))}
        </div>

        <div className="mt-2 flex justify-center">
          {shots.length === 0 ? (
            <div className="w-full rounded-[22px] border border-white/90 bg-white/60 px-5 py-9 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-[#72809c]/70" />
              <p className="mt-2 text-sm font-medium text-slate-600">Belum ada gambar.</p>
              <p className="mt-1 font-serif text-sm italic text-slate-500">
                Tambah dari telefon atau ambil gambar melalui photobooth.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#72809c] px-4 py-2.5 text-[11px] font-medium text-white"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Tambah gambar
              </button>
            </div>
          ) : (
            <div className="relative w-full max-w-[260px] rounded-[14px] bg-white p-1.5 shadow-[0_18px_36px_rgba(80,88,110,0.18)]">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Preview photo strip"
                  className="max-h-[36svh] w-full rounded-[10px] object-contain"
                />
              )}
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center rounded-[14px] bg-white/70 backdrop-blur-[1px]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#72809c]" />
                </div>
              )}
            </div>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-center text-xs text-rose-700">
            {error}
          </p>
        )}

        <p className="mt-3 text-center font-serif text-[11px] italic leading-relaxed text-slate-400">
          Gambar akhir akan disimpan sebagai satu gambar dalam galeri kenangan.
        </p>
      </div>

      <div className="flex flex-none gap-2 border-t border-[#e4dccb] bg-white/80 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
        <button
          type="button"
          onClick={() => void saveStrip()}
          disabled={!previewBlob || rendering}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          Save / share
        </button>
        <button
          type="button"
          onClick={() => {
            if (previewBlob) onPost(previewBlob);
          }}
          disabled={!previewBlob || rendering}
          className="flex flex-[1.35] items-center justify-center gap-1.5 rounded-full bg-[#72809c] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#64728e] disabled:opacity-50"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          Post to album
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={addFiles}
      />
    </motion.div>
  );
};

export default PhotoStripBuilder;
