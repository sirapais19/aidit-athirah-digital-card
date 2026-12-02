import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Download,
  Frame,
  Gift,
  Heart,
  ImagePlus,
  Images,
  Loader2,
  PenLine,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import GuestPhotoCamera, { type PhotoFilterId } from "@/components/wedding/GuestPhotoCamera";
import WeddingLogo from "@/components/wedding/WeddingLogo";
import PhotoBoothSetup, { type PhotoBoothMode } from "@/components/wedding/PhotoBoothSetup";
import PhotoBoothCamera from "@/components/wedding/PhotoBoothCamera";
import PhotoStripBuilder from "@/components/wedding/PhotoStripBuilder";
import { stripLayoutForMode, type StripLayoutId } from "@/lib/photoStripRenderer";
import ThankYouPopup from "@/components/wedding/ThankYouPopup";
import { getVisitorId } from "@/lib/tracking";
import { supabase } from "@/lib/supabase";
import { ALL_PHOTO_TEMPLATES, getPhotoTemplateById } from "@/data/photoTemplates";
import { composePhotoWithTemplate, getTemplateThumbnailUrl } from "@/lib/photoTemplateRenderer";

const MAX_FILE_MB = 15;
const photoApiUrl = (import.meta.env.VITE_PHOTO_API_URL as string | undefined)?.replace(/\/$/, "");
const isLocalPhotoApi = Boolean(
  photoApiUrl && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(photoApiUrl),
);

type GuestPhoto = {
  id: string;
  guest_name: string | null;
  message: string | null;
  image_url: string;
  created_at: string;
  likes: number;
  liked: boolean;
};

type PendingPhoto = {
  rawBlob: Blob;
  blob: Blob;
  previewUrl: string;
  templateId: string | null;
  locked?: boolean;
};

type WishRow = {
  id: string;
  name: string | null;
  message: string;
  created_at: string;
};

const timeAgo = (value: string) => {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "";

  const diff = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "baru sahaja";
  if (minutes < 60) return `${minutes} minit lalu`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} bulan lalu`;

  return `${Math.floor(months / 12)} tahun lalu`;
};

const malaysiaDate = (value: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(value);

const photoBarcodeBars = Array.from({ length: 26 }, (_, index) => ({
  width: index % 5 === 0 ? 2 : 1,
  height: 10 + ((index * 7) % 14),
}));

const PhotoBarcode = ({
  className = "",
  tone = "blue",
}: {
  className?: string;
  tone?: "blue" | "brown";
}) => (
  <div className={`flex items-end justify-center gap-[1.5px] ${className}`} aria-hidden="true">
    {photoBarcodeBars.map((bar, index) => (
      <span
        key={index}
        className="rounded-sm"
        style={{
          width: bar.width,
          height: bar.height,
          backgroundColor:
            tone === "brown" ? "rgba(109, 86, 60, 0.7)" : "rgba(114, 128, 156, 0.7)",
        }}
      />
    ))}
  </div>
);

type VisaAccent = "gold" | "blue" | "rose";

const visaAccentClasses: Record<VisaAccent, string> = {
  gold: "border-[#e4dccb] bg-[#f5efe2] text-[#b38f52]",
  blue: "border-[#d7dbea] bg-[#eef2f9] text-[#72809c]",
  rose: "border-[#e8d3d3] bg-[#f7eaea] text-[#a86565]",
};

const VisaTile = ({
  icon: Icon,
  code,
  title,
  subtitle,
  accent = "gold",
  wide = false,
  tone = "passport",
  onClick,
}: {
  icon: typeof Camera;
  code: string;
  title: string;
  subtitle: string;
  accent?: VisaAccent;
  wide?: boolean;
  tone?: "passport" | "kraft";
  onClick: () => void;
}) => {
  const kraft = tone === "kraft";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative overflow-hidden rounded-[14px] border border-dashed p-2.5 text-left shadow-[0_6px_16px_rgba(80,88,110,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9a86a] hover:shadow-[0_12px_24px_rgba(80,88,110,0.12)] ${
        kraft
          ? "border-[#b79c72]/45 bg-[#fbf3e4]/80"
          : "border-[#d8c5a2]/80 bg-[#fffdf8]"
      } ${wide ? "col-span-2 flex items-center gap-3" : ""}`}
    >
      <span
        className={`absolute right-2 top-2 font-mono text-[5px] uppercase tracking-[0.12em] ${
          kraft ? "text-[#8a6a44]" : "text-[#b9a27a]"
        }`}
      >
        {code}
      </span>
      <span
        className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${visaAccentClasses[accent]}`}
      >
        <Icon className="h-4 w-4" />
        <span className="absolute -inset-[3px] rounded-full border border-dashed border-current opacity-25" />
      </span>
      <span className={wide ? "min-w-0 flex-1" : ""}>
        <span
          className={`block text-xs font-semibold ${
            kraft ? "text-[#4d3d2b]" : "text-[#43506a]"
          } ${wide ? "" : "mt-1.5"}`}
        >
          {title}
        </span>
        <span
          className={`mt-0.5 block font-serif text-[11px] italic leading-tight ${
            kraft ? "text-[#7f6a52]" : "text-slate-500"
          }`}
        >
          {subtitle}
        </span>
      </span>
      {wide && (
        <span className="rounded-full border border-[#c9a86a]/40 bg-[#f5efe2] px-2 py-1 font-mono text-[5.5px] uppercase tracking-[0.1em] text-[#a8895e]">
          Jemputan
        </span>
      )}
    </button>
  );
};

const compressImage = async (input: Blob): Promise<Blob> => {
  let source: ImageBitmap | HTMLImageElement;
  let objectUrl = "";

  try {
    source = await createImageBitmap(input);
  } catch {
    objectUrl = URL.createObjectURL(input);
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
      image.src = objectUrl;
    });
  }

  try {
    const sourceWidth = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const sourceHeight = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    const maxDimension = 1600;
    const ratio = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * ratio));
    const height = Math.max(1, Math.round(sourceHeight * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Gambar tidak dapat diproses.");

    context.drawImage(source, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Gambar tidak dapat diproses."))),
        "image/jpeg",
        0.85,
      );
    });
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (source instanceof ImageBitmap) source.close();
  }
};

type UploadResult = { ok: boolean; status: number; body: string };

const uploadPhoto = async (
  formData: FormData,
  onProgress: (percent: number) => void,
): Promise<UploadResult> => {
  if (!photoApiUrl) {
    throw new Error("Photo API belum disambungkan.");
  }

  // Fail fast when the local API is not running instead of hanging at 0%.
  const controller = new AbortController();
  const healthTimer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${photoApiUrl}/api/photos?visitor_id=health`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Photo API returned ${response.status}`);
  } catch {
    throw new Error(
      isLocalPhotoApi
        ? `API foto local (${photoApiUrl}) tidak dapat dihubungi. Pastikan “npm run photos:dev” berjalan di terminal lain.`
        : "API foto tidak dapat dihubungi. Sila cuba lagi.",
    );
  } finally {
    window.clearTimeout(healthTimer);
  }

  return new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${photoApiUrl}/api/photos`);
    xhr.timeout = 30000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        body: xhr.responseText,
      });
    };
    xhr.onerror = () =>
      reject(
        new Error(
          isLocalPhotoApi
            ? `API foto local (${photoApiUrl}) tidak dapat dihubungi. Pastikan “npm run photos:dev” berjalan di terminal lain.`
            : "Rangkaian bermasalah. Pastikan API foto sedang berjalan.",
        ),
      );
    xhr.ontimeout = () =>
      reject(
        new Error(
          isLocalPhotoApi
            ? "Upload timeout. Pastikan “npm run photos:dev” berjalan dan cuba lagi."
            : "Upload ambil masa terlalu lama. Sila cuba lagi.",
        ),
      );
    xhr.send(formData);
  });
};

