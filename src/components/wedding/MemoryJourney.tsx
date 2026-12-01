import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  Heart,
  MapPin,
  MessageCircle,
  Plane,
  Send,
  X,
} from "lucide-react";
import { milestones } from "@/data/milestones";
import MilestoneGallery from "@/components/wedding/MilestoneGallery";
import WeddingLogo from "@/components/wedding/WeddingLogo";
import ThankYouPopup from "@/components/wedding/ThankYouPopup";
import { supabase } from "@/lib/supabase";
import { getVisitorId } from "@/lib/tracking";
import { cooldownMessage, getCooldownRemaining, markCooldown } from "@/lib/cooldown";

const roadPath =
  "M 170 -20 C 10 90, 10 220, 170 300 C 330 380, 330 500, 170 580 C 10 660, 10 780, 170 860 C 330 940, 330 1060, 170 1140 C 10 1220, 10 1320, 170 1420";

const likedStorageKey = "journey-liked-v1";

type JourneyStat = {
  likes: number;
  comments: number;
};

type JourneyComment = {
  id: string;
  name: string;
  message: string;
  created_at: string;
};

const journeyKeyFor = (index: number) =>
  `journey-${String(index + 1).padStart(2, "0")}`;

const formatCommentDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ms-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const readLikedKeys = (): Record<string, boolean> => {
  try {
    const raw = window.localStorage.getItem(likedStorageKey);
    const keys = raw ? (JSON.parse(raw) as string[]) : [];
    if (!Array.isArray(keys)) return {};
    return Object.fromEntries(keys.map((key) => [key, true]));
  } catch {
    return {};
  }
};

