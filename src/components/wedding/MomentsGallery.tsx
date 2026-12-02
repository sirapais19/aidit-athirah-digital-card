import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Download,
  Heart,
  Loader2,
  QrCode,
  RefreshCw,
  X,
} from "lucide-react";
import { getVisitorId } from "@/lib/tracking";

const photoApiUrl = (import.meta.env.VITE_PHOTO_API_URL as string | undefined)?.replace(/\/$/, "");

type GuestPhoto = {
  id: string;
  guest_name: string | null;
  message: string | null;
  image_url: string;
  created_at: string;
  likes: number;
  liked: boolean;
};

type ActivePhoto = {
  id: string;
  src: string;
  guestName?: string | null;
  message?: string | null;
  likes: number;
  liked: boolean;
};

const MomentsGallery = () => {
  const [guestPhotos, setGuestPhotos] = useState<GuestPhoto[]>([]);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(Boolean(photoApiUrl));
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [active, setActive] = useState<ActivePhoto | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!photoApiUrl) {
      setLoading(false);
      return;
    }

    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");

    void fetch(
      `${photoApiUrl}/api/photos?visitor_id=${encodeURIComponent(getVisitorId())}&limit=12`,
      { cache: "no-store" },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error(`Photo API returned ${response.status}`);
        return (await response.json()) as { photos: GuestPhoto[] };
      })
      .then(({ photos: items }) => {
        if (requestId !== requestRef.current) return;
        setGuestPhotos(items);
        setError("");
      })
      .catch((fetchError: unknown) => {
        if (requestId !== requestRef.current) return;
        console.error("Failed to load guest photos in Moments:", fetchError);
        setError("Gambar tetamu belum dapat dimuatkan.");
      })
      .finally(() => {
        if (requestId !== requestRef.current) return;
        setLoading(false);
      });
  }, [refreshKey]);

  const visibleGuestPhotos = guestPhotos.filter((photo) => !failedIds.includes(photo.id));

  const markFailed = (id: string) =>
    setFailedIds((current) => (current.includes(id) ? current : [...current, id]));

  const refresh = () => {
    setFailedIds([]);
    setRefreshKey((key) => key + 1);
  };

  const toggleLike = async (photoId: string) => {
    if (!photoApiUrl) return;

    const photo = guestPhotos.find((item) => item.id === photoId);
    if (!photo) return;

    const optimistic = {
      liked: !photo.liked,
      likes: Math.max(0, photo.likes + (photo.liked ? -1 : 1)),
    };

    setGuestPhotos((current) =>
      current.map((item) => (item.id === photoId ? { ...item, ...optimistic } : item)),
    );
    setActive((current) =>
      current?.id === photoId ? { ...current, ...optimistic } : current,
    );

    try {
      const response = await fetch(`${photoApiUrl}/api/photos/${photoId}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor_id: getVisitorId() }),
      });

      if (!response.ok) throw new Error(`Like API returned ${response.status}`);

      const data = (await response.json()) as { liked: boolean; likes: number };
      setGuestPhotos((current) =>
        current.map((item) =>
          item.id === photoId
            ? { ...item, liked: data.liked, likes: data.likes }
            : item,
        ),
      );
      setActive((current) =>
        current?.id === photoId
          ? { ...current, liked: data.liked, likes: data.likes }
          : current,
      );
    } catch (likeError) {
      console.error("Failed to like guest photo:", likeError);
      setGuestPhotos((current) =>
        current.map((item) =>
          item.id === photoId
            ? { ...item, liked: photo.liked, likes: photo.likes }
            : item,
        ),
      );
      setActive((current) =>
        current?.id === photoId
          ? { ...current, liked: photo.liked, likes: photo.likes }
          : current,
      );
    }
  };

  return (
    <div className="space-y-5">
      <section>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-slate-500">
              Gambar tetamu
            </p>
            <p className="mt-0.5 font-display text-sm text-slate-700">
              {loading && visibleGuestPhotos.length === 0
                ? "Memuatkan gambar…"
                : visibleGuestPhotos.length > 0
                  ? `${visibleGuestPhotos.length} gambar dikongsi`
                  : "Belum ada gambar"}
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/60 px-2.5 py-1.5 text-[10px] font-medium text-slate-600 transition-colors hover:bg-white"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            Muat semula
          </button>
        </div>

        {loading && visibleGuestPhotos.length === 0 ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            {[0, 1].map((index) => (
              <div
                key={index}
                className="aspect-[4/5] animate-pulse rounded-[18px] bg-white/45"
              />
            ))}
          </div>
        ) : visibleGuestPhotos.length === 0 ? (
          <div className="mt-3 rounded-[20px] bg-white/60 px-5 py-6 text-center">
            <Camera className="mx-auto h-6 w-6 text-[#72809c]/70" />
            <p className="mt-2 text-sm font-medium text-slate-600">
              {error || "Gambar yang tetamu kongsi akan muncul di sini."}
            </p>
            <Link
              to="/photos"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#72809c] px-4 py-2 text-[11px] font-medium text-white transition-colors hover:bg-[#64728e]"
            >
              <QrCode className="h-3.5 w-3.5" />
              Scan QR &amp; kongsi gambar
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {visibleGuestPhotos.map((photo) => (
              <div
                key={photo.id}
                className="group relative overflow-hidden rounded-[18px] bg-white/60 shadow-sm transition-transform duration-300 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    setActive({
                      id: photo.id,
                      src: photo.image_url,
                      guestName: photo.guest_name,
                      message: photo.message,
                      likes: photo.likes,
                      liked: photo.liked,
                    })
                  }
                  className="block w-full text-left"
                >
                  <img
                    src={photo.image_url}
                    alt={`Gambar daripada ${photo.guest_name || "tetamu"}`}
                    loading="lazy"
                    onError={() => markFailed(photo.id)}
                    className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-slate-900/75 to-transparent px-2.5 pb-2 pt-6 text-[10px] font-medium text-white">
                    {photo.guest_name || "Tetamu"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleLike(photo.id)}
                  aria-pressed={photo.liked}
                  aria-label={`Like gambar ${photo.guest_name || "tetamu"}`}
                  className={`absolute right-2 top-2 flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium text-white backdrop-blur-sm transition-colors ${
                    photo.liked ? "bg-rose-500/80" : "bg-slate-900/55 hover:bg-slate-900/70"
                  }`}
                >
                  <Heart
                    className={`h-3 w-3 ${photo.liked ? "fill-current" : ""}`}
                  />
                  {photo.likes}
                </button>
              </div>
            ))}
          </div>
          <Link
            to="/photos"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[#d7dbea] bg-white/60 px-4 py-2.5 text-[11px] font-medium text-[#64728e] transition-colors hover:bg-white"
          >
            <Camera className="h-3.5 w-3.5" />
            Lihat semua &amp; kongsi foto
          </Link>
          </>
        )}
      </section>

      {loading && visibleGuestPhotos.length > 0 && (
        <p className="flex items-center justify-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">
          <Loader2 className="h-3 w-3 animate-spin" />
          Memuatkan gambar tetamu
        </p>
      )}

      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActive(null)}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setActive(null)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"
              aria-label="Tutup gambar"
            >
              <X className="h-5 w-5" />
            </button>
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-[380px]"
            >
              <img
                src={active.src}
                alt={active.guestName ? `Gambar daripada ${active.guestName}` : "Gambar tetamu"}
                className="max-h-[66svh] w-full rounded-[20px] bg-black object-contain"
              />
              <div className="mt-3 text-center text-white">
                <p className="font-display text-lg">{active.guestName || "Tetamu"}</p>
                {active.message && (
                  <p className="mx-auto mt-1 max-w-[320px] font-serif text-sm italic leading-relaxed text-white/75">
                    “{active.message}”
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleLike(active.id)}
                    aria-pressed={active.liked}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-white transition-colors ${
                      active.liked ? "bg-rose-500/80" : "bg-white/15 hover:bg-white/25"
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${active.liked ? "fill-current" : ""}`} />
                    {active.likes} Suka
                  </button>
                  <a
                    href={`${active.src}${active.src.includes("?") ? "&" : "?"}download=1`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/25"
                  >
                    <Download className="h-4 w-4" />
                    Simpan gambar
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MomentsGallery;
