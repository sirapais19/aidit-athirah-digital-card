import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Frame,
  Gift,
  Heart,
  ImagePlus,
  Images,
  Instagram,
  Loader2,
  Pause,
  PenLine,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import GuestPhotoCamera, { type PhotoFilterId } from "@/components/wedding/GuestPhotoCamera";
import PhotoBoothSetup, { type PhotoBoothMode } from "@/components/wedding/PhotoBoothSetup";
import PhotoBoothCamera from "@/components/wedding/PhotoBoothCamera";
import PhotoStripBuilder from "@/components/wedding/PhotoStripBuilder";
import { stripLayoutForMode, type StripLayoutId } from "@/lib/photoStripRenderer";
import ThankYouPopup from "@/components/wedding/ThankYouPopup";
import { getVisitorId } from "@/lib/tracking";
import { supabase } from "@/lib/supabase";
import { ALL_PHOTO_TEMPLATES, getPhotoTemplateById } from "@/data/photoTemplates";
import { composePhotoWithTemplate, getTemplateThumbnailUrl } from "@/lib/photoTemplateRenderer";
import littleVips from "@/assets/little-vips.webp";

import {
  MAX_FILE_MB,
  compressImage,
  malaysiaDate,
  photoApiUrl,
  uploadPhoto,
  type GuestPhoto,
  type PendingPhoto,
  type WishRow,
} from "@/lib/photoUpload";
import PhotoBarcode from "@/components/photos/PhotoBarcode";
import PhotoLogEntry from "@/components/photos/PhotoLogEntry";
import IgStoryPicker from "@/components/photos/IgStoryPicker";
import VisaTile, { type VisaAccent } from "@/components/photos/VisaTile";
import WishPostcard from "@/components/photos/WishPostcard";
import { STORY_TEMPLATES, getStoryTemplateById } from "@/data/igStoryTemplates";
import { composeStoryImage } from "@/lib/igStoryRenderer";