const MemoryJourney = ({
  onClose,
  guestName,
}: {
  onClose: () => void;
  guestName?: string;
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeMomentRef = useRef<{ key: string; title: string } | null>(null);
  const [progress, setProgress] = useState(0);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [stats, setStats] = useState<Record<string, JourneyStat>>({});
  const [likedKeys, setLikedKeys] = useState<Record<string, boolean>>(() => readLikedKeys());
  const [interactionsError, setInteractionsError] = useState(false);
  const [activeMoment, setActiveMoment] = useState<{ key: string; title: string } | null>(null);
  const [comments, setComments] = useState<JourneyComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsLoadError, setCommentsLoadError] = useState("");
  const [commentName, setCommentName] = useState(
    guestName && guestName !== "Dear Guest" ? guestName : "",
  );
  const [commentMessage, setCommentMessage] = useState("");
  const [commentError, setCommentError] = useState("");
  const [commentSaving, setCommentSaving] = useState(false);
  const [thankYou, setThankYou] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    activeMomentRef.current = activeMoment;
  }, [activeMoment]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activeMomentRef.current) {
        setActiveMoment(null);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    try {
      const keys = Object.keys(likedKeys).filter((key) => likedKeys[key]);
      window.localStorage.setItem(likedStorageKey, JSON.stringify(keys));
    } catch {
      // Storage blocked; likes still work for this session.
    }
  }, [likedKeys]);

  useEffect(() => {
    let active = true;

    void supabase
      .from("journey_stats")
      .select("journey_key, likes, comments")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.warn("Journey stats unavailable:", error.message);
          return;
        }
        const next: Record<string, JourneyStat> = {};
        (data as Array<{ journey_key: string; likes: number | string; comments: number | string }> | null)?.forEach(
          (row) => {
            next[row.journey_key] = {
              likes: Number(row.likes) || 0,
              comments: Number(row.comments) || 0,
            };
          },
        );
        setStats(next);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
    setHasScrolled(el.scrollTop > 30);
  };

  const handleLike = async (key: string) => {
    const wasLiked = Boolean(likedKeys[key]);
    const previousLikes = stats[key]?.likes ?? 0;
    const previousComments = stats[key]?.comments ?? 0;

    setLikedKeys((previous) => ({ ...previous, [key]: !wasLiked }));
    setStats((previous) => ({
      ...previous,
      [key]: {
        likes: Math.max(0, previousLikes + (wasLiked ? -1 : 1)),
        comments: previousComments,
      },
    }));

    const { data, error } = await supabase.rpc("toggle_journey_like", {
      p_journey_key: key,
      p_visitor_id: getVisitorId(),
    });

    if (error) {
      console.warn("Journey like failed:", error.message);
      setInteractionsError(true);
      setLikedKeys((previous) => ({ ...previous, [key]: wasLiked }));
      setStats((previous) => ({
        ...previous,
        [key]: { likes: previousLikes, comments: previousComments },
      }));
      return;
    }

    const result = (data ?? null) as { liked?: boolean; likes?: number } | null;

    if (typeof result?.liked === "boolean") {
      setLikedKeys((previous) => ({ ...previous, [key]: result.liked as boolean }));
    }

    if (typeof result?.likes === "number") {
      setStats((previous) => ({
        ...previous,
        [key]: {
          likes: result.likes as number,
          comments: previous[key]?.comments ?? previousComments,
        },
      }));
    }

    if (!wasLiked) {
      setThankYou({
        title: "Terima kasih!",
        message: "Suka anda pada journey kami telah direkodkan.",
      });
    }
  };

  const loadComments = async (key: string) => {
    setCommentsLoading(true);
    setCommentsLoadError("");

    const { data, error } = await supabase
      .from("journey_comments")
      .select("id, name, message, created_at")
      .eq("journey_key", key)
      .eq("is_visible", true)
      .order("created_at", { ascending: false })
      .limit(40);

    setCommentsLoading(false);

    if (error) {
      console.warn("Journey comments unavailable:", error.message);
      setCommentsLoadError("Komen belum diaktifkan. Sila hubungi pengantin.");
      setComments([]);
      return;
    }

    setComments((data ?? []) as JourneyComment[]);
  };

  const openComments = (key: string, title: string) => {
    setActiveMoment({ key, title });
    setCommentMessage("");
    setCommentError("");
    setComments([]);
    void loadComments(key);
  };

  const handleCommentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeMoment) return;

    const cleanName = commentName.trim().slice(0, 60);
    const cleanMessage = commentMessage.trim().slice(0, 500);

    if (!cleanName || cleanMessage.length < 2) {
      setCommentError("Sila isi nama dan komen anda.");
      return;
    }

    const cooldown = getCooldownRemaining("journey-comment");
    if (cooldown > 0) {
      setCommentError(cooldownMessage(cooldown));
      return;
    }

    setCommentSaving(true);
    setCommentError("");

    const { error } = await supabase.from("journey_comments").insert({
      journey_key: activeMoment.key,
      visitor_id: getVisitorId(),
      name: cleanName,
      message: cleanMessage,
      is_visible: true,
    });

    setCommentSaving(false);

    if (error) {
      console.error("Failed to save journey comment:", error.message);
      setCommentError(
        error.message.includes("Sila tunggu")
          ? "Sila tunggu sebentar sebelum menghantar komen lagi."
          : "Komen gagal dihantar. Sila cuba lagi.",
      );
      return;
    }

    markCooldown("journey-comment", 15000);
    setCommentMessage("");
    setStats((previous) => ({
      ...previous,
      [activeMoment.key]: {
        likes: previous[activeMoment.key]?.likes ?? 0,
        comments: (previous[activeMoment.key]?.comments ?? 0) + 1,
      },
    }));
    setThankYou({
      title: "Terima kasih!",
      message: "Komen anda telah dipaparkan pada journey kami.",
    });

    await loadComments(activeMoment.key);
  };

  return (
    <motion.section
      role="dialog"
      aria-modal="true"
      aria-label="Memory journey Aidit dan Athirah"
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-[#f9f7f1] text-slate-700"
    >
      {/* Paper texture */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_8%,rgba(255,255,255,0.95),transparent_34%),radial-gradient(circle_at_88%_22%,rgba(196,173,140,0.22),transparent_30%),radial-gradient(circle_at_12%_78%,rgba(160,174,163,0.2),transparent_34%),linear-gradient(180deg,#fbf9f3,#f5f0e5)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:radial-gradient(rgba(90,75,55,0.9)_1px,transparent_1px)] [background-size:22px_22px]" />

      <header className="relative z-20 shrink-0 border-b border-[#e8dfcd]/80 bg-[#faf8f2]/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[460px] items-start justify-between gap-3 px-4 pb-3 pt-4">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-[#a9926f]">
              Peta kenangan kami
            </p>
            <h2 className="mt-1 font-display text-[1.7rem] leading-none text-slate-700">
              Peta Kita
            </h2>
            <p className="mt-1.5 font-serif text-xs italic leading-none text-slate-500">
              dari pertama kenal sampai hari ini
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e2d9c7] bg-white/70 text-slate-500 transition-colors hover:bg-white"
            aria-label="Tutup memory journey"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="h-[3px] w-full bg-[#ece4d4]">
          <div
            className="h-full rounded-r-full bg-[#72809c] transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative z-10 flex-1 overflow-y-auto overscroll-contain scroll-smooth"
      >
        <div className="relative mx-auto w-full max-w-[460px] px-4 pb-24 pt-5">
          {/* Winding road */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 340 1400"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={roadPath}
              fill="none"
              stroke="#eee2c9"
              strokeWidth="20"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={roadPath}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray="6 15"
              opacity="0.95"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {interactionsError && (
            <div className="relative mb-3 rounded-[14px] border border-amber-200 bg-amber-50/90 px-3 py-2 text-center text-[10px] leading-relaxed text-amber-800">
              Like &amp; komen belum diaktifkan. Sila hubungi pengantin.
            </div>
          )}

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.5 }}
            className="relative mx-auto max-w-[310px] rounded-[24px] border border-[#e7dfcf] bg-white/78 px-5 py-4 text-center shadow-sm backdrop-blur-[2px]"
          >
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#72809c]/10 text-[#72809c]">
              <Plane className="h-4 w-4 rotate-45" />
            </span>
            <p className="mt-3 font-serif text-[15px] italic leading-relaxed text-slate-600">
              Setiap langkah ada cerita. Scroll untuk ikut perjalanan kecil yang bawa kami
              sampai ke hari ini.
            </p>
          </motion.div>

          <div className="relative mt-7 space-y-7">
            {milestones.map((milestone, index) => {
              const isLeft = index % 2 === 0;
              const journeyKey = journeyKeyFor(index);
              const momentStats = stats[journeyKey];
              const images =
                milestone.images && milestone.images.length > 0
                  ? milestone.images
                  : milestone.image
                    ? [milestone.image]
                    : [];
              return (
                <motion.article
                  key={`${milestone.date}-${milestone.title}`}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className={`relative w-[84%] ${isLeft ? "mr-auto" : "ml-auto"}`}
                >
                  <div
                    className={`relative rounded-[22px] border border-[#e3dccd] bg-white/88 p-2.5 shadow-[0_16px_40px_rgba(90,95,110,0.10)] backdrop-blur-[2px] ${
                      isLeft ? "-rotate-[1.2deg]" : "rotate-[1.2deg]"
                    }`}
                  >
                    <span
                      className={`absolute -top-2 h-4 w-12 rounded-[2px] bg-[#e8dcc4]/85 ${
                        isLeft ? "left-5 rotate-[-5deg]" : "right-5 rotate-[5deg]"
                      }`}
                      aria-hidden="true"
                    />

                    {images.length > 0 && (
                      <div className="overflow-hidden rounded-[16px] bg-[#e9e2d3]">
                        <MilestoneGallery
                          images={images}
                          alt={milestone.title}
                          focus={milestone.focus}
                          className="h-36 w-full object-cover sm:h-40"
                        />
                      </div>
                    )}

                    <div className="px-1.5 pb-1.5 pt-3">
                      <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#b0895f]">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {milestone.date}
                      </p>
                      <h3 className="mt-1.5 font-display text-xl leading-tight text-slate-700">
                        {milestone.title}
                      </h3>
                      <p className="mt-1 font-serif text-[15px] italic leading-snug text-slate-500">
                        {milestone.note}
                      </p>

                      <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#e4dccb] pt-2.5">
                        <button
                          type="button"
                          onClick={() => void handleLike(journeyKey)}
                          aria-pressed={Boolean(likedKeys[journeyKey])}
                          aria-label={`Like ${milestone.title}`}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-medium transition-colors ${
                            likedKeys[journeyKey]
                              ? "border-[#c9a86a]/60 bg-[#c9a86a]/15 text-[#a8895e]"
                              : "border-[#e4dccb] bg-white/70 text-slate-500 hover:bg-white"
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              likedKeys[journeyKey] ? "fill-current" : ""
                            }`}
                          />
                          {momentStats?.likes ?? 0}
                        </button>

                        <button
                          type="button"
                          onClick={() => openComments(journeyKey, milestone.title)}
                          aria-label={`Komen untuk ${milestone.title}`}
                          className="flex items-center gap-1.5 rounded-full border border-[#e4dccb] bg-white/70 px-3 py-1.5 text-[10px] font-medium text-slate-500 transition-colors hover:bg-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          {momentStats?.comments ?? 0}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.55 }}
            className="relative mt-10 text-center"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#e2d7c3] bg-white/80 shadow-sm">
              <WeddingLogo className="h-9 w-11 text-[#c9a86a]" />
            </div>
            <p className="mt-4 font-display text-2xl text-slate-700">Bersambung…</p>
            <p className="mx-auto mt-2 max-w-[280px] font-serif text-[15px] italic leading-relaxed text-slate-500">
              Cerita kita belum habis. Jumpa di 24 Disember 2026 untuk bab paling indah.
            </p>
            <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.28em] text-slate-400">
              Aidit &amp; Athirah
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-[#72809c] px-6 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#64728e]"
            >
              Kembali ke jemputan
            </button>
          </motion.div>
        </div>
      </div>

      <AnimatePresence>
        {activeMoment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveMoment(null)}
            className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-900/55 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={(event) => event.stopPropagation()}
              className="flex max-h-[88svh] w-full max-w-[460px] flex-col rounded-t-[28px] border border-white/80 bg-[#f9f7f1] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#a9926f]">
                    Komen Journey
                  </p>
                  <h3 className="mt-1 font-display text-xl leading-tight text-slate-700">
                    {activeMoment.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMoment(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e2d9c7] bg-white/70 text-slate-500"
                  aria-label="Tutup komen"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pr-1">
                {commentsLoading ? (
                  <p className="py-6 text-center font-serif text-sm italic text-slate-400">
                    Memuatkan komen…
                  </p>
                ) : commentsLoadError ? (
                  <p className="rounded-[12px] border border-amber-200 bg-amber-50 px-3 py-2 text-center text-[11px] text-amber-800">
                    {commentsLoadError}
                  </p>
                ) : comments.length > 0 ? (
                  comments.map((comment) => (
                    <article
                      key={comment.id}
                      className="rounded-[14px] border border-[#e4dccb] bg-white/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm text-slate-700">{comment.name}</p>
                        <span className="font-mono text-[6px] uppercase tracking-[0.12em] text-slate-400">
                          {formatCommentDate(comment.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 font-serif text-[13.5px] italic leading-relaxed text-slate-500">
                        “{comment.message}”
                      </p>
                    </article>
                  ))
                ) : (
                  <p className="rounded-[14px] border border-dashed border-[#e4dccb] bg-white/50 px-3 py-5 text-center font-serif text-sm italic text-slate-400">
                    Belum ada komen. Jadilah yang pertama.
                  </p>
                )}
              </div>

              <form
                onSubmit={handleCommentSubmit}
                className="mt-3 shrink-0 space-y-2 border-t border-dashed border-[#e4dccb] pt-3"
              >
                <label className="block">
                  <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
                    Nama
                  </span>
                  <input
                    value={commentName}
                    onChange={(event) => setCommentName(event.target.value)}
                    required
                    maxLength={60}
                    className="w-full rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2 text-sm text-slate-700 outline-none placeholder:text-[#b0a792] focus:border-[#72809c]"
                    placeholder="Nama anda"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
                    Komen
                  </span>
                  <textarea
                    value={commentMessage}
                    onChange={(event) => setCommentMessage(event.target.value)}
                    required
                    minLength={2}
                    maxLength={500}
                    rows={2}
                    className="w-full resize-none rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2 text-sm text-slate-700 outline-none placeholder:text-[#b0a792] focus:border-[#72809c]"
                    placeholder="Tulis sesuatu untuk journey kami…"
                  />
                  <p className="mt-1 text-[9px] leading-relaxed text-slate-400">
                    Komen akan dipaparkan secara umum pada journey.
                  </p>
                </label>

                {commentError && (
                  <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                    {commentError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={commentSaving}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {commentSaving ? "Menghantar…" : "Hantar komen"}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!hasScrolled && !activeMoment && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.3 }}
            className="pointer-events-none absolute bottom-6 left-1/2 z-30 -translate-x-1/2"
          >
            <motion.div
              animate={{ y: [0, 5, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
              className="flex items-center gap-2 rounded-full border border-[#e2d9c7] bg-white/85 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.2em] text-slate-500 shadow-sm backdrop-blur-sm"
            >
              <ArrowDown className="h-3 w-3" />
              Scroll untuk mula
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ThankYouPopup
        open={Boolean(thankYou)}
        title={thankYou?.title}
        message={thankYou?.message ?? ""}
        onClose={() => setThankYou(null)}
        autoCloseMs={3200}
      />
    </motion.section>
  );
};

export default MemoryJourney;