const GuestPhotos = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [boothSetupOpen, setBoothSetupOpen] = useState(false);
  const [boothMode, setBoothMode] = useState<PhotoBoothMode>("strip-3");
  const [boothOpen, setBoothOpen] = useState(false);
  const [stripBuilderOpen, setStripBuilderOpen] = useState(false);
  const [stripInitialShots, setStripInitialShots] = useState<Blob[]>([]);
  const [stripInitialLayout, setStripInitialLayout] = useState<StripLayoutId>("strip-3");
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [applyingTemplate, setApplyingTemplate] = useState(false);
  const [pending, setPending] = useState<PendingPhoto | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState("");
  const [thankYouOpen, setThankYouOpen] = useState(false);
  const [photos, setPhotos] = useState<GuestPhoto[]>([]);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [galleryError, setGalleryError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [activePhoto, setActivePhoto] = useState<GuestPhoto | null>(null);
  const [activeTab, setActiveTab] = useState<"gallery" | "wishes">("gallery");
  const [sortMode, setSortMode] = useState<"recent" | "popular">("recent");
  const [wishes, setWishes] = useState<WishRow[]>([]);
  const [wishesLoading, setWishesLoading] = useState(true);
  const [wishesRefreshKey, setWishesRefreshKey] = useState(0);
  const [wishSheetOpen, setWishSheetOpen] = useState(false);
  const [wishName, setWishName] = useState("");
  const [wishMessage, setWishMessage] = useState("");
  const [wishSubmitting, setWishSubmitting] = useState(false);
  const [wishError, setWishError] = useState("");
  const [wishThankYouOpen, setWishThankYouOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const guest = params.get("to") || params.get("guest");
    if (guest) {
      setName(guest);
      setWishName(guest);
    }
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Guest Photos · Aidit & Athirah";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!photoApiUrl) {
      setGalleryLoading(false);
      setPhotos([]);
      setGalleryError("Photo sharing belum disambungkan ke Cloudflare.");
      return () => {
        active = false;
      };
    }

    setGalleryLoading(true);
    setGalleryError("");

    void fetch(
      `${photoApiUrl}/api/photos?visitor_id=${encodeURIComponent(getVisitorId())}`,
      { cache: "no-store" },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error(`Photo API returned ${response.status}`);
        return (await response.json()) as { photos: GuestPhoto[] };
      })
      .then(({ photos: items }) => {
        if (!active) return;
        setPhotos(items);
        setGalleryError("");
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Failed to load guest photos:", error);
        setGalleryError("Galeri belum tersedia. Cuba refresh sebentar lagi.");
      })
      .finally(() => {
        if (!active) return;
        setGalleryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    setWishesLoading(true);

    void supabase
      .from("wishes")
      .select("id, name, message, created_at")
      .eq("is_visible", true)
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("Failed to load wishes:", error.message);
          setWishes([]);
        } else {
          setWishes((data ?? []) as WishRow[]);
        }
        setWishesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [wishesRefreshKey]);

  const visiblePhotos = useMemo(() => {
    if (sortMode === "popular") {
      return [...photos].sort((a, b) => b.likes - a.likes);
    }
    return photos;
  }, [photos, sortMode]);

  const guestCount = useMemo(
    () =>
      new Set(
        photos
          .map((photo) => photo.guest_name)
          .filter((value): value is string => Boolean(value)),
      ).size,
    [photos],
  );

  const isLive = useMemo(() => {
    const wedding = new Date("2026-12-24T12:30:00+08:00");
    return malaysiaDate(new Date()) === malaysiaDate(wedding);
  }, []);

  const scrollToGallery = () => {
    document.getElementById("galeri")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openWishSheet = () => {
    setWishName((current) => current || name);
    setWishError("");
    setWishSheetOpen(true);
  };

  const submitWish = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (wishMessage.trim().length < 3) {
      setWishError("Sila tulis ucapan sekurang-kurangnya 3 aksara.");
      return;
    }

    setWishSubmitting(true);
    setWishError("");

    const { error } = await supabase.from("wishes").insert({
      name: wishName.trim() || "Tetamu",
      message: wishMessage.trim(),
    });

    if (error) {
      console.error("Failed to save wish:", error.message);
      setWishError("Ucapan gagal dihantar. Sila cuba lagi.");
      setWishSubmitting(false);
      return;
    }

    setWishSubmitting(false);
    setWishMessage("");
    setWishSheetOpen(false);
    setWishThankYouOpen(true);
    setWishesRefreshKey((key) => key + 1);
    setActiveTab("wishes");
  };

  const photoUrl = (photo: GuestPhoto) => photo.image_url;

  const toggleLike = async (photoId: string) => {
    if (!photoApiUrl) return;

    const photo = photos.find((item) => item.id === photoId);
    if (!photo) return;

    const optimistic = {
      liked: !photo.liked,
      likes: Math.max(0, photo.likes + (photo.liked ? -1 : 1)),
    };

    setPhotos((current) =>
      current.map((item) => (item.id === photoId ? { ...item, ...optimistic } : item)),
    );
    setActivePhoto((current) =>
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
      setPhotos((current) =>
        current.map((item) =>
          item.id === photoId
            ? { ...item, liked: data.liked, likes: data.likes }
            : item,
        ),
      );
      setActivePhoto((current) =>
        current?.id === photoId
          ? { ...current, liked: data.liked, likes: data.likes }
          : current,
      );
    } catch (likeError) {
      console.error("Failed to like guest photo:", likeError);
      setPhotos((current) =>
        current.map((item) =>
          item.id === photoId
            ? { ...item, liked: photo.liked, likes: photo.likes }
            : item,
        ),
      );
      setActivePhoto((current) =>
        current?.id === photoId
          ? { ...current, liked: photo.liked, likes: photo.likes }
          : current,
      );
    }
  };

  const chooseFile = () => fileInputRef.current?.click();

  const replacePending = (next: PendingPhoto) => {
    if (pending) URL.revokeObjectURL(pending.previewUrl);
    setPending(next);
    setFormError("");
  };

  const applyTemplateToRawBlob = async (rawBlob: Blob, templateId: string | null) => {
    const template = getPhotoTemplateById(templateId);
    if (!template) {
      replacePending({
        rawBlob,
        blob: rawBlob,
        previewUrl: URL.createObjectURL(rawBlob),
        templateId: null,
      });
      return;
    }

    setApplyingTemplate(true);
    try {
      const framedBlob = await composePhotoWithTemplate(rawBlob, template);
      replacePending({
        rawBlob,
        blob: framedBlob,
        previewUrl: URL.createObjectURL(framedBlob),
        templateId: template.id,
      });
    } catch (error) {
      console.error("Failed to apply photo template:", error);
      setFormError("Template gagal digunakan. Cuba template lain atau tanpa bingkai.");
      replacePending({
        rawBlob,
        blob: rawBlob,
        previewUrl: URL.createObjectURL(rawBlob),
        templateId: null,
      });
    } finally {
      setApplyingTemplate(false);
    }
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFormError("Sila pilih fail gambar sahaja.");
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setFormError(`Saiz gambar mesti kurang daripada ${MAX_FILE_MB}MB.`);
      return;
    }

    void applyTemplateToRawBlob(file, selectedTemplateId);
  };

  const handleCameraCapture = (
    rawBlob: Blob,
    _filter: PhotoFilterId,
    templateId: string | null,
  ) => {
    setSelectedTemplateId(templateId);
    setCameraOpen(false);
    void applyTemplateToRawBlob(rawBlob, templateId);
  };

  const openBoothSetup = () => {
    setFormError("");
    setBoothSetupOpen(true);
  };

  const startBooth = (mode: PhotoBoothMode) => {
    setBoothMode(mode);
    setBoothSetupOpen(false);
    setBoothOpen(true);
  };

  const handleBoothComplete = (blobs: Blob[]) => {
    setBoothOpen(false);
    setStripInitialShots(blobs);
    setStripInitialLayout(stripLayoutForMode(boothMode));
    setStripBuilderOpen(true);
  };

  const openStripBuilder = () => {
    setFormError("");
    setStripInitialShots([]);
    setStripInitialLayout("strip-3");
    setStripBuilderOpen(true);
  };

  const handleStripPost = (blob: Blob) => {
    setStripBuilderOpen(false);
    const previewUrl = URL.createObjectURL(blob);
    setPending({ rawBlob: blob, blob, previewUrl, templateId: null, locked: true });
  };

  const handleSelectTemplateInPreview = (templateId: string | null) => {
    if (!pending || applyingTemplate) return;
    setSelectedTemplateId(templateId);
    void applyTemplateToRawBlob(pending.rawBlob, templateId);
  };

  const downloadPendingPhoto = () => {
    if (!pending) return;
    const link = document.createElement("a");
    link.href = pending.previewUrl;
    link.download = `aidit-athirah-${
      pending.locked ? "photo-strip" : (pending.templateId ?? "moment")
    }.jpg`;
    link.click();
  };

  const templateThumbnails = useMemo(
    () =>
      ALL_PHOTO_TEMPLATES.map((template) => ({
        ...template,
        thumbnailUrl: getTemplateThumbnailUrl(template),
      })),
    [],
  );

  const closePending = () => {
    if (pending) URL.revokeObjectURL(pending.previewUrl);
    setPending(null);
    setFormError("");
  };

  const handleUpload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pending) return;

    if (!photoApiUrl) {
      setFormError("Photo sharing belum disambungkan ke Cloudflare. Sila hubungi tuan rumah.");
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    setFormError("");

    try {
      const uploadBlob = await compressImage(pending.blob);
      const formData = new FormData();
      formData.append("photo", uploadBlob, "guest-photo.jpg");
      formData.append("guest_name", name.trim() || "Tetamu");
      formData.append("message", message.trim());

      const result = await uploadPhoto(formData, setUploadProgress);
      if (!result.ok) {
        let messageFromServer = `Photo API returned ${result.status}`;
        try {
          const parsed = JSON.parse(result.body) as { error?: string } | null;
          if (parsed?.error) messageFromServer = parsed.error;
        } catch {
          // Response was not JSON; keep the fallback message.
        }
        throw new Error(messageFromServer);
      }

      URL.revokeObjectURL(pending.previewUrl);
      setPending(null);
      setName("");
      setMessage("");
      setStripInitialShots([]);
      setStripInitialLayout("strip-3");
      setThankYouOpen(true);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Failed to upload guest photo:", error);
      const detail = error instanceof Error ? error.message : "";
      setFormError(detail || "Gambar gagal dihantar. Sila cuba lagi.");
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const activeLightboxUrl = activePhoto ? photoUrl(activePhoto) : "";

  return (
    <main className="min-h-[100svh] bg-[#eef0f4] text-slate-800">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_18%_8%,rgba(255,255,255,0.92),transparent_34%),radial-gradient(circle_at_85%_18%,rgba(114,128,156,0.22),transparent_32%),linear-gradient(180deg,#eef0f4,#f7f3ed)]" />
      <div className="pointer-events-none fixed inset-0 opacity-[0.05] [background-image:radial-gradient(rgba(15,23,42,0.8)_1px,transparent_1px)] [background-size:26px_26px]" />

      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/70 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[460px] items-center justify-between px-4 py-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kad Jemputan
          </Link>
          <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-slate-400">
            Aidit &amp; Athirah
          </p>
        </div>
      </header>

      <div className="relative z-10 mx-auto w-full max-w-[460px] px-4 pb-32 pt-5 sm:pb-10">
        <section className="relative mt-1 overflow-hidden rounded-[30px] bg-[#5b4a37] px-3 pb-3 pt-7 shadow-[0_24px_70px_rgba(60,40,20,0.35)]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.18)_1px,transparent_1px)] [background-size:16px_16px] opacity-20" />
          <div className="absolute left-1/2 top-0 h-7 w-px -translate-x-1/2 bg-gradient-to-b from-transparent to-[#c9a86a]/80" />
          <div className="absolute left-1/2 top-5 z-10 h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-[#b79c72] bg-[#5b4a37] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)]" />

          <div className="relative overflow-hidden rounded-[20px] bg-[#d9c7a8] px-4 pb-3 pt-6 shadow-[0_16px_30px_rgba(30,20,10,0.25)]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(90,70,45,0.6)_1px,transparent_1px)] [background-size:16px_16px] opacity-[0.08]" />
            <div className="relative">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[7px] uppercase tracking-[0.22em] text-[#8a6a44]">
                    Aidit &amp; Athirah
                  </p>
                  <h1 className="mt-1 font-display text-[1.9rem] leading-none text-[#4d3d2b]">
                    Wedding Tag
                  </h1>
                  <p className="mt-1.5 font-mono text-[7px] uppercase tracking-[0.16em] text-[#7f6a52]">
                    {name.trim() || "Tetamu"} · 24 Dis 2026
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#b79c72]/60 bg-[#e8d8bd]/70 text-[#6d563c]">
                  <WeddingLogo className="h-7 w-9" />
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-left">
                <VisaTile
                  tone="kraft"
                  icon={Camera}
                  code="TAG 01"
                  title="Ambil Foto"
                  subtitle="Kamera vintage"
                  onClick={() => {
                    setFormError("");
                    setCameraOpen(true);
                  }}
                />
                <VisaTile
                  tone="kraft"
                  icon={Frame}
                  code="TAG 02"
                  title="Templat"
                  subtitle="10 bingkai"
                  accent="blue"
                  onClick={() => {
                    setFormError("");
                    setTemplatePickerOpen(true);
                  }}
                />
                <VisaTile
                  tone="kraft"
                  icon={ImagePlus}
                  code="TAG 03"
                  title="Dari Galeri"
                  subtitle="Pilih dari telefon"
                  accent="blue"
                  onClick={chooseFile}
                />
                <VisaTile
                  tone="kraft"
                  icon={Sparkles}
                  code="TAG 04"
                  title="Photobooth"
                  subtitle="Strip · Card · Pose"
                  onClick={openBoothSetup}
                />
                <VisaTile
                  tone="kraft"
                  icon={Images}
                  code="TAG 05"
                  title="Photo Strip"
                  subtitle="4–7 gambar"
                  accent="blue"
                  onClick={openStripBuilder}
                />
                <VisaTile
                  tone="kraft"
                  icon={PenLine}
                  code="TAG 06"
                  title="Tulis Ucapan"
                  subtitle="Untuk pengantin"
                  accent="rose"
                  onClick={openWishSheet}
                />
                <VisaTile
                  tone="kraft"
                  wide
                  icon={Gift}
                  code="TAG 07"
                  title="Token Kasih"
                  subtitle="Terus kepada pengantin"
                  onClick={() => {
                    const params = new URLSearchParams();
                    if (name.trim()) params.set("to", name.trim());
                    params.set("open", "salamkaut");
                    window.location.href = `/?${params.toString()}`;
                  }}
                />
              </div>

              <div className="mt-3 border-t border-dashed border-[#b79c72]/50 pt-2">
                <PhotoBarcode tone="brown" />
                <p className="mt-1 text-center font-mono text-[5px] uppercase tracking-[0.12em] text-[#6d563c]">
                  {photos.length} Foto · {guestCount} Tetamu · {wishesLoading ? "…" : wishes.length} Ucapan · {isLive ? "Live" : "24 Dis"}
                </p>
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
        </section>

        {!photoApiUrl && (
          <p className="mt-4 rounded-[18px] border border-amber-200 bg-amber-50/90 px-4 py-3 text-center text-xs leading-relaxed text-amber-800">
            Perkongsian foto belum disambungkan. Tetapkan
            <span className="font-mono"> VITE_PHOTO_API_URL</span> kepada URL API foto Cloudflare.
          </p>
        )}

        <section id="galeri" className="mt-5 scroll-mt-24">
          <div className="relative overflow-hidden rounded-[24px] border border-[#b79c72]/45 bg-[#f7f0e2] p-3 shadow-[0_16px_40px_rgba(80,60,35,0.12)]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(90,70,45,0.5)_1px,transparent_1px)] [background-size:18px_18px] opacity-[0.05]" />
            <div className="relative">
              <div className="flex items-end justify-between gap-3 border-b border-dashed border-[#c9a86a]/40 pb-2">
                <div>
                  <p className="font-mono text-[7px] uppercase tracking-[0.24em] text-[#8a6a44]">
                    Passport photo log
                  </p>
                  <h2 className="mt-1 font-display text-xl text-[#4d3d2b]">Memori tetamu</h2>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[6px] uppercase tracking-[0.12em] text-[#8a6a44]">
                    {activeTab === "gallery"
                      ? `${visiblePhotos.length} entries`
                      : `${wishes.length} wishes`}
                  </p>
                  <p className="mt-0.5 font-mono text-[5px] uppercase tracking-[0.12em] text-[#a8895e]">
                    AA241226
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-end gap-1 border-b border-dashed border-[#c9a86a]/40">
                <button
                  type="button"
                  onClick={() => setActiveTab("gallery")}
                  className={`rounded-t-[12px] border border-b-0 px-4 py-2 text-[10px] font-semibold transition-colors ${
                    activeTab === "gallery"
                      ? "border-[#c9a86a]/50 bg-[#fffdf8] text-[#4d3d2b]"
                      : "border-transparent bg-[#e8dcc7]/55 text-[#8a6a44] hover:bg-[#efe5d2]"
                  }`}
                >
                  Galeri
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("wishes")}
                  className={`rounded-t-[12px] border border-b-0 px-4 py-2 text-[10px] font-semibold transition-colors ${
                    activeTab === "wishes"
                      ? "border-[#c9a86a]/50 bg-[#fffdf8] text-[#4d3d2b]"
                      : "border-transparent bg-[#e8dcc7]/55 text-[#8a6a44] hover:bg-[#efe5d2]"
                  }`}
                >
                  Ucapan
                </button>
                <span className="flex-1" />
              </div>

              {activeTab === "gallery" ? (
                <>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSortMode("recent")}
                        className={`inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-[9.5px] font-medium transition-colors ${
                          sortMode === "recent"
                            ? "border-[#c9a86a] bg-[#e8d8bd]/80 text-[#4d3d2b]"
                            : "border-[#b79c72]/35 bg-white/45 text-[#8a6a44] hover:bg-white/70"
                        }`}
                      >
                        Terbaru
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortMode("popular")}
                        className={`inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-[9.5px] font-medium transition-colors ${
                          sortMode === "popular"
                            ? "border-[#c9a86a] bg-[#e8d8bd]/80 text-[#4d3d2b]"
                            : "border-[#b79c72]/35 bg-white/45 text-[#8a6a44] hover:bg-white/70"
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        Popular
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRefreshKey((key) => key + 1)}
                      className="inline-flex items-center gap-1 font-mono text-[6px] uppercase tracking-[0.12em] text-[#8a6a44] transition-colors hover:text-[#4d3d2b]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Muat semula
                    </button>
                  </div>

                  {galleryLoading ? (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {[0, 1, 2, 3].map((index) => (
                        <div
                          key={index}
                          className="aspect-[4/5] animate-pulse rounded-[14px] border border-[#b79c72]/30 bg-[#efe5d2]"
                        />
                      ))}
                    </div>
                  ) : galleryError ? (
                    <div className="mt-3 rounded-[18px] border border-dashed border-[#b79c72]/45 bg-[#fffdf8]/70 px-5 py-8 text-center">
                      <Camera className="mx-auto h-8 w-8 text-[#8a6a44]/70" />
                      <p className="mt-3 text-sm font-medium text-[#5b4a37]">{galleryError}</p>
                      <button
                        type="button"
                        onClick={() => setRefreshKey((key) => key + 1)}
                        className="mt-3 text-xs font-medium text-[#8a6a44] underline underline-offset-4"
                      >
                        Cuba lagi
                      </button>
                    </div>
                  ) : photos.length === 0 ? (
                    <div className="mt-3 rounded-[18px] border border-dashed border-[#b79c72]/45 bg-[#fffdf8]/70 px-5 py-9 text-center">
                      <Sparkles className="mx-auto h-8 w-8 text-[#8a6a44]/70" />
                      <p className="mt-3 text-sm font-medium text-[#5b4a37]">
                        Belum ada gambar lagi.
                      </p>
                      <p className="mt-1 font-serif text-sm italic text-[#8a7a60]">
                        Jadilah orang pertama yang kongsi memori anda!
                      </p>
                      <button
                        type="button"
                        onClick={() => setCameraOpen(true)}
                        className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#b79c72]/60 bg-[#e8d8bd]/80 px-4 py-2.5 text-xs font-semibold text-[#4d3d2b]"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Ambil gambar pertama
                      </button>
                    </div>
                  ) : (
                    <>
                      <p className="mt-2 font-mono text-[6px] uppercase tracking-[0.16em] text-[#a8895e]">
                        {photos.length} gambar dikongsi · log book
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-3">
                        {visiblePhotos.map((photo, index) => (
                          <div
                            key={photo.id}
                            className={`group relative rounded-[14px] border border-[#b79c72]/35 bg-[#fffdf8]/85 p-1.5 shadow-[0_10px_20px_rgba(80,60,35,0.08)] transition-transform duration-300 hover:-translate-y-0.5 hover:rotate-0 ${
                              index % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.6deg]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setActivePhoto(photo)}
                              className="block w-full text-left"
                            >
                              <div className="relative overflow-hidden rounded-[9px] border border-[#b79c72]/25 bg-[#e8dcc7] p-1">
                                <img
                                  src={photoUrl(photo)}
                                  alt={`Gambar daripada ${photo.guest_name || "tetamu"}`}
                                  loading="lazy"
                                  className="aspect-[4/5] w-full rounded-[6px] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                                <span className="absolute left-2 top-2 rounded-sm border border-[#b79c72]/40 bg-[#f7f0e2]/90 px-1.5 py-0.5 font-mono text-[5px] uppercase tracking-[0.12em] text-[#8a6a44]">
                                  Entry {String(index + 1).padStart(2, "0")}
                                </span>
                              </div>
                              <div className="flex items-end justify-between gap-2 px-1 pt-2">
                                <div className="min-w-0">
                                  <p className="truncate font-display text-sm text-[#4d3d2b]">
                                    {photo.guest_name || "Tetamu"}
                                  </p>
                                  <p className="mt-0.5 font-mono text-[6px] uppercase tracking-[0.1em] text-[#a8895e]">
                                    {timeAgo(photo.created_at)}
                                  </p>
                                </div>
                                <span className="shrink-0 font-mono text-[5px] uppercase tracking-[0.08em] text-[#a8895e]">
                                  24.12.26
                                </span>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => void toggleLike(photo.id)}
                              aria-pressed={photo.liked}
                              aria-label={`Like gambar ${photo.guest_name || "tetamu"}`}
                              className={`absolute right-2 top-2 flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-medium backdrop-blur-sm transition-colors ${
                                photo.liked
                                  ? "border-[#c98b8b]/60 bg-[#c98b8b]/85 text-white"
                                  : "border-[#b79c72]/40 bg-[#f7f0e2]/90 text-[#8a6a44] hover:bg-[#fffdf8]"
                              }`}
                            >
                              <Heart className={`h-3 w-3 ${photo.liked ? "fill-current" : ""}`} />
                              {photo.likes}
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="mt-3 space-y-2">
                  <div className="flex items-end justify-between gap-2 border-b border-dashed border-[#c9a86a]/35 pb-2">
                    <div>
                      <p className="font-mono text-[7px] uppercase tracking-[0.2em] text-[#8a6a44]">
                        Postcards from guests
                      </p>
                      <h2 className="mt-1 font-display text-xl text-[#4d3d2b]">Buku ucapan</h2>
                    </div>
                    <button
                      type="button"
                      onClick={openWishSheet}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#b79c72]/55 bg-[#e8d8bd]/65 px-3 py-2 text-[10px] font-semibold text-[#4d3d2b] transition-colors hover:bg-[#e8d8bd]"
                    >
                      <PenLine className="h-3 w-3" />
                      Tulis
                    </button>
                  </div>

                  {wishesLoading ? (
                    <div className="rounded-[16px] border border-dashed border-[#b79c72]/40 bg-[#fffdf8]/65 px-4 py-6 text-center text-xs text-[#8a7a60]">
                      Memuatkan ucapan…
                    </div>
                  ) : wishes.length === 0 ? (
                    <div className="rounded-[16px] border border-dashed border-[#b79c72]/40 bg-[#fffdf8]/65 px-4 py-6 text-center">
                      <PenLine className="mx-auto h-6 w-6 text-[#8a6a44]/70" />
                      <p className="mt-2 text-sm font-medium text-[#5b4a37]">Belum ada ucapan.</p>
                      <p className="mt-1 font-serif text-sm italic text-[#8a7a60]">
                        Jadilah orang pertama yang tinggalkan doa.
                      </p>
                      <button
                        type="button"
                        onClick={openWishSheet}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#b79c72]/60 bg-[#e8d8bd]/80 px-4 py-2 text-[11px] font-semibold text-[#4d3d2b]"
                      >
                        <PenLine className="h-3 w-3" />
                        Tulis ucapan
                      </button>
                    </div>
                  ) : (
                    wishes.map((wish) => (
                      <article
                        key={wish.id}
                        className="rounded-[14px] border border-[#b79c72]/35 bg-[#fffdf8]/85 p-3 shadow-[0_8px_18px_rgba(80,60,35,0.06)]"
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-dashed border-[#c9a86a]/30 pb-2">
                          <p className="truncate font-display text-sm text-[#4d3d2b]">
                            {wish.name || "Tetamu"}
                          </p>
                          <p className="shrink-0 font-mono text-[6px] uppercase tracking-[0.1em] text-[#a8895e]">
                            {timeAgo(wish.created_at)}
                          </p>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap break-words font-serif text-[13px] italic leading-relaxed text-[#6d5a43]">
                          “{wish.message}”
                        </p>
                        <div className="mt-2 flex justify-between border-t border-dashed border-[#c9a86a]/25 pt-1 font-mono text-[5px] uppercase tracking-[0.1em] text-[#a8895e]">
                          <span>Postcard</span>
                          <span>AA241226</span>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <footer className="mt-10 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/70">
            <Heart className="h-4 w-4 fill-[#c9a86a]/25 text-[#c9a86a]" />
          </div>
          <p className="mt-3 font-serif text-sm italic text-slate-500">
            Dengan kasih, Aidit &amp; Athirah
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 underline underline-offset-4"
          >
            <ArrowLeft className="h-3 w-3" />
            Kembali ke kad jemputan
          </Link>
        </footer>
      </div>

      <nav className="fixed inset-x-0 bottom-3 z-40 mx-auto w-[min(430px,calc(100vw-24px))] rounded-full border border-white/80 bg-white/80 px-2 py-1.5 shadow-[0_16px_40px_rgba(80,88,110,0.22)] backdrop-blur-md sm:hidden">
        <div className="grid grid-cols-[1fr_64px_1fr] items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab("gallery");
              scrollToGallery();
            }}
            className="flex min-h-10 flex-col items-center justify-center rounded-full text-[#72809c]"
          >
            <Images className="h-4 w-4" />
            <span className="mt-0.5 text-[8px] font-medium leading-none">Galeri</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError("");
              setCameraOpen(true);
            }}
            className="-mt-7 flex h-14 w-14 items-center justify-center justify-self-center rounded-full border-4 border-[#f9f7f1] bg-[#72809c] text-white shadow-[0_12px_24px_rgba(114,128,156,0.35)]"
            aria-label="Buka kamera"
          >
            <Plus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("wishes");
              scrollToGallery();
            }}
            className="flex min-h-10 flex-col items-center justify-center rounded-full text-[#72809c]"
          >
            <BookOpen className="h-4 w-4" />
            <span className="mt-0.5 text-[8px] font-medium leading-none">Buku</span>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {wishSheetOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[92] flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setWishSheetOpen(false)}
          >
            <motion.div
              initial={{ y: 32, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 24, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              onClick={(event) => event.stopPropagation()}
              className="relative w-full max-w-[420px] rounded-t-[28px] border border-white/80 bg-[#f9f7f1] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px]"
            >
              <button
                type="button"
                onClick={() => setWishSheetOpen(false)}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-slate-500"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>

              <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
                Untuk pengantin
              </p>
              <h2 className="mt-1 font-display text-2xl text-slate-700">Tulis ucapan</h2>

              <form onSubmit={submitWish} className="mt-4 space-y-3">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">
                    Nama anda
                  </span>
                  <input
                    value={wishName}
                    onChange={(event) => setWishName(event.target.value)}
                    placeholder="Contoh: Pakcik Din & Keluarga"
                    className="w-full rounded-xl border-0 bg-white px-4 py-3 text-sm outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-[#72809c]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">
                    Ucapan &amp; doa
                  </span>
                  <textarea
                    value={wishMessage}
                    onChange={(event) => setWishMessage(event.target.value)}
                    rows={6}
                    required
                    minLength={3}
                    maxLength={500}
                    placeholder="Tahniah pengantin baru..."
                    className="min-h-[140px] w-full resize-y rounded-xl border-0 bg-white px-4 py-3 text-sm outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-[#72809c]"
                  />
                </label>

                {wishError && (
                  <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-center text-xs text-rose-700">
                    {wishError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={wishSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-70"
                >
                  {wishSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menghantar...
                    </>
                  ) : (
                    <>
                      <PenLine className="h-4 w-4" />
                      Hantar ucapan
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {cameraOpen && (
          <GuestPhotoCamera
            initialTemplateId={selectedTemplateId}
            onClose={() => setCameraOpen(false)}
            onCapture={handleCameraCapture}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {boothSetupOpen && (
          <PhotoBoothSetup
            onStart={startBooth}
            onClose={() => setBoothSetupOpen(false)}
          />
        )}
      </AnimatePresence>

      {boothOpen && (
        <PhotoBoothCamera
          mode={boothMode}
          onComplete={handleBoothComplete}
          onClose={() => setBoothOpen(false)}
        />
      )}

      <AnimatePresence>
        {stripBuilderOpen && (
          <PhotoStripBuilder
            initialShots={stripInitialShots}
            initialLayout={stripInitialLayout}
            onClose={() => setStripBuilderOpen(false)}
            onPost={handleStripPost}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {templatePickerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[88] flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setTemplatePickerOpen(false)}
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
                  <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
                    Wedding Photobooth
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl text-slate-700">
                    Pilih template bingkai
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplatePickerOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-slate-500"
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 overflow-y-auto p-5">
                {templateThumbnails.map((tpl) => {
                  const isSelected = selectedTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(isSelected ? null : tpl.id)}
                      className={`group relative overflow-hidden rounded-[18px] border bg-white p-1.5 text-left transition-all ${
                        isSelected
                          ? "border-[#c9a86a] ring-2 ring-[#c9a86a]/40"
                          : "border-white/90 hover:border-slate-300"
                      }`}
                    >
                      <div className="relative overflow-hidden rounded-[12px] bg-[#ece8df]">
                        <img
                          src={tpl.thumbnailUrl}
                          alt={tpl.name}
                          className="aspect-[4/5] w-full object-cover"
                        />
                        {isSelected && (
                          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#c9a86a] text-white shadow">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 truncate px-1 text-xs font-semibold text-slate-700">
                        {tpl.name}
                      </p>
                      <p className="truncate px-1 pb-0.5 text-[10px] text-slate-400">
                        {tpl.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-slate-200/70 bg-white/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <p className="mb-2.5 text-center text-[11px] text-slate-500">
                  {selectedTemplateId
                    ? `Template dipilih: ${getPhotoTemplateById(selectedTemplateId)?.name}`
                    : "Tap mana-mana template di atas atau terus ambil gambar."}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTemplatePickerOpen(false);
                      setCameraOpen(true);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-full bg-[#72809c] px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#64728e]"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Buka kamera
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTemplatePickerOpen(false);
                      chooseFile();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white px-4 py-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#72809c]" />
                    Dari galeri
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pending && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={closePending}
          >
            <motion.div
              initial={{ y: 32, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 24, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              onClick={(event) => event.stopPropagation()}
              className="relative max-h-[92svh] w-full max-w-[420px] overflow-y-auto rounded-t-[28px] border border-white/80 bg-[#f9f7f1] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px]"
            >
              <button
                type="button"
                onClick={closePending}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-slate-500"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>

              <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
                Kongsi memori
              </p>
              <h2 className="mt-1 font-display text-2xl text-slate-700">
                {pending.locked ? "Hantar strip anda" : "Hantar gambar anda"}
              </h2>

              <form onSubmit={handleUpload} className="mt-4 space-y-3.5">
                <div className="relative overflow-hidden rounded-[18px] bg-black/5">
                  <img
                    src={pending.previewUrl}
                    alt="Preview gambar"
                    className="max-h-[34svh] w-full object-contain"
                  />
                  {applyingTemplate && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
                      <Loader2 className="h-6 w-6 animate-spin text-[#72809c]" />
                    </div>
                  )}
                </div>

                {!pending.locked && (
                  <div>
                    <p className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Frame className="h-3.5 w-3.5 text-[#b38f52]" />
                        Tukar template bingkai
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {pending.templateId
                          ? getPhotoTemplateById(pending.templateId)?.name
                          : "Tiada bingkai"}
                      </span>
                    </p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      <button
                        type="button"
                        disabled={applyingTemplate}
                        onClick={() => handleSelectTemplateInPreview(null)}
                        className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                          !pending.templateId
                            ? "border-[#72809c] bg-[#72809c] text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Asal
                      </button>
                      {ALL_PHOTO_TEMPLATES.map((tpl) => {
                        const active = pending.templateId === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            disabled={applyingTemplate}
                            onClick={() => handleSelectTemplateInPreview(tpl.id)}
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                              active
                                ? "border-[#c9a86a] bg-[#c9a86a] text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-3 w-3 rounded-full border border-black/15"
                              style={{ background: tpl.accent }}
                            />
                            {tpl.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  {pending.locked ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          closePending();
                          setStripBuilderOpen(true);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white/80 px-3 py-2 text-[11px] font-medium text-slate-600"
                      >
                        <Images className="h-3.5 w-3.5" />
                        Edit strip
                      </button>
                      <button
                        type="button"
                        onClick={downloadPendingPhoto}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#dcc9a3] bg-[#f5efe2] px-3.5 py-2 text-[11px] font-medium text-slate-700"
                        title="Muat turun gambar"
                      >
                        <Download className="h-3.5 w-3.5 text-[#b38f52]" />
                        Simpan
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          closePending();
                          setCameraOpen(true);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white/80 px-3 py-2 text-[11px] font-medium text-slate-600"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Ambil semula
                      </button>
                      <button
                        type="button"
                        onClick={chooseFile}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white/80 px-3 py-2 text-[11px] font-medium text-slate-600"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Pilih lain
                      </button>
                      <button
                        type="button"
                        onClick={downloadPendingPhoto}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#dcc9a3] bg-[#f5efe2] px-3.5 py-2 text-[11px] font-medium text-slate-700"
                        title="Muat turun gambar"
                      >
                        <Download className="h-3.5 w-3.5 text-[#b38f52]" />
                        Simpan
                      </button>
                    </>
                  )}
                </div>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">
                    Nama anda
                  </span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Contoh: Pakcik Din & Keluarga"
                    className="w-full rounded-xl border-0 bg-white px-4 py-3 text-sm outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-[#72809c]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">
                    Ucapan &amp; doa (pilihan)
                  </span>
                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    rows={5}
                    maxLength={500}
                    placeholder="Tahniah pengantin baru..."
                    className="min-h-[120px] w-full resize-y rounded-xl border-0 bg-white px-4 py-3 text-sm outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-[#72809c]"
                  />
                </label>

                {formError && (
                  <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-center text-xs text-rose-700">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || applyingTemplate}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-70"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {uploadProgress !== null && uploadProgress < 100
                        ? `Menghantar... ${uploadProgress}%`
                        : "Memproses gambar..."}
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4" />
                      Hantar ke galeri
                    </>
                  )}
                </button>

                <p className="text-center font-serif text-[11px] italic leading-relaxed text-slate-400">
                  Gambar akan muncul dalam galeri serta-merta.
                </p>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            onClick={() => setActivePhoto(null)}
          >
            <button
              type="button"
              onClick={() => setActivePhoto(null)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"
              aria-label="Tutup gambar"
            >
              <X className="h-5 w-5" />
            </button>
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(event) => event.stopPropagation()}
              className="w-full max-w-[420px]"
            >
              <img
                src={activeLightboxUrl}
                alt={`Gambar daripada ${activePhoto.guest_name || "tetamu"}`}
                className="max-h-[68svh] w-full rounded-[20px] bg-black object-contain"
              />
              <div className="mt-3 text-center text-white">
                <p className="font-display text-lg">{activePhoto.guest_name || "Tetamu"}</p>
                {activePhoto.message && (
                  <p className="mx-auto mt-1 max-w-[320px] font-serif text-sm italic leading-relaxed text-white/75">
                    “{activePhoto.message}”
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleLike(activePhoto.id)}
                    aria-pressed={activePhoto.liked}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium text-white transition-colors ${
                      activePhoto.liked ? "bg-rose-500/85" : "bg-white/15 hover:bg-white/25"
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${activePhoto.liked ? "fill-current" : ""}`} />
                    {activePhoto.likes} Suka
                  </button>
                  <a
                    href={`${activeLightboxUrl}${activeLightboxUrl.includes("?") ? "&" : "?"}download=1`}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/25"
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

      <ThankYouPopup
        open={thankYouOpen}
        onClose={() => setThankYouOpen(false)}
        message="Gambar anda dah masuk galeri kenangan. Kongsikan QR ini dengan tetamu lain juga."
        detail="Setiap gambar membantu kami menyimpan memori majlis."
        autoCloseMs={6000}
      />

      <ThankYouPopup
        open={wishThankYouOpen}
        onClose={() => setWishThankYouOpen(false)}
        message="Ucapan anda dah sampai ke pengantin."
        detail="Terima kasih kerana meninggalkan doa untuk Aidit & Athirah."
        autoCloseMs={5000}
      />
    </main>
  );
};

export default GuestPhotos;