const GuestPhotos = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storyFileInputRef = useRef<HTMLInputElement>(null);
  const [igStoryPickerOpen, setIgStoryPickerOpen] = useState(false);
  const [selectedStoryTemplateId, setSelectedStoryTemplateId] = useState(
    STORY_TEMPLATES.find((template) => template.id === "botanical-frame")?.id ??
      STORY_TEMPLATES[0].id,
  );
  const [storyPreview, setStoryPreview] = useState<{
    blob: Blob;
    previewUrl: string;
    templateId: string;
  } | null>(null);
  const [storySourceBlob, setStorySourceBlob] = useState<Blob | null>(null);
  const [storyApplying, setStoryApplying] = useState(false);
  const [storyError, setStoryError] = useState("");
  const [storyInfo, setStoryInfo] = useState("");
  const [storyCameraOpen, setStoryCameraOpen] = useState(false);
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
  const [pendingNewPhotos, setPendingNewPhotos] = useState<GuestPhoto[]>([]);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [slideshowPlaying, setSlideshowPlaying] = useState(true);
  const [slideshowIndex, setSlideshowIndex] = useState(0);
  const photosRef = useRef<GuestPhoto[]>([]);
  const slideshowOpenRef = useRef(false);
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
    return () => {
      if (storyPreview) URL.revokeObjectURL(storyPreview.previewUrl);
    };
  }, [storyPreview]);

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
      `${photoApiUrl}/api/photos?visitor_id=${encodeURIComponent(getVisitorId())}&limit=300`,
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
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    slideshowOpenRef.current = slideshowOpen;
  }, [slideshowOpen]);

  // Light polling keeps the gallery fresh during the reception without
  // interrupting the guest with a full reload. New photos wait behind a badge
  // unless the live slideshow is open, where they are added immediately.
  useEffect(() => {
    if (!photoApiUrl) return;

    let active = true;

    const poll = async () => {
      if (document.visibilityState === "hidden") return;

      try {
        const response = await fetch(
          `${photoApiUrl}/api/photos?visitor_id=${encodeURIComponent(getVisitorId())}&limit=300`,
          { cache: "no-store" },
        );
        if (!response.ok) return;

        const { photos: items } = (await response.json()) as { photos: GuestPhoto[] };
        if (!active) return;

        const currentIds = new Set(photosRef.current.map((photo) => photo.id));
        const newItems = items.filter((photo) => !currentIds.has(photo.id));
        if (newItems.length === 0) return;

        if (slideshowOpenRef.current) {
          setPhotos((current) => [...newItems, ...current]);
          setPendingNewPhotos([]);
          return;
        }

        setPendingNewPhotos((existing) => {
          const known = new Set([...currentIds, ...existing.map((photo) => photo.id)]);
          const unique = newItems.filter((photo) => !known.has(photo.id));
          return unique.length > 0 ? [...unique, ...existing] : existing;
        });
      } catch {
        // Silent: the manual refresh button still reports errors.
      }
    };

    const timer = window.setInterval(() => void poll(), 45_000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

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
          .map((photo) => photo.guest_name?.trim().toLowerCase())
          .filter((value): value is string => Boolean(value)),
      ).size,
    [photos],
  );

  const slideshowPhoto = visiblePhotos[slideshowIndex] ?? visiblePhotos[0];

  useEffect(() => {
    if (!slideshowOpen) return;
    if (visiblePhotos.length === 0) {
      setSlideshowOpen(false);
      return;
    }
    setSlideshowIndex((current) =>
      Math.min(current, Math.max(0, visiblePhotos.length - 1)),
    );
  }, [slideshowOpen, visiblePhotos.length]);

  useEffect(() => {
    if (!slideshowOpen || !slideshowPlaying || visiblePhotos.length < 2) return;

    const timer = window.setInterval(() => {
      setSlideshowIndex((current) => (current + 1) % visiblePhotos.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [slideshowOpen, slideshowPlaying, visiblePhotos.length]);

  useEffect(() => {
    if (!slideshowOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSlideshowOpen(false);
        return;
      }
      if (visiblePhotos.length < 2) return;
      if (event.key === "ArrowRight") {
        setSlideshowIndex((current) => (current + 1) % visiblePhotos.length);
      } else if (event.key === "ArrowLeft") {
        setSlideshowIndex(
          (current) => (current - 1 + visiblePhotos.length) % visiblePhotos.length,
        );
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [slideshowOpen, visiblePhotos.length]);

  const isLive = useMemo(() => {
    const wedding = new Date("2026-12-24T12:00:00+08:00");
    return malaysiaDate(new Date()) === malaysiaDate(wedding);
  }, []);

  const reloadGallery = () => {
    setPendingNewPhotos([]);
    setRefreshKey((key) => key + 1);
  };

  const applyPendingPhotos = () => {
    if (pendingNewPhotos.length === 0) return;
    setPhotos((current) => [...pendingNewPhotos, ...current]);
    setPendingNewPhotos([]);
  };

  const openSlideshow = () => {
    if (visiblePhotos.length === 0) return;
    if (pendingNewPhotos.length > 0) {
      setPhotos((current) => [...pendingNewPhotos, ...current]);
      setPendingNewPhotos([]);
    }
    setSlideshowIndex(0);
    setSlideshowPlaying(true);
    setSlideshowOpen(true);
  };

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

    const cleanName = wishName.trim() || "Tetamu";
    const cleanMessage = wishMessage.trim();

    let { error } = await supabase.from("wishes").insert({
      name: cleanName,
      message: cleanMessage,
      source: "guestbook",
      visitor_id: getVisitorId(),
    });

    // Older databases may not have the `source`/`visitor_id` columns yet.
    if (error && /source|visitor_id/i.test(error.message)) {
      const retry = await supabase.from("wishes").insert({
        name: cleanName,
        message: cleanMessage,
      });
      error = retry.error;
    }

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

  const openIgStoryPicker = () => {
    setStoryError("");
    setStoryInfo("");
    setIgStoryPickerOpen(true);
  };

  const processStoryTemplate = async (rawBlob: Blob, templateId: string) => {
    const template = getStoryTemplateById(templateId);
    if (!template) return;

    setStoryApplying(true);
    setStoryError("");
    setStoryInfo("");
    try {
      const storyBlob = await composeStoryImage(rawBlob, template);
      setStorySourceBlob(rawBlob);
      setStoryPreview({
        blob: storyBlob,
        previewUrl: URL.createObjectURL(storyBlob),
        templateId: template.id,
      });
      setSelectedStoryTemplateId(template.id);
      setIgStoryPickerOpen(false);
    } catch (error) {
      console.error("Failed to compose IG story:", error);
      setStoryError("Story gagal diproses. Sila cuba lagi.");
    } finally {
      setStoryApplying(false);
    }
  };

  const handleStoryFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setStoryError("Sila pilih fail gambar sahaja.");
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setStoryError(`Saiz gambar mesti kurang daripada ${MAX_FILE_MB}MB.`);
      return;
    }

    void processStoryTemplate(file, selectedStoryTemplateId);
  };

  const handleStoryCameraCapture = (rawBlob: Blob) => {
    setStoryCameraOpen(false);
    void processStoryTemplate(rawBlob, selectedStoryTemplateId);
  };

  const downloadStoryImage = () => {
    if (!storyPreview) return;
    const link = document.createElement("a");
    link.href = storyPreview.previewUrl;
    link.download = `aidit-athirah-story-${storyPreview.templateId}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const shareStoryToInstagram = async () => {
    if (!storyPreview) return;
    setStoryError("");
    setStoryInfo("");

    const fileName = `aidit-athirah-story-${storyPreview.templateId}.jpg`;
    const file = new File([storyPreview.blob], fileName, { type: "image/jpeg" });
    const shareNavigator = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
      share?: (data: ShareData) => Promise<void>;
    };
    const isMobileDevice =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      window.matchMedia?.("(pointer: coarse)").matches;

    // Desktop browsers may expose an OS share dialog that has no Instagram
    // target. Use native share only on mobile/tablet; on desktop download and
    // open Instagram directly.
    if (isMobileDevice && shareNavigator.canShare?.({ files: [file] }) && shareNavigator.share) {
      try {
        await shareNavigator.share({
          files: [file],
          title: "Aidit & Athirah",
          text: "Kongsi momen kami di IG Story ✨",
        });
        setStoryInfo("Gambar dihantar ke menu kongsi. Pilih Instagram → Story.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    downloadStoryImage();
    setStoryInfo("Gambar disimpan. Instagram dibuka — upload sebagai Story.");
    const opened = window.open("https://www.instagram.com/", "_blank");
    if (opened) {
      try {
        opened.opener = null;
      } catch {
        // Cross-origin window; ignore.
      }
    } else {
      window.location.href = "https://www.instagram.com/";
    }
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
      formData.append("visitor_id", getVisitorId());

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
      reloadGallery();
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
              <div className="relative -mx-4 -mt-6 flex items-start gap-2 px-3 pt-3">
                <div className="w-[52%] shrink-0">
                  <img
                    src={littleVips}
                    alt="Anak-anak Aidit & Athirah"
                    className="block h-auto w-full object-contain drop-shadow-[0_8px_12px_rgba(61,47,34,0.18)]"
                  />
                </div>
                <div className="min-w-0 flex-1 pt-1 text-right">
                  <p className="font-mono text-[7px] uppercase tracking-[0.22em] text-[#8a6a44]">
                    Aidit &amp; Athirah
                  </p>
                  <h1 className="mt-1 whitespace-nowrap font-display text-[clamp(1.35rem,6.2vw,1.7rem)] leading-[0.95] text-[#4d3d2b]">
                    Wedding Tag
                  </h1>
                  <p className="mt-1.5 font-mono text-[7px] uppercase tracking-[0.14em] text-[#7f6a52]">
                    {name.trim() || "Tetamu"} · 24 Dis 2026
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#b79c72]/60 bg-[#e8d8bd]/60 px-2.5 py-1 font-mono text-[7px] uppercase tracking-[0.12em] text-[#8a7559]">
                    <span className="text-[#c9a86a]">✦</span>
                    Our little VIPs
                    <span className="text-[#c9a86a]">✦</span>
                  </span>
                </div>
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
                <VisaTile
                  tone="kraft"
                  wide
                  icon={Instagram}
                  code="TAG 08"
                  title="IG Story"
                  subtitle={`${STORY_TEMPLATES.length} template story · Kongsi ke Instagram`}
                  accent="rose"
                  badge="Instagram"
                  onClick={openIgStoryPicker}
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
          <input
            ref={storyFileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleStoryFile}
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
                  {pendingNewPhotos.length > 0 && (
                    <span className="ml-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#c9a86a] px-1 py-0.5 text-[8px] leading-none text-white">
                      {pendingNewPhotos.length}
                    </span>
                  )}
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
                    <div className="flex items-center gap-2">
                      {visiblePhotos.length > 0 && (
                        <button
                          type="button"
                          onClick={openSlideshow}
                          aria-label="Main slideshow"
                          title="Main slideshow"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#b79c72]/35 bg-white/45 text-[#8a6a44] transition-colors hover:bg-white/70"
                        >
                          <Play className="h-3 w-3 fill-current" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={reloadGallery}
                        className="inline-flex items-center gap-1 font-mono text-[6px] uppercase tracking-[0.12em] text-[#8a6a44] transition-colors hover:text-[#4d3d2b]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Muat semula
                      </button>
                    </div>
                  </div>

                  {pendingNewPhotos.length > 0 && (
                    <button
                      type="button"
                      onClick={applyPendingPhotos}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-[#c9a86a]/60 bg-[#e8d8bd]/80 px-4 py-2.5 text-[11px] font-semibold text-[#4d3d2b] shadow-sm transition-colors hover:bg-[#e8d8bd]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {pendingNewPhotos.length} gambar baru · Ketik untuk tunjuk
                    </button>
                  )}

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
                        onClick={reloadGallery}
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
                          <PhotoLogEntry
                            key={photo.id}
                            photo={photo}
                            index={index}
                            onOpen={setActivePhoto}
                            onToggleLike={(id) => void toggleLike(id)}
                          />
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
                    wishes.map((wish) => <WishPostcard key={wish.id} wish={wish} />)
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
                    maxLength={120}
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

              <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 content-start gap-3 overflow-y-auto p-5">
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
                    maxLength={120}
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

      <AnimatePresence>
        {slideshowOpen && slideshowPhoto && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Slideshow gambar tetamu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex flex-col bg-[#0c0b09]/97 text-white"
          >
            <div className="flex items-center justify-between px-4 pb-2 pt-[calc(1rem+env(safe-area-inset-top))]">
              <div className="flex items-center gap-2">
                {isLive && (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                )}
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/60">
                  {isLive ? "Live slideshow" : "Slideshow gambar"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlideshowOpen(false)}
                aria-label="Tutup slideshow"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4">
              <button
                type="button"
                onClick={() =>
                  setSlideshowIndex(
                    (current) =>
                      (current - 1 + visiblePhotos.length) % Math.max(visiblePhotos.length, 1),
                  )
                }
                aria-label="Gambar sebelum ini"
                className="absolute left-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white/80 backdrop-blur-sm transition-colors hover:bg-black/60"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <motion.img
                key={slideshowPhoto.id}
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35 }}
                src={slideshowPhoto.image_url}
                alt={`Gambar daripada ${slideshowPhoto.guest_name || "tetamu"}`}
                className="max-h-[68svh] w-full max-w-[900px] rounded-[18px] object-contain"
              />

              <button
                type="button"
                onClick={() =>
                  setSlideshowIndex(
                    (current) => (current + 1) % Math.max(visiblePhotos.length, 1),
                  )
                }
                aria-label="Gambar seterusnya"
                className="absolute right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white/80 backdrop-blur-sm transition-colors hover:bg-black/60"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 text-center">
              <p className="font-display text-xl">{slideshowPhoto.guest_name || "Tetamu"}</p>
              {slideshowPhoto.message && (
                <p className="mx-auto mt-1 max-w-[560px] font-serif text-sm italic leading-relaxed text-white/70">
                  “{slideshowPhoto.message}”
                </p>
              )}

              <div className="mt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSlideshowPlaying((current) => !current)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20"
                >
                  {slideshowPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Main
                    </>
                  )}
                </button>
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/50">
                  {slideshowIndex + 1} / {visiblePhotos.length}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <IgStoryPicker
        open={igStoryPickerOpen}
        selectedTemplateId={selectedStoryTemplateId}
        applying={storyApplying}
        error={storyError}
        onSelectTemplate={setSelectedStoryTemplateId}
        onPickFromGallery={() => storyFileInputRef.current?.click()}
        onOpenCamera={() => setStoryCameraOpen(true)}
        onClose={() => {
          setIgStoryPickerOpen(false);
          setStoryError("");
        }}
      />

      <AnimatePresence>
        {storyCameraOpen && (
          <GuestPhotoCamera
            initialTemplateId={null}
            hideTemplates
            onClose={() => setStoryCameraOpen(false)}
            onCapture={(rawBlob) => handleStoryCameraCapture(rawBlob)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {storyPreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[96] flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setStoryPreview(null)}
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
                onClick={() => setStoryPreview(null)}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-slate-500"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>

              <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
                <Instagram className="h-3 w-3" />
                IG Story siap
              </p>
              <h2 className="mt-1 font-display text-2xl text-slate-700">Sedia untuk story</h2>

              <div className="relative mt-3 overflow-hidden rounded-[18px] bg-black/5 p-2">
                <img
                  src={storyPreview.previewUrl}
                  alt="Preview IG Story"
                  className="mx-auto max-h-[46svh] w-auto rounded-[14px] object-contain"
                />
                {storyApplying && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
                    <Loader2 className="h-6 w-6 animate-spin text-[#72809c]" />
                  </div>
                )}
              </div>

              <div className="mt-3">
                <p className="mb-1.5 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-400">
                  Tukar template
                </p>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {STORY_TEMPLATES.map((template) => {
                    const active = template.id === storyPreview.templateId;
                    return (
                      <button
                        key={template.id}
                        type="button"
                        disabled={storyApplying}
                        onClick={() => {
                          if (storySourceBlob && !active) {
                            void processStoryTemplate(storySourceBlob, template.id);
                          }
                        }}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                          active
                            ? "border-[#c9a86a] bg-[#c9a86a] text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ background: template.accent }}
                        />
                        {template.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {storyError && (
                <p
                  role="alert"
                  className="mt-2 rounded-xl bg-rose-50 px-4 py-3 text-center text-xs text-rose-700"
                >
                  {storyError}
                </p>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={downloadStoryImage}
                  disabled={storyApplying}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5 text-[#72809c]" />
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStoryPreview(null);
                    setStoryError("");
                    setStoryInfo("");
                    setIgStoryPickerOpen(true);
                  }}
                  disabled={storyApplying}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#d7dbea] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#72809c]" />
                  Foto lain
                </button>
              </div>

              <button
                type="button"
                onClick={() => void shareStoryToInstagram()}
                disabled={storyApplying}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-60"
              >
                <Instagram className="h-4 w-4" />
                Kongsi ke IG Story
              </button>

              <p
                className={`mt-2 text-center font-serif text-[11px] italic leading-relaxed ${
                  storyInfo ? "text-[#72809c]" : "text-slate-400"
                }`}
              >
                {storyInfo ||
                  "Di telefon, pilih Instagram/Story dari menu kongsi. Jika tidak tersedia, gambar disimpan dan Instagram akan dibuka."}
              </p>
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
