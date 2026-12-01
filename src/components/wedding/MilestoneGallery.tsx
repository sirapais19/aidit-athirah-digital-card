import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";

const AUTO_SLIDE_MS = 4000;
const RESUME_AFTER_MS = 6000;

type MilestoneGalleryProps = {
  images: string[];
  alt: string;
  focus?: string;
  className?: string;
};

/**
 * Gambar milestone. Kalau ada lebih daripada satu gambar, ia jadi
 * carousel yang auto-slide dan boleh di-swipe (kiri/kanan).
 * Auto-slide berhenti sementara bila user sentuh/scroll, dan hanya
 * berjalan bila card nampak di skrin.
 *
 * Setiap gambar boleh ditekan untuk buka pratonton penuh.
 */
const MilestoneGallery = ({ images, alt, focus, className }: MilestoneGalleryProps) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const resumeTimer = useRef<number>();
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || images.length < 2) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [images.length]);

  useEffect(() => {
    if (images.length < 2 || paused || !inView) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const id = window.setInterval(() => {
      const el = trackRef.current;
      if (!el) return;
      const index = Math.round(el.scrollLeft / el.clientWidth);
      const next = (index + 1) % images.length;
      el.scrollTo({ left: el.clientWidth * next, behavior: "smooth" });
    }, AUTO_SLIDE_MS);

    return () => window.clearInterval(id);
  }, [images.length, paused, inView]);

  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);

  useEffect(() => {
    if (previewIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
        return;
      }

      // Run in the capture phase so Escape closes the preview only, not the
      // whole Memory Journey underneath.
      event.stopPropagation();

      if (event.key === "Escape") setPreviewIndex(null);
      if (event.key === "ArrowLeft") {
        setPreviewIndex((current) =>
          current === null ? null : (current - 1 + images.length) % images.length,
        );
      }
      if (event.key === "ArrowRight") {
        setPreviewIndex((current) =>
          current === null ? null : (current + 1) % images.length,
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [previewIndex, images.length]);

  const goToPreview = (direction: number) => {
    setPreviewIndex((current) =>
      current === null ? null : (current + direction + images.length) % images.length,
    );
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointerStartRef.current = { x: event.clientX, y: event.clientY, time: Date.now() };
    setPaused(true);
  };

  const handleImageClick = (index: number, event: ReactMouseEvent<HTMLButtonElement>) => {
    // Keyboard activation has no pointer movement.
    if (event.detail === 0) {
      setPreviewIndex(index);
      return;
    }

    const start = pointerStartRef.current;
    if (
      start &&
      Date.now() - start.time < 800 &&
      (Math.abs(event.clientX - start.x) > 12 || Math.abs(event.clientY - start.y) > 12)
    ) {
      return;
    }

    setPreviewIndex(index);
  };

  const lightbox =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {previewIndex !== null && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Pratonton gambar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setPreviewIndex(null)}
                className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
              >
                <button
                  type="button"
                  onClick={() => setPreviewIndex(null)}
                  className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
                  aria-label="Tutup gambar"
                >
                  <X className="h-5 w-5" />
                </button>

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        goToPreview(-1);
                      }}
                      className="absolute left-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:left-5"
                      aria-label="Gambar sebelumnya"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        goToPreview(1);
                      }}
                      className="absolute right-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:right-5"
                      aria-label="Gambar seterusnya"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}

                <motion.figure
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  onClick={(event) => event.stopPropagation()}
                  className="max-h-[86svh] w-full max-w-[720px] text-center"
                >
                  <img
                    src={images[previewIndex]}
                    alt={`${alt} ${images.length > 1 ? previewIndex + 1 : ""}`.trim()}
                    className="mx-auto max-h-[78svh] w-auto max-w-full rounded-[18px] object-contain shadow-2xl"
                  />
                  <figcaption className="mt-3 font-serif text-sm italic text-white/70">
                    {alt}
                    {images.length > 1 ? ` · ${previewIndex + 1}/${images.length}` : ""}
                  </figcaption>
                </motion.figure>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )
      : null;

  if (images.length === 0) return null;

  if (images.length === 1) {
    return (
      <>
        <button
          type="button"
          onClick={() => setPreviewIndex(0)}
          className="group relative block w-full cursor-zoom-in overflow-hidden"
          aria-label="Lihat gambar penuh"
        >
          <img
            src={images[0]}
            alt={alt}
            loading="lazy"
            style={{ objectPosition: focus ?? "50% 50%" }}
            className={className}
          />
          <span className="pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/55 text-white opacity-70 backdrop-blur-sm transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            <Maximize2 className="h-3.5 w-3.5" />
          </span>
        </button>
        {lightbox}
      </>
    );
  }

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const index = Math.round(el.scrollLeft / el.clientWidth);
    setActive(Math.min(images.length - 1, Math.max(0, index)));
  };

  const goTo = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: el.clientWidth * index, behavior: "smooth" });
    setActive(index);
  };

  const resumeAutoSlideSoon = () => {
    window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), RESUME_AFTER_MS);
  };

  return (
    <div ref={rootRef} className="group relative">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerUp={resumeAutoSlideSoon}
        onPointerCancel={resumeAutoSlideSoon}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((src, index) => (
          <button
            key={`${src}-${index}`}
            type="button"
            onClick={(event) => handleImageClick(index, event)}
            className="w-full shrink-0 snap-center cursor-zoom-in focus:outline-none"
            aria-label={`Lihat gambar ${index + 1} daripada ${images.length}`}
          >
            <img
              src={src}
              alt={`${alt} ${index + 1}`}
              loading="lazy"
              draggable={false}
              style={{ objectPosition: focus ?? "50% 50%" }}
              className={className}
            />
          </button>
        ))}
      </div>

      <span className="pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/55 text-white opacity-70 backdrop-blur-sm transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
        <Maximize2 className="h-3.5 w-3.5" />
      </span>

      <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-1">
        {images.map((src, index) => (
          <button
            key={`dot-${src}-${index}`}
            type="button"
            onClick={() => goTo(index)}
            aria-label={`Gambar ${index + 1} daripada ${images.length}`}
            aria-current={index === active}
            className="flex h-6 w-6 items-center justify-center"
          >
            <span
              className={`h-1.5 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.4)] transition-all duration-200 ${
                index === active ? "w-4 bg-white" : "w-1.5 bg-white/60"
              }`}
            />
          </button>
        ))}
      </div>

      {lightbox}
    </div>
  );
};

export default MilestoneGallery;
