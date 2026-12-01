import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import WeddingLogo from "@/components/wedding/WeddingLogo";

type ThankYouPopupProps = {
  open: boolean;
  title?: string;
  message: string;
  detail?: string;
  onClose: () => void;
  autoCloseMs?: number;
};

const ThankYouPopup = ({
  open,
  title = "Terima kasih!",
  message,
  detail,
  onClose,
  autoCloseMs,
}: ThankYouPopupProps) => {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || !autoCloseMs) return;
    const timer = window.setTimeout(() => onCloseRef.current(), autoCloseMs);
    return () => window.clearTimeout(timer);
  }, [open, autoCloseMs]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/45 px-5 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[330px] rounded-[26px] border border-[#e4dccb] bg-[#f9f7f1] p-6 text-center shadow-[0_24px_70px_rgba(20,28,40,0.35)]"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600">
              <Check className="h-7 w-7" />
            </div>
            <p className="mt-4 font-mono text-[8px] uppercase tracking-[0.22em] text-[#a8895e]">
              Dengan kasih
            </p>
            <h2 className="mt-1 font-display text-2xl text-slate-700">{title}</h2>
            <p className="mt-2 font-serif text-sm italic leading-relaxed text-slate-500">
              {message}
            </p>
            {detail && <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{detail}</p>}

            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full rounded-full bg-[#72809c] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#64728e]"
            >
              OK
            </button>

            <div className="mt-3 flex items-center justify-center gap-2 text-[#c9a86a]">
              <span className="h-px w-6 bg-[#e4dccb]" />
              <WeddingLogo className="h-3 w-4" />
              <span className="h-px w-6 bg-[#e4dccb]" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ThankYouPopup;
