import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Check, ImagePlus, Instagram, Loader2, X } from "lucide-react";
import {
  STORY_TEMPLATES,
  getStoryTemplateById,
} from "@/data/igStoryTemplates";
import { getStoryThumbnailUrl } from "@/lib/igStoryRenderer";

const IgStoryPicker = ({
  open,
  selectedTemplateId,
  applying,
  error,
  onSelectTemplate,
  onPickFromGallery,
  onOpenCamera,
  onClose,
}: {
  open: boolean;
  selectedTemplateId: string;
  applying: boolean;
  error: string;
  onSelectTemplate: (id: string) => void;
  onPickFromGallery: () => void;
  onOpenCamera: () => void;
  onClose: () => void;
}) => {
  const templates = useMemo(
    () =>
      STORY_TEMPLATES.map((template) => ({
        ...template,
        thumbnailUrl: getStoryThumbnailUrl(template),
      })),
    [],
  );
  const selected = getStoryTemplateById(selectedTemplateId) ?? STORY_TEMPLATES[0];

  return (
    <AnimatePresence>
      {open && (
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
            className="relative flex max-h-[90svh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[28px] border border-white/80 bg-[#f9f7f1] shadow-2xl sm:rounded-[28px]"
          >
            <div className="flex items-start justify-between border-b border-slate-200/70 px-5 pb-3.5 pt-5">
              <div>
                <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
                  <Instagram className="h-3 w-3" />
                  IG Story
                </p>
                <h2 className="mt-0.5 font-display text-2xl text-slate-700">
                  Pilih template story
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Saiz 9:16 — sedia untuk Instagram Story.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-slate-500"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 content-start gap-3 overflow-y-auto p-5">
              {templates.map((template) => {
                const isSelected = selectedTemplateId === template.id;
                return (
                  <button
                    key={template.id}
                    type="button"
                    disabled={applying}
                    onClick={() => onSelectTemplate(template.id)}
                    className={`group relative overflow-hidden rounded-[18px] border bg-white p-1.5 text-left transition-all disabled:opacity-60 ${
                      isSelected
                        ? "border-[#c9a86a] ring-2 ring-[#c9a86a]/40"
                        : "border-white/90 hover:border-slate-300"
                    }`}
                  >
                    <div className="relative overflow-hidden rounded-[12px] bg-[#ece8df]">
                      <img
                        src={template.thumbnailUrl}
                        alt={template.name}
                        className="aspect-[9/16] w-full object-cover"
                      />
                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#c9a86a] text-white shadow">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 truncate px-1 text-xs font-semibold text-slate-700">
                      {template.name}
                    </p>
                    <p className="truncate px-1 pb-0.5 text-[10px] text-slate-400">
                      {template.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-slate-200/70 bg-white/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {error && (
                <p
                  role="alert"
                  className="mb-2.5 rounded-xl bg-rose-50 px-3 py-2 text-center text-[11px] text-rose-700"
                >
                  {error}
                </p>
              )}
              <p className="mb-2.5 text-center text-[11px] text-slate-500">
                Template dipilih: <b className="text-slate-600">{selected.name}</b>
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={applying}
                  onClick={onOpenCamera}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-[#72809c] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#64728e] disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Ambil foto
                </button>
                <button
                  type="button"
                  disabled={applying}
                  onClick={onPickFromGallery}
                  className="flex items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#72809c]" />
                  Dari galeri
                </button>
              </div>
            </div>

            {applying && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/70 backdrop-blur-[2px]">
                <Loader2 className="h-6 w-6 animate-spin text-[#72809c]" />
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">
                  Menyediakan story...
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default IgStoryPicker;
