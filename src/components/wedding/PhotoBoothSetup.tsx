import { useState } from "react";
import { motion } from "framer-motion";
import { Camera, Check, Frame, Sparkles, Users, X } from "lucide-react";

export type PhotoBoothMode = "strip-3" | "card-4" | "pose-4";

const modes: Array<{
  id: PhotoBoothMode;
  name: string;
  caption: string;
  note: string;
  icon: typeof Camera;
}> = [
  {
    id: "strip-3",
    name: "Strip",
    caption: "3 gambar",
    note: "2×6 strip",
    icon: Sparkles,
  },
  {
    id: "card-4",
    name: "Card",
    caption: "4 gambar",
    note: "4×6 card",
    icon: Frame,
  },
  {
    id: "pose-4",
    name: "Pose",
    caption: "4 pose",
    note: "Peace · Heart · Silly · Duo",
    icon: Users,
  },
];

const PhotoBoothSetup = ({
  onStart,
  onClose,
}: {
  onStart: (mode: PhotoBoothMode) => void;
  onClose: () => void;
}) => {
  const [selected, setSelected] = useState<PhotoBoothMode>("strip-3");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[94] flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 32, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 24, opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.25 }}
        onClick={(event) => event.stopPropagation()}
        className="relative max-h-[92svh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] border border-white/80 bg-[#f9f7f1] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px]"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-slate-500"
          aria-label="Tutup"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
          The camera counts you down
        </p>
        <h2 className="mt-1 font-display text-2xl text-slate-700">Pilih gaya booth</h2>
        <p className="mt-1 font-serif text-sm italic leading-relaxed text-slate-500">
          Kamera akan kira 3-2-1 dan ambil gambar automatik.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {modes.map((mode) => {
            const Icon = mode.icon;
            const active = selected === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSelected(mode.id)}
                className={`relative flex min-h-[142px] flex-col items-center justify-center gap-2 rounded-[18px] border p-3 text-center transition-all ${
                  active
                    ? "border-[#c9a86a] bg-white shadow-[0_0_0_2px_rgba(201,168,106,0.2)]"
                    : "border-white/95 bg-white/65 hover:bg-white"
                }`}
              >
                {active && (
                  <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#c9a86a] text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full border ${
                    active
                      ? "border-[#e4dccb] bg-[#f5efe2] text-[#b38f52]"
                      : "border-[#e4dccb] bg-white/80 text-[#9aa3b4]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-semibold text-slate-700">{mode.name}</span>
                <span className="font-serif text-[11px] italic text-slate-500">{mode.caption}</span>
                <span className="font-mono text-[6px] uppercase tracking-[0.08em] text-slate-400">
                  {mode.note}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-[14px] border border-dashed border-[#dcc9a3] bg-[#f5efe2]/60 px-3 py-2.5 text-center">
          <p className="font-serif text-[12px] italic leading-relaxed text-[#8d7d64]">
            Pose challenge guna pose asal: Peace ✌️ · Heart 🫶 · Silly 😜 · Duo 🤝
          </p>
        </div>

        <button
          type="button"
          onClick={() => onStart(selected)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#64728e]"
        >
          <Camera className="h-4 w-4" />
          Start the booth
        </button>

        <p className="mt-2 text-center font-serif text-[11px] italic text-slate-400">
          Kamera vintage single masih ada di tile “Ambil Foto”.
        </p>
      </motion.div>
    </motion.div>
  );
};

export default PhotoBoothSetup;
