import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { createUuid, getVisitorId, trackInvitationOpen } from "@/lib/tracking";
import {
  clearCooldown,
  cooldownMessage,
  getCooldownRemaining,
  markCooldown,
} from "@/lib/cooldown";
import {
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Heart,
  Images,
  MailCheck,
  MapPin,
  Navigation,
  Phone,
  Plane,
  Route,
  Send,
  Share2,
  Shirt,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import MemoryJourney from "@/components/wedding/MemoryJourney";
import GuestPhotoQR from "@/components/wedding/GuestPhotoQR";
import MomentsGallery from "@/components/wedding/MomentsGallery";
import GiftRegistry from "@/components/wedding/GiftRegistry";
import DressCodePanel from "@/components/wedding/DressCode";
import WeddingLogo from "@/components/wedding/WeddingLogo";
import ThankYouPopup from "@/components/wedding/ThankYouPopup";
import {
  timelineFlightCode,
  weddingSessions,
  weddingTimelineEvents,
  type TimelineSessionId,
} from "@/data/weddingTimeline";
import { weddingContacts as contacts } from "@/data/weddingContacts";
import moment13 from "@/assets/moment-13.jpeg";
import venueImg from "@/assets/venue-gazebo.jpg";
import calendarDecember from "@/assets/calendar-december.webp";
import dressCodeCover from "@/assets/dress-code-cover-trim.png";
import weddingSong from "@/assets/river-flows-in-you.mp3";

type InfoKey = "calendar" | "location" | "rsvp" | "gallery" | "gift" | "salamkaut" | "dresscode" | "contact" | "journey" | "photos";

const quickCards: Array<{
  id: InfoKey;
  title: string;
  caption: string;
  icon: typeof CalendarDays;
}> = [
  { id: "calendar", title: "Kalendar", caption: "Simpan tarikh", icon: CalendarDays },
  { id: "location", title: "Lokasi", caption: "Peta & Waze", icon: MapPin },
  { id: "rsvp", title: "RSVP", caption: "Sahkan tempat", icon: MailCheck },
  { id: "gallery", title: "Galeri", caption: "Foto tetamu", icon: Images },
  { id: "dresscode", title: "Dress Code", caption: "Panduan pakaian", icon: Shirt },
  { id: "gift", title: "Hadiah", caption: "Hadiah bersama", icon: Gift },
  { id: "salamkaut", title: "Token Kasih", caption: "Dari hati", icon: Heart },
  { id: "contact", title: "Hubungi", caption: "Tanya keluarga", icon: Phone },
  { id: "photos", title: "Foto", caption: "Scan & kongsi", icon: Camera },
];

const paymentUrl = "https://payment.tngdigital.com.my/sc/bDLob4bj0L";

const calendarDetails = "20261224T040000Z/20261224T083000Z";
const calendarText = encodeURIComponent("Aidit & Athirah Wedding Reception");
const calendarLocation = encodeURIComponent("Moara Hall, Kota Bharu, Kelantan");
const calendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${calendarText}&dates=${calendarDetails}&location=${calendarLocation}`;
const mapUrl = "https://maps.app.goo.gl/pxRuAqg48ZSom6Cr9";
const wazeUrl = "https://ul.waze.com/ul?place=ChIJS5t3JtmxtjERS174U4EmYdE&ll=6.13278620%2C102.31163470&navigate=yes&utm_campaign=live_map&utm_source=waze_website&utm_medium=lm_share_location";
const weddingDateMs = new Date("2026-12-24T12:00:00+08:00").getTime();
const salamKautStorageKey = "forever-pass-salamkaut-v1";
const invitationGuideStorageKey = "forever-pass-guide-shown-v1";
const checkInStorageKey = "forever-pass-checkin-v1";
const mutedStorageKey = "forever-pass-muted-v1";
const rsvpClosedAckStorageKey = "forever-pass-rsvp-closed-ack-v1";
// RSVP is open for late guests too: no deadline. Guests must still submit an RSVP and wish.
const isRsvpClosed = () => false;

type CheckInRecord = {
  id: string;
  name: string;
  attendance: string;
  pax: number;
  wishes: string;
  at: string;
};

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const readStoredCheckIn = (): CheckInRecord | null => {
  try {
    const raw = window.localStorage.getItem(checkInStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CheckInRecord>;
    if (!parsed?.name || !parsed.id || !isUuid(parsed.id)) return null;
    return {
      id: parsed.id,
      name: parsed.name,
      attendance: parsed.attendance ?? "Attending",
      pax: Number(parsed.pax) || 0,
      wishes: parsed.wishes ?? "",
      at: parsed.at ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
};

const attendanceLabelFor = (value: string) =>
  value === "Attending" ? "Hadir" : value === "Maybe" ? "Mungkin" : "Tidak hadir";

const isMissingRpc = (message: string) =>
  /could not find the function|function .* does not exist|schema cache/i.test(message);

const friendlyRsvpError = (error: unknown) => {
  const message = error instanceof Error ? error.message : "";

  if (
    !message ||
    /row-level security|duplicate key|permission denied|invalid input syntax|schema cache|failed to fetch|could not find the function|does not exist|invalid api key|jwt/i.test(
      message,
    )
  ) {
    return "Sambungan bermasalah. Sila cuba lagi.";
  }

  return message;
};

const barcodeBars = Array.from({ length: 38 }, (_, index) => ({
  width: index % 4 === 0 || index % 9 === 0 ? 2 : 1,
  height: 18 + ((index * 5) % 18),
}));

const Index = () => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [guestName, setGuestName] = useState("Dear Guest");
  const [isOpen, setIsOpen] = useState(false);
  const [activeInfo, setActiveInfo] = useState<InfoKey | null>(null);
  const [pendingOpenInfo, setPendingOpenInfo] = useState<InfoKey | null>(null);
  const [showGuideTour, setShowGuideTour] = useState(false);
  const [shouldShowGuideAfterOpen, setShouldShowGuideAfterOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  const [wishesRefreshKey, setWishesRefreshKey] = useState(0);
  const [checkIn, setCheckIn] = useState<CheckInRecord | null>(() => readStoredCheckIn());
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [lastRsvpEntry, setLastRsvpEntry] = useState<RsvpEntry | null>(null);
  const [guideStartAt, setGuideStartAt] = useState(0);
  const [isMuted, setIsMuted] = useState(() => {
    try {
      return window.localStorage.getItem(mutedStorageKey) === "1";
    } catch {
      return false;
    }
  });
  const [rsvpClosedAcknowledged, setRsvpClosedAcknowledged] = useState(() => {
    try {
      return window.localStorage.getItem(rsvpClosedAckStorageKey) === "1";
    } catch {
      return false;
    }
  });

  const checkedIn = Boolean(checkIn);
  const rsvpClosed = isRsvpClosed();

  const activeCard = useMemo(
    () => quickCards.find((card) => card.id === activeInfo && card.id !== "journey"),
    [activeInfo],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const name = params.get("to") || params.get("guest");
    if (name) setGuestName(decodeURIComponent(name));

    const open = params.get("open");
    if (open && quickCards.some((card) => card.id === open)) {
      setPendingOpenInfo(open as InfoKey);
    }
  }, []);

  useEffect(() => {
    if (!pendingOpenInfo || !isOpen || showCheckIn) return;
    setActiveInfo(pendingOpenInfo);
    setPendingOpenInfo(null);
  }, [pendingOpenInfo, isOpen, showCheckIn]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!isOpen) {
      audio.pause();
      audio.currentTime = 0;
      return;
    }

    if (isMuted) {
      audio.pause();
      return;
    }

    audio.volume = 0.45;
    void audio.play().catch(() => undefined);
  }, [isOpen, isMuted]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "" : "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const findExistingRsvp = async (name: string): Promise<RsvpLookupResult[]> => {
    const { data, error } = await supabase.rpc("lookup_rsvp_by_name", {
      p_name: name,
    });

    // Older databases do not have lookup_rsvp_by_name yet; treat that as
    // "no match" so RSVP submission keeps working.
    if (error) return [];
    return Array.isArray(data) ? (data as RsvpLookupResult[]) : [];
  };

  const updateRsvpRow = async (id: string, entry: RsvpEntry, previousWishes: string) => {
    const wish = entry.wishes.trim();

    const { data: updated, error: updateError } = await supabase.rpc("update_rsvp_entry_v2", {
      p_id: id,
      p_name: entry.name,
      p_attendance: entry.attendance,
      p_pax: entry.pax,
      p_wishes: wish,
    });

    if (updateError && !isMissingRpc(updateError.message)) {
      throw new Error(updateError.message);
    }

    if (!updateError) {
      if (updated === false) {
        throw new Error("Rekod RSVP tidak dijumpai.");
      }
      setWishesRefreshKey((key) => key + 1);
      return;
    }

    // Legacy fallback until supabase/rsvp_wish_link.sql has been run.
    const { data: legacyData, error: legacyError } = await supabase.rpc("update_rsvp_entry", {
      p_id: id,
      p_name: entry.name,
      p_attendance: entry.attendance,
      p_pax: entry.pax,
      p_wishes: wish,
    });

    if (legacyError) {
      throw new Error(legacyError.message);
    }

    if (legacyData === false) {
      // The device still keeps this check-in, but the row is gone (for example
      // it was deleted from the dashboard). Save it again with the same id so
      // the guest's edit is not lost.
      const { error: insertError } = await supabase.from("rsvp_entries").insert({
        id,
        name: entry.name,
        attendance: entry.attendance,
        pax: entry.pax,
        wishes: wish,
      });

      if (insertError) {
        throw new Error(insertError.message);
      }
    }

    // Older check-ins may have been saved before the wish was mandatory.
    // When the guest finally adds it, also publish it to the public wish wall.
    if (previousWishes.trim().length < 3) {
      const { error: wishError } = await supabase.from("wishes").insert({
        name: entry.name,
        message: wish,
      });
      if (wishError) {
        throw new Error(wishError.message);
      }
      setWishesRefreshKey((key) => key + 1);
    }
  };

  const saveRsvpEntry = async (entry: RsvpEntry): Promise<string> => {
    if (isRsvpClosed()) {
      throw new Error("Tempoh RSVP telah tamat.");
    }

    const wish = entry.wishes.trim();
    if (wish.length < 3) {
      throw new Error("Sila tinggalkan ucapan untuk pengantin (sekurang-kurangnya 3 aksara).");
    }

    // A guest may RSVP again from another device. Look for an existing record
    // with the same name and ask whether to update it instead of creating a
    // duplicate row. The lookup RPC only returns a tiny summary, and guests can
    // always decline when the name belongs to someone else.
    const matches = await findExistingRsvp(entry.name).catch(() => []);
    if (matches.length > 0) {
      const latest = matches[0];
      const when = new Date(latest.created_at).toLocaleDateString("ms-MY", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

      const reuse = window.confirm(
        `Kami jumpa RSVP sedia ada untuk nama "${latest.name}" (dihantar ${when}).\n\n` +
          "Klik OK untuk kemaskini rekod itu, atau Cancel untuk simpan sebagai RSVP baru.",
      );

      if (reuse) {
        await updateRsvpRow(latest.id, entry, latest.wishes ?? "");
        return latest.id;
      }
    }

    // Generate the ids on the device so the guest can update this exact row
    // later without needing read/update access on the public table.
    const id = createUuid();
    const wishId = createUuid();

    const { error: rpcError } = await supabase.rpc("create_rsvp_entry", {
      p_id: id,
      p_wish_id: wishId,
      p_name: entry.name,
      p_attendance: entry.attendance,
      p_pax: entry.pax,
      p_wishes: wish,
      p_visitor_id: getVisitorId(),
    });

    if (rpcError) {
      if (!isMissingRpc(rpcError.message)) {
        throw new Error(rpcError.message);
      }

      // Legacy fallback until supabase/rsvp_wish_link.sql has been run.
      const { error: wishError } = await supabase.from("wishes").insert({
        name: entry.name,
        message: wish,
      });
      if (wishError) {
        throw new Error(wishError.message);
      }

      const { error: rsvpError } = await supabase.from("rsvp_entries").insert({
        id,
        name: entry.name,
        attendance: entry.attendance,
        pax: entry.pax,
        wishes: wish,
      });

      if (rsvpError) {
        throw new Error(rsvpError.message);
      }
    }

    setWishesRefreshKey((key) => key + 1);
    return id;
  };

  const addRsvpEntry = async (entry: RsvpEntry) => {
    await saveRsvpEntry(entry);
    setLastRsvpEntry(entry);
    setSubmitted(true);
  };

  const persistCheckIn = (record: CheckInRecord) => {
    setCheckIn(record);
    setLastRsvpEntry(record);

    try {
      window.localStorage.setItem(checkInStorageKey, JSON.stringify(record));
    } catch {
      // Storage blocked (private mode). The guest can still continue this session.
    }
  };

  const completeCheckIn = async (entry: RsvpEntry) => {
    const id = await saveRsvpEntry(entry);

    persistCheckIn({
      ...entry,
      id,
      at: new Date().toISOString(),
    });
  };

  const updateCheckIn = async (entry: RsvpEntry) => {
    if (isRsvpClosed()) {
      throw new Error("Tempoh kemaskini RSVP telah tamat.");
    }

    if (!checkIn?.id) {
      throw new Error("Tiada rekod RSVP pada peranti ini.");
    }

    const wish = entry.wishes.trim();
    if (wish.length < 3) {
      throw new Error("Sila lengkapkan ucapan untuk pengantin (sekurang-kurangnya 3 aksara).");
    }

    await updateRsvpRow(checkIn.id, entry, checkIn.wishes);

    persistCheckIn({
      ...checkIn,
      name: entry.name,
      attendance: entry.attendance,
      pax: entry.pax,
      wishes: wish,
    });
  };

  const clearCheckInForAnotherGuest = () => {
    try {
      window.localStorage.removeItem(checkInStorageKey);
    } catch {
      // Ignore blocked storage.
    }

    clearCooldown("rsvp-create");
    clearCooldown("rsvp-update");
    setCheckIn(null);
    setLastRsvpEntry(null);
    setSubmitted(false);
  };

  const lookupRsvpForRestore = async (name: string): Promise<RsvpLookupResult[]> => {
    // Partial search (for example "Aidit" finds "Aiditttttt"). Falls back to the
    // exact-name lookup until supabase/rsvp_search.sql has been run.
    const { data, error } = await supabase.rpc("search_rsvp_by_name", {
      p_query: name,
    });

    if (error && isMissingRpc(error.message)) {
      const exact = await supabase.rpc("lookup_rsvp_by_name", { p_name: name });
      if (exact.error) {
        throw new Error("Carian RSVP tidak tersedia buat masa ini. Sila cuba sebentar lagi.");
      }
      return Array.isArray(exact.data) ? (exact.data as RsvpLookupResult[]) : [];
    }

    if (error) {
      throw new Error("Carian RSVP tidak tersedia buat masa ini. Sila cuba sebentar lagi.");
    }

    return Array.isArray(data) ? (data as RsvpLookupResult[]) : [];
  };

  const restoreCheckInFromLookup = (match: RsvpLookupResult) => {
    persistCheckIn({
      id: match.id,
      name: match.name,
      attendance: match.attendance,
      pax: Number(match.pax) || 0,
      wishes: match.wishes ?? "",
      at: new Date().toISOString(),
    });
  };

  const playWeddingSong = () => {
    if (isMuted) return;
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.45;
    audio.play().catch(() => undefined);
  };

  const toggleMute = () => {
    setIsMuted((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(mutedStorageKey, next ? "1" : "0");
      } catch {
        // Storage blocked; the choice still applies for this session.
      }
      return next;
    });
  };

  const shareInvitation = async () => {
    const guest = guestName && guestName !== "Dear Guest" ? guestName : "";
    const url = guest
      ? `${window.location.origin}${window.location.pathname}?to=${encodeURIComponent(guest)}`
      : `${window.location.origin}${window.location.pathname}`;

    const shareData = {
      title: "Aidit & Athirah — Jemputan Perkahwinan",
      text: "Dengan penuh kasih, kami menjemput anda ke majlis perkahwinan Aidit & Athirah.",
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }

      await navigator.clipboard.writeText(url);
      setShareStatus("copied");
      window.setTimeout(() => setShareStatus("idle"), 2500);
    } catch (error) {
      // The guest may have dismissed the share sheet; fall back to copying.
      if (error instanceof DOMException && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        setShareStatus("copied");
        window.setTimeout(() => setShareStatus("idle"), 2500);
      } catch {
        // Clipboard blocked; nothing else to do.
      }
    }
  };

  return (
    <main className="min-h-[100svh] w-full max-w-full overflow-x-hidden bg-[#eef0f4] text-slate-800">
      <audio ref={audioRef} src={weddingSong} loop preload="none" />
      <AnimatePresence>
        {!isOpen && (
          <PassportCover
            guestName={checkIn?.name || guestName}
            onOpen={() => {
              setIsOpen(true);
              playWeddingSong();
              trackInvitationOpen({
                guestName: guestName === "Dear Guest" ? undefined : guestName,
              });

              if (!checkedIn && !(rsvpClosed && rsvpClosedAcknowledged)) {
                setShowCheckIn(true);
              } else if (window.localStorage.getItem(invitationGuideStorageKey) !== "shown") {
                setShouldShowGuideAfterOpen(true);
              }
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="relative min-h-[100svh] px-3 py-4 sm:px-4 sm:py-5"
          >
            <BackgroundTexture />

            <section className="relative z-10 mx-auto max-w-[430px] pb-24 sm:pb-10">
              <header className="sticky top-3 z-20 mb-4 flex items-center justify-between rounded-[26px] border border-white/70 bg-white/75 px-4 py-3 shadow-sm backdrop-blur-md">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-slate-400">
                    8:36 / WA Business
                  </p>
                  <p className="mt-1 font-display text-lg text-slate-700">Wedding Pass</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void shareInvitation()}
                    aria-label="Kongsi jemputan"
                    title={shareStatus === "copied" ? "Pautan disalin" : "Kongsi jemputan"}
                    className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#72809c] shadow-sm transition-transform hover:scale-105"
                  >
                    <Share2 className="h-4 w-4" />
                    {shareStatus === "copied" && (
                      <span className="absolute -bottom-8 right-0 whitespace-nowrap rounded-full bg-slate-800 px-2 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-white">
                        Pautan disalin
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-pressed={isMuted}
                    aria-label={isMuted ? "Hidupkan muzik" : "Matikan muzik"}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-[#72809c] shadow-sm transition-transform hover:scale-105"
                  >
                    {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#72809c] text-white shadow-sm transition-transform hover:scale-105"
                    aria-label="Kembali ke muka depan"
                  >
                    <Plane className="h-4 w-4" />
                  </button>
                </div>
              </header>

              <section className="rounded-[30px] border border-white/80 bg-[#f9f7f1]/95 p-3 shadow-[0_24px_80px_rgba(80,88,110,0.18)] sm:rounded-[34px] sm:p-4">
                <div className="grid grid-cols-[1fr_0.9fr] gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveInfo("gallery")}
                    data-tour-target="gallery"
                    className="group min-h-[168px] rounded-[20px] bg-[#74819d] p-4 text-center text-white shadow-sm transition-transform duration-300 hover:-translate-y-0.5 sm:min-h-[178px]"
                  >
                    <p className="font-serif text-sm italic text-white/80">Wedding</p>
                    <h1 className="mt-1 font-display text-[1.65rem] leading-none tracking-wide">PASSPORT</h1>
                    <div className="mx-auto my-5 flex h-14 w-14 items-center justify-center rounded-full border border-white/50 sm:h-16 sm:w-16">
                      <WeddingLogo className="h-9 w-11 text-[#f9f7f1] sm:h-10 sm:w-12" />
                    </div>
                    <p className="text-xs uppercase tracking-[0.16em] text-white/85">
                      Aidit & Athirah
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-white/80">24 December 2026</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveInfo("rsvp")}
                    data-tour-target="rsvp"
                    className="rounded-[20px] border border-slate-200 bg-white p-3 text-left shadow-sm transition-transform duration-300 hover:-translate-y-0.5 sm:p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <p className="font-display text-xl text-[#72809c]">RSVP</p>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-[#72809c]">
                        <Plane className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400 sm:text-[9px]">
                      Kasih keluarga ke dewan majlis
                    </p>
                    <div className="my-4 border-t border-dashed border-slate-300" />
                    {checkIn ? (
                      <div>
                        <p className="text-xs font-medium text-emerald-600">Check-in selesai</p>
                        <p className="mt-1 break-words font-mono text-sm font-semibold text-slate-700">
                          {checkIn.name}
                        </p>
                        <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.12em] text-slate-400">
                          {attendanceLabelFor(checkIn.attendance)}
                          {checkIn.attendance === "Unable to attend" ? "" : ` · ${checkIn.pax} tetamu`}
                        </p>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-slate-500">Status RSVP</p>
                        <p className="mt-1 font-mono text-sm font-semibold text-slate-700">Terbuka</p>
                      </>
                    )}
                    <Barcode compact />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveInfo("calendar")}
                  data-tour-target="calendar"
                  className="mt-3 min-h-20 w-full rounded-[22px] border border-[#d7dbea] bg-[#c7d0e4] px-4 py-4 text-center shadow-md transition-transform duration-300 hover:-translate-y-0.5 sm:px-5"
                >
                  <p className="font-display text-xl text-slate-700">Kalendar</p>
                  <p className="mx-auto mt-1 max-w-[300px] font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500 sm:text-[10px] sm:tracking-[0.2em]">
                    Khamis, 24 Disember 2026
                    <br />
                    {"12:00 tengah\u00A0hari – 4:30 petang"}
                  </p>
                </button>

                <BoardingTicket
                  guestName={checkIn?.name || (guestName === "Dear Guest" ? "Tetamu" : guestName)}
                  checkedIn={checkedIn}
                />

                <div className="relative mt-4 overflow-hidden rounded-[26px] border border-slate-200 bg-white p-4">
                  <div className="absolute right-5 top-6 text-[#72809c]">
                    <Plane className="h-6 w-6 rotate-45" />
                  </div>
                  <div className="flex gap-1.5 min-[400px]:gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveInfo("journey")}
                      className="group w-[94px] shrink-0 rotate-[-7deg] rounded-md bg-white p-1 shadow-lg transition-transform duration-300 hover:rotate-[-3deg] min-[400px]:w-[108px]"
                    >
                      <img
                        src={moment13}
                        alt="Journey moment"
                        className="aspect-[3/2] w-full rounded-sm object-cover"
                      />
                      <p className="py-1 font-serif text-xs italic text-slate-500">Journey</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveInfo("location")}
                      data-tour-target="venueCard"
                      className="group mt-6 w-[78px] shrink-0 rotate-[6deg] rounded-md bg-white p-1 shadow-lg transition-transform duration-300 hover:rotate-[2deg] min-[400px]:mt-7 min-[400px]:w-[88px]"
                    >
                      <img
                        src={venueImg}
                        alt="Venue preview"
                        className="h-[70px] w-full rounded-sm object-cover min-[400px]:h-[78px]"
                      />
                      <p className="py-1 font-serif text-xs italic text-slate-500">Lokasi</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveInfo("dresscode")}
                      data-tour-target="dresscodeCard"
                      className="group mt-3 w-[78px] shrink-0 rotate-[9deg] rounded-md bg-white p-1 shadow-lg transition-transform duration-300 hover:rotate-[3deg] min-[400px]:w-[88px]"
                      aria-label="Buka dress code"
                    >
                      <img
                        src={dressCodeCover}
                        alt="Dress code"
                        className="h-[70px] w-full rounded-sm bg-white object-contain min-[400px]:h-[78px]"
                      />
                      <p className="py-1 font-serif text-xs italic text-slate-500">Dress code</p>
                    </button>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-dashed border-slate-200 pt-3.5">
                    <div className="min-w-0">
                      <p className="font-serif text-[15px] italic leading-tight text-slate-500">
                        Perjalanan kami ke selamanya
                      </p>
                      <p className="mt-1 font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400">
                        Dari perkenalan ke selamanya
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveInfo("journey")}
                      data-tour-target="journey"
                      className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d7dbea] bg-[#eef1f7] px-3.5 py-2 text-[11px] font-medium text-[#64728e] transition-colors hover:bg-[#e3e8f2]"
                      aria-label="Buka memory journey"
                    >
                      <Route className="h-3.5 w-3.5" />
                      Journey
                      <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {quickCards
                    .filter(
                      (card) =>
                        card.id === "gift" ||
                        card.id === "salamkaut" ||
                        card.id === "contact" ||
                        card.id === "photos",
                    )
                    .map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setActiveInfo(card.id)}
                        data-tour-target={card.id}
                        className="group flex min-h-[100px] flex-col items-start justify-start rounded-[20px] border border-slate-200 bg-white p-4 text-left shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#f4f6fb]"
                      >
                        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#72809c] text-white transition-transform duration-300 group-hover:scale-105">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="block font-display text-lg text-slate-700">{card.title}</span>
                        <span className="mt-1 block text-xs text-slate-400">{card.caption}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="mt-5 rounded-[30px] border border-white/80 bg-[#f9f7f1]/95 p-4 shadow-[0_24px_80px_rgba(80,88,110,0.13)] sm:rounded-[34px] sm:p-5">
                <CountdownStrip />
                <MalayInvitationCard />
                <Timeline />
                <button
                  type="button"
                  onClick={() => setActiveInfo("contact")}
                  className="mt-5 flex w-full items-center justify-center gap-3 rounded-[22px] bg-[#72809c] px-5 py-4 text-white transition-colors hover:bg-[#66738d]"
                >
                  <Phone className="h-5 w-5" />
                  Contact Family
                </button>
                <GuestWishes
                  refreshKey={wishesRefreshKey}
                  onWriteWish={() => setActiveInfo("rsvp")}
                />
                <footer className="mt-8 border-t border-dashed border-[#e4dccb] pt-6 text-center">
                  <div className="mx-auto mb-3 h-px w-12 bg-gradient-to-r from-transparent via-[#c9a86a]/70 to-transparent" />
                  <p className="font-display text-lg italic leading-relaxed text-slate-700">
                    &ldquo;Baarakallahu lakuma wa baaraka &lsquo;alaikuma wa jama&lsquo;a bainakuma fi khair&rdquo;
                  </p>
                  <p className="mx-auto mt-2 max-w-[300px] font-serif text-xs italic leading-relaxed text-slate-500">
                    Semoga Allah memberkati kalian berdua, melimpahkan keberkatan ke atas kalian, dan menghimpunkan kalian berdua dalam kebaikan.
                  </p>
                  <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.26em] text-[#a8895e]">
                    Aidit &amp; Athirah · 24 Disember 2026
                  </p>
                </footer>
              </section>
            </section>

            <InfoPopup
              activeCard={activeCard}
              activeInfo={activeInfo}
              submitted={submitted || checkedIn}
              submittedEntry={
                lastRsvpEntry ??
                (checkIn
                  ? {
                      name: checkIn.name,
                      attendance: checkIn.attendance,
                      pax: checkIn.pax,
                      wishes: checkIn.wishes,
                    }
                  : null)
              }
              rsvpClosed={rsvpClosed}
              onClose={() => {
                setActiveInfo(null);
                setSubmitted(false);
              }}
              onSubmitted={addRsvpEntry}
              onNavigate={setActiveInfo}
              onEditRsvp={
                checkedIn && !rsvpClosed
                  ? () => {
                      setActiveInfo(null);
                      setShowCheckIn(true);
                    }
                  : undefined
              }
              onSwitchGuest={
                checkedIn && !rsvpClosed
                  ? () => {
                      setActiveInfo(null);
                      clearCheckInForAnotherGuest();
                      setShowCheckIn(true);
                    }
                  : undefined
              }
            />

            {showCheckIn && (
              <CheckInGate
                guestName={guestName}
                initialEntry={checkIn}
                closed={rsvpClosed}
                isMuted={isMuted}
                onToggleMute={toggleMute}
                onCreate={completeCheckIn}
                onUpdate={updateCheckIn}
                onSwitchGuest={clearCheckInForAnotherGuest}
                onLookupRsvp={lookupRsvpForRestore}
                onRestore={(match) => {
                  restoreCheckInFromLookup(match);
                  setShowCheckIn(false);
                  if (window.localStorage.getItem(invitationGuideStorageKey) !== "shown") {
                    setGuideStartAt(1);
                    setShouldShowGuideAfterOpen(true);
                  }
                }}
                onEnter={() => {
                  if (rsvpClosed) {
                    setRsvpClosedAcknowledged(true);
                    try {
                      window.localStorage.setItem(rsvpClosedAckStorageKey, "1");
                    } catch {
                      // Storage blocked; the notice will show again next visit.
                    }
                  }
                  setShowCheckIn(false);
                  if (window.localStorage.getItem(invitationGuideStorageKey) !== "shown") {
                    setGuideStartAt(1);
                    setShouldShowGuideAfterOpen(true);
                  }
                }}
              />
            )}
            <AnimatePresence>
              {activeInfo === "journey" && (
                <MemoryJourney
                  key="memory-journey"
                  onClose={() => setActiveInfo(null)}
                  guestName={checkIn?.name || guestName}
                />
              )}
            </AnimatePresence>
            <MobileDock onSelect={setActiveInfo} />
            <motion.button
              type="button"
              drag
              dragMomentum={false}
              dragElastic={0.08}
              dragConstraints={{
                left: -window.innerWidth + 68,
                right: 0,
                top: -window.innerHeight + 68,
                bottom: 0,
              }}
              whileDrag={{ scale: 1.12 }}
              whileTap={{ scale: 0.94 }}
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
              onClick={() => {
                setGuideStartAt(0);
                setShowGuideTour(true);
              }}
              className="fixed bottom-24 right-4 z-30 flex h-14 w-14 touch-none items-center justify-center rounded-full border border-white/80 bg-[#72809c] text-white shadow-[0_10px_30px_rgba(65,78,104,0.38)] sm:bottom-8 sm:right-8"
              aria-label="Buka panduan jemputan. Seret untuk alihkan butang."
              title="Panduan jemputan · seret untuk alihkan"
            >
              <Plane className="h-6 w-6" />
            </motion.button>
            {(showGuideTour || shouldShowGuideAfterOpen) && (
              <InvitationGuideTour
                startAt={guideStartAt}
                onClose={() => {
                  setShowGuideTour(false);
                  setShouldShowGuideAfterOpen(false);
                  window.localStorage.setItem(invitationGuideStorageKey, "shown");
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};

const guideSteps = [
  {
    target: "rsvp",
    title: "Sahkan Kehadiran (RSVP)",
    detail:
      "Tekan pas masuk ini untuk lihat atau kemaskini kehadiran anda. Nama, bilangan tetamu dan ucapan anda tersimpan di sini.",
  },
  {
    target: "venueCard",
    title: "Lokasi Majlis",
    detail:
      "Tekan gambar Venue untuk lihat alamat penuh dan terus buka Google Maps atau Waze ke Moara Hall, Kota Bharu.",
  },
  {
    target: "dresscodeCard",
    title: "Panduan Pakaian",
    detail:
      "Tekan gambar Dress code untuk lihat warna dan panduan pakaian untuk keluarga pengantin serta tetamu.",
  },
  {
    target: "journey",
    title: "Journey Kami",
    detail:
      "Baca cerita kami dari pertama bertemu hingga hari ini. Tekan gambar untuk besarkan, dan tinggalkan like atau komen pada setiap moment.",
  },
  {
    target: "photos",
    title: "Foto Tetamu",
    detail:
      "Kongsi gambar anda sepanjang majlis. Tekan card Photos, ambil atau pilih gambar, kemudian muat naik ke galeri tetamu.",
  },
] as const;

const InvitationGuideTour = ({
  onClose,
  startAt = 0,
}: {
  onClose: () => void;
  startAt?: number;
}) => {
  const [stepIndex, setStepIndex] = useState(() =>
    Math.max(0, Math.min(guideSteps.length - 1, startAt)),
  );
  const [spotlight, setSpotlight] = useState<DOMRect | null>(null);
  const step = guideSteps[stepIndex];

  useEffect(() => {
    const target = document.querySelector<HTMLElement>(`[data-tour-target="${step.target}"]`);
    if (!target) return;

    target.scrollIntoView({ behavior: "smooth", block: "center" });
    const timer = window.setTimeout(() => setSpotlight(target.getBoundingClientRect()), 450);
    const updatePosition = () => setSpotlight(target.getBoundingClientRect());
    window.addEventListener("scroll", updatePosition, { passive: true });
    window.addEventListener("resize", updatePosition);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", updatePosition);
      window.removeEventListener("resize", updatePosition);
    };
  }, [step.target]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const width = Math.min(340, window.innerWidth - 32);
  const left = spotlight
    ? Math.max(16, Math.min(window.innerWidth - width - 16, spotlight.left + spotlight.width / 2 - width / 2))
    : 16;
  const top = spotlight
    ? Math.max(16, Math.min(window.innerHeight - 250, spotlight.top > window.innerHeight * 0.58 ? spotlight.top - 230 : spotlight.bottom + 18))
    : 90;

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Panduan penggunaan kad jemputan">
      <svg className="pointer-events-none fixed inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <mask id="invitation-tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {spotlight && (
              <rect
                x={Math.max(4, spotlight.left - 8)}
                y={Math.max(4, spotlight.top - 8)}
                width={spotlight.width + 16}
                height={spotlight.height + 16}
                rx="24"
                fill="black"
                style={{ transition: "all 350ms ease" }}
              />
            )}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(25, 34, 50, .72)" mask="url(#invitation-tour-mask)" />
        {spotlight && (
          <rect
            x={Math.max(4, spotlight.left - 8)}
            y={Math.max(4, spotlight.top - 8)}
            width={spotlight.width + 16}
            height={spotlight.height + 16}
            rx="24"
            fill="none"
            stroke="rgba(255,255,255,.95)"
            strokeWidth="2"
            style={{ transition: "all 350ms ease" }}
          />
        )}
      </svg>

      <AnimatePresence mode="wait">
        <motion.section
          key={step.target}
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.22 }}
          className="fixed overflow-y-auto overscroll-contain rounded-[24px] border border-white/80 bg-[#f9f7f1] p-5 text-slate-700 shadow-[0_24px_80px_rgba(20,28,40,.35)]"
          style={{ top, left, width, maxHeight: "calc(100vh - 32px)" }}
        >
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
              Panduan Jemputan · {String(stepIndex + 1).padStart(2, "0")} / {String(guideSteps.length).padStart(2, "0")}
            </p>
            <button type="button" onClick={onClose} className="rounded-full px-2 py-1 text-xs text-slate-500">Tutup</button>
          </div>
          <h2 className="mt-2 font-display text-2xl text-[#72809c]">{step.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.detail}</p>
          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
              disabled={stepIndex === 0}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-600 disabled:opacity-40"
            >
              Kembali
            </button>
            <button
              type="button"
              onClick={() => stepIndex === guideSteps.length - 1 ? onClose() : setStepIndex((current) => current + 1)}
              className="rounded-full bg-[#72809c] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#64728e]"
            >
              {stepIndex === guideSteps.length - 1 ? "Selesai" : "Seterusnya"}
            </button>
          </div>
        </motion.section>
      </AnimatePresence>
    </div>
  );
};

const MalayInvitationCard = () => (
  <article className="relative mt-5 overflow-hidden rounded-[24px] border border-[#e4dccb] bg-[#fffdf8] px-4 pb-5 pt-[84px] text-center shadow-sm">
    <div className="pointer-events-none absolute inset-2 rounded-[18px] border border-[#c9a86a]/35" />
    <div className="absolute left-1/2 top-0 h-12 w-14 -translate-x-1/2 bg-gradient-to-r from-[#5c6982] via-[#8b98b2] to-[#55617a] [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" />
    <div className="absolute left-1/2 top-5 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-[radial-gradient(circle_at_34%_28%,#e8cd98,#c9a86a_56%,#9f7d48_100%)] shadow-[inset_0_0_0_2px_rgba(255,255,255,0.25),inset_0_-2px_4px_rgba(80,55,20,0.24),0_5px_10px_rgba(90,65,30,0.25)]">
      <WeddingLogo className="h-9 w-11 text-[#5e4a2c]" />
    </div>

    <div className="relative">
      <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#a8895e]">
        Perkahwinan · 24.12.2026
      </p>
      <h2 className="mt-1 font-display text-xl leading-snug text-[#5c6982]">
        JEMPUTAN PERKAHWINAN
      </h2>
      <div className="mx-auto mt-3 h-px w-12 bg-gradient-to-r from-transparent via-[#c9a86a] to-transparent" />

      <p className="mx-auto mt-3 max-w-[330px] font-serif text-[13.5px] leading-relaxed text-slate-600">
        Assalamualaikum warahmatullahi wabarakatuh dan salam sejahtera,
      </p>
      <p className="mt-3 font-serif text-[13.5px] leading-relaxed text-slate-600">
        Dengan penuh kesyukuran ke hadrat Allah SWT, kami
      </p>

      <div className="mt-2">
        <p className="break-words font-display text-[12px] font-semibold leading-relaxed tracking-[0.06em] text-[#5c6982]">
          AZMI BIN MAT JUSOH
        </p>
        <p className="my-1 font-serif text-sm italic text-[#a8895e]">&amp;</p>
        <p className="break-words font-display text-[12px] font-semibold leading-relaxed tracking-[0.06em] text-[#5c6982]">
          FARIDAH BINTI ABDUL HAMID
        </p>
      </div>

      <p className="mt-3 font-serif text-[13.5px] leading-relaxed text-slate-600">
        dengan segala hormatnya menjemput Dato’/Datin/Tuan/Puan/Encik/Cik ke majlis
        perkahwinan anakanda kami
      </p>

      <div className="relative mt-4 overflow-hidden rounded-[16px] border border-[#c9a86a]/25 bg-[#f9f7f1]/80 px-3 py-4">
        <Heart className="pointer-events-none absolute left-2 top-2 h-3 w-3 text-[#c9a86a]/30" />
        <Heart className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 text-[#c9a86a]/30" />

        <p className="font-mono text-[6px] uppercase tracking-[0.22em] text-[#a8895e]">
          The Bride
        </p>
        <p className="mt-1 break-words font-display text-sm font-semibold leading-relaxed tracking-[0.07em] text-[#5c6982]">
          NUR ATHIRAH BINTI AZMI
        </p>

        <div className="my-2.5 flex items-center justify-center gap-2">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#c9a86a]/50" />
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#c9a86a]/40 bg-white/70 text-[#c9a86a] shadow-sm">
            <Heart className="h-3.5 w-3.5 fill-[#c9a86a]/30" />
          </span>
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#c9a86a]/50" />
        </div>

        <p className="font-mono text-[6px] uppercase tracking-[0.22em] text-[#a8895e]">
          The Groom
        </p>
        <p className="mt-1 break-words font-display text-sm font-semibold leading-relaxed tracking-[0.07em] text-[#5c6982]">
          MUHAMAD AIDIT HAIKAL BIN ZAINUDDIN
        </p>

        <p className="mt-2 text-center font-serif text-[10.5px] italic text-[#a8895e]">
          two hearts, one promise
        </p>
      </div>

      <div className="mt-4 space-y-2 border-y border-dashed border-[#e4dccb] py-3 text-left">
        <div className="flex items-start justify-between gap-3">
          <span className="font-mono text-[6.5px] uppercase tracking-[0.14em] text-[#a29a8a]">Tarikh</span>
          <span className="text-right font-serif text-[13px] leading-snug text-slate-600">
            Khamis, 24 Disember 2026
            <br />
            <span className="text-[12px] text-slate-500">14 Rejab 1448H</span>
          </span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="font-mono text-[6.5px] uppercase tracking-[0.14em] text-[#a29a8a]">Masa</span>
          <span className="text-right font-serif text-[13px] leading-snug text-slate-600">12.00 tengah hari</span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <span className="font-mono text-[6.5px] uppercase tracking-[0.14em] text-[#a29a8a]">Tempat</span>
          <span className="text-right font-serif text-[13px] leading-snug text-slate-600">
            <b className="font-semibold text-slate-700">MOARA HALL</b>
            <br />
            Lot 418, Hujung Tanjung, Pulau Belanga,
            <br />
            16100 Kota Bharu, Kelantan
          </span>
        </div>
      </div>

      <p className="mt-4 font-serif text-[12.5px] italic leading-relaxed text-slate-600">
        Semoga kehadiran serta doa restu anda dapat menyerikan majlis dan menambahkan
        keberkatan buat kedua-dua mempelai. Insya-Allah.
      </p>

      <div className="mt-4 flex items-center justify-center gap-2">
        <span className="h-px w-6 bg-[#e4dccb]" />
        <WeddingLogo className="h-4 w-5 text-[#c9a86a]" />
        <span className="h-px w-6 bg-[#e4dccb]" />
      </div>
    </div>
  </article>
);

const PassportCover = ({ guestName, onOpen }: { guestName: string; onOpen: () => void }) => (
  <motion.section
    className="fixed inset-0 z-50 grid min-h-[100svh] place-items-center overflow-hidden bg-[#eef0f4] px-5 py-6"
    exit={{ opacity: 0, scale: 1.04 }}
    transition={{ duration: 0.55 }}
  >
    <BackgroundTexture />
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.7 }}
      className="relative z-10 w-full max-w-[330px] text-center"
    >
      <div
        role="button"
        tabIndex={0}
        aria-label="Buka jemputan perkahwinan"
        onClick={onOpen}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen();
          }
        }}
        className="cursor-pointer rounded-[30px] border border-white/80 bg-[#f9f7f1] p-4 shadow-[0_24px_90px_rgba(80,88,110,0.22)] outline-none transition-transform hover:scale-[1.01] focus-visible:ring-2 focus-visible:ring-[#72809c] focus-visible:ring-offset-4 sm:p-5"
      >
        <div className="rounded-[24px] bg-[#72809c] px-6 py-7 text-white sm:py-8">
          <p className="rounded-t-xl bg-white/14 py-2 font-mono text-[10px] uppercase tracking-[0.28em] text-white/75">
            Wedding Pass
          </p>
          <p className="mt-8 font-serif text-lg italic text-white/80">Wedding</p>
          <h1 className="mt-1 font-display text-3xl tracking-wide">PASSPORT</h1>
          <div className="mx-auto my-8 flex h-28 w-28 items-center justify-center rounded-full border border-white/45">
            <WeddingLogo className="h-20 w-24 text-[#e8cd98]" />
          </div>
          <p className="text-xs uppercase tracking-[0.24em] text-white/85">Aidit</p>
          <p className="font-serif text-lg italic text-white/80">&</p>
          <p className="text-xs uppercase tracking-[0.24em] text-white/85">Athirah</p>
          <p className="mt-3 font-mono text-xs tracking-[0.12em] text-white/80 sm:text-sm">24 December 2026</p>
        </div>
        <Barcode />
      </div>

      <p className="mt-6 font-serif text-lg italic text-slate-500">
        {guestName === "Dear Guest" ? "Tetamu yang dihormati" : guestName}, jemputan anda sedia.
      </p>
      <button
        type="button"
        onClick={onOpen}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-transparent px-5 py-3 font-mono text-xs uppercase tracking-[0.2em] text-slate-600 transition-colors hover:text-[#72809c]"
      >
        <Plane className="h-4 w-4" />
        Buka
      </button>
    </motion.div>
  </motion.section>
);

const BackgroundTexture = () => (
  <>
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,0.9),transparent_30%),radial-gradient(circle_at_80%_0%,rgba(114,128,156,0.24),transparent_28%),linear-gradient(180deg,#eef0f4,#f7f3ed)]" />
    <div className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:linear-gradient(rgba(15,23,42,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.5)_1px,transparent_1px)] [background-size:34px_34px]" />
  </>
);

const BoardingTicket = ({
  guestName,
  checkedIn = false,
}: {
  guestName: string;
  checkedIn?: boolean;
}) => (
  <div className="mt-3">
    <div className="grid grid-cols-[1fr_88px] overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
      <div className="p-3.5">
        <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400 sm:text-[9px] sm:tracking-[0.2em]">
          Boarding Ticket to be married
        </p>

        <div className="mt-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div>
            <p className="font-display text-2xl leading-none text-slate-700">SGL</p>
            <p className="mt-0.5 text-[9px] uppercase tracking-[0.15em] text-slate-400">Single</p>
          </div>
          <Plane className="h-4 w-4 rotate-45 text-[#72809c]" />
          <div className="text-right">
            <p className="font-display text-2xl leading-none text-slate-700">FRV</p>
            <p className="mt-0.5 text-[9px] uppercase tracking-[0.15em] text-slate-400">Forever</p>
          </div>
        </div>

        <div className="my-2.5 border-t border-dashed border-slate-300" />

        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div>
            <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400">Passenger</p>
            <p className="mt-0.5 break-words font-medium text-slate-700">{guestName}</p>
          </div>
          <div>
            <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-slate-400">Gate</p>
            <p className="mt-0.5 break-words font-medium text-slate-700">Moara Hall</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center gap-2 border-l border-dashed border-slate-300 bg-[#f4efe4] px-2 py-3">
        <p className="text-center font-mono text-[7px] uppercase leading-relaxed tracking-[0.14em] text-slate-400">
          Flight
          <span className="mt-0.5 block text-[10px] font-semibold tracking-[0.06em] text-[#5b6884]">
            {timelineFlightCode}
          </span>
        </p>
        <div className="flex items-end justify-center gap-[1.5px]" aria-hidden="true">
          {barcodeBars.slice(0, 11).map((bar, index) => (
            <span
              key={index}
              className="rounded-sm bg-[#6f7c93]/65"
              style={{ width: 1.5, height: Math.round(bar.height * 0.72) }}
            />
          ))}
        </div>
      </div>
    </div>
    {checkedIn && (
      <p className="mt-2 text-center font-mono text-[8px] uppercase tracking-[0.18em] text-emerald-600">
        ✓ Check-in selesai · {guestName}
      </p>
    )}
  </div>
);

const getTimeLeft = () => {
  const diff = Math.max(0, weddingDateMs - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
};

const CountdownStrip = () => {
  const [timeLeft, setTimeLeft] = useState(getTimeLeft);

  useEffect(() => {
    const timer = window.setInterval(() => setTimeLeft(getTimeLeft()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const units = [
    ["Hari", timeLeft.days],
    ["Jam", timeLeft.hours],
    ["Minit", timeLeft.minutes],
    ["Saat", timeLeft.seconds],
  ] as const;

  return (
    <div className="grid grid-cols-4 gap-2">
      {units.map(([label, value]) => (
        <div key={label} className="rounded-[18px] border border-slate-200 bg-white px-2 py-3 text-center sm:p-3">
          <p className="font-display text-2xl text-[#72809c]">
            {String(value).padStart(2, "0")}
          </p>
          <p className="mt-1 text-[8px] uppercase tracking-[0.12em] text-slate-400 sm:text-[9px] sm:tracking-[0.18em]">{label}</p>
        </div>
      ))}
    </div>
  );
};

const TimelineBulletList = ({
  items,
  className = "mt-1.5",
}: {
  items: string[];
  className?: string;
}) => (
  <ul className={`space-y-0.5 ${className}`}>
    {items.map((item) => (
      <li
        key={item}
        className="relative pl-3 font-serif text-[12.5px] italic leading-snug text-[#6f7889]"
      >
        <span
          className="absolute left-[2px] top-[7px] h-[3px] w-[3px] rounded-full bg-[#b6ac97]"
          aria-hidden="true"
        />
        {item}
      </li>
    ))}
  </ul>
);

const Timeline = () => {
  const [activeSession, setActiveSession] = useState<TimelineSessionId>("resepsi");
  const session =
    weddingSessions.find((item) => item.id === activeSession) ?? weddingSessions[0];
  const events = weddingTimelineEvents.filter(
    (event) => event.session === activeSession,
  );

  return (
    <div className="mt-6">
      <div className="text-center">
        <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
          Urutan · Hari Majlis
        </p>
        <h2 className="mt-1 font-display text-2xl tracking-wide text-slate-700">
          Jadual Majlis
        </h2>
        <p className="mt-1 font-serif text-sm italic text-slate-500">
          Aidit &amp; Athirah · menuju selamanya
        </p>
        <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-[#a8895e]">
          24 Disember 2026 / 14 Rejab 1448H
        </p>
        <div className="mx-auto mt-4 h-px w-12 bg-gradient-to-r from-transparent via-[#c9a86a]/70 to-transparent" />
      </div>

      <div className="mt-4 flex justify-center">
        <div
          role="tablist"
          aria-label="Pilih sesi tentatif majlis"
          className="flex gap-1 rounded-full border border-[#e4dccb] bg-white/70 p-1 shadow-sm"
        >
          {weddingSessions.map((item, index) => {
            const active = item.id === activeSession;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSession(item.id)}
                className={`rounded-full px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.14em] transition-colors ${
                  active
                    ? "bg-[#2f3745] text-[#fffdf8] shadow-sm"
                    : "text-[#8a93a3] hover:text-[#5c6982]"
                }`}
              >
                <span className={`mr-1.5 ${active ? "text-[#e8cd98]" : "text-[#a8895e]"}`}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                {item.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeSession}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          <div className="mt-4 flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.18em] text-[#9a9182]">
              <Plane className="h-3 w-3 rotate-45" aria-hidden="true" />
              Boardingpass
            </span>
            <span className="font-mono text-[7px] uppercase tracking-[0.18em] text-[#9a9182]">
              {session.tag}
            </span>
          </div>

          {session.note && (
            <p className="mt-2 text-center font-serif text-[13px] italic text-[#8a93a3]">
              {session.note}
            </p>
          )}

          <div className="mt-4 space-y-4">
            {events.map((event, index) => (
              <motion.article
                key={`${event.session}-${event.time}-${event.title}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.3) }}
                className={`relative grid grid-cols-[64px_1fr_46px] overflow-hidden rounded-[15px] border border-[#e4dccb] bg-[#fffdf8] shadow-[0_12px_28px_rgba(90,95,110,0.08)] ${
                  index % 2 === 0 ? "-rotate-[0.35deg]" : "rotate-[0.45deg]"
                }`}
              >
                <div className="border-r border-dashed border-[#d8d0be] bg-[#f3eee3]/60 px-1 py-4 text-center">
                  <p
                    className={`font-mono font-semibold leading-none text-[#72809c] ${
                      event.timeEnd ? "text-[12px]" : "text-[13px]"
                    }`}
                  >
                    {event.time}
                  </p>
                  {event.timeEnd && (
                    <>
                      <span
                        className="mx-auto my-1 block h-px w-4 bg-[#c9cfdb]"
                        aria-hidden="true"
                      />
                      <p className="font-mono text-[11px] font-medium leading-none text-[#8a94a8]">
                        {event.timeEnd}
                      </p>
                    </>
                  )}
                  <p className="mt-1.5 font-mono text-[6px] uppercase tracking-[0.12em] text-[#a29a8a]">
                    {event.period}
                  </p>
                </div>

                <div className="px-3 py-3.5">
                  <p className="font-mono text-[7px] uppercase tracking-[0.18em] text-[#b0a792]">
                    Urutan · {String(index + 1).padStart(2, "0")}
                  </p>
                  <h3 className="mt-0.5 font-display text-[17px] leading-tight text-slate-700">
                    {event.title}
                  </h3>

                  {event.detail && (
                    <p className="mt-1 font-serif text-[13.5px] italic leading-snug text-slate-500">
                      {event.detail}
                    </p>
                  )}

                  {event.bullets && <TimelineBulletList items={event.bullets} />}

                  {event.groups?.map((group) => (
                    <div key={group.label ?? group.items[0]}>
                      {group.label && (
                        <p className="mt-1.5 font-mono text-[6.5px] uppercase tracking-[0.16em] text-[#a8895e]">
                          {group.label}
                        </p>
                      )}
                      <TimelineBulletList
                        items={group.items}
                        className={group.label ? "mt-0.5" : "mt-1.5"}
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-col items-center justify-center gap-1.5 border-l border-dashed border-[#d8d0be] bg-[#f3eee3]/55 px-1 py-2">
                  <Plane className="h-3.5 w-3.5 rotate-45 text-[#72809c]" aria-hidden="true" />
                  <div
                    className="h-6 w-[18px] bg-[repeating-linear-gradient(90deg,#6c788d_0_1px,transparent_1px_3px)] opacity-90"
                    aria-hidden="true"
                  />
                  <p className="font-mono text-[6px] tracking-[0.04em] text-[#a29a8a]">
                    {timelineFlightCode}
                  </p>
                </div>

                <span className="pointer-events-none absolute -top-1.5 left-[63px] h-3 w-3 rounded-full border border-[#e4dccb] bg-[#f9f7f1]" />
                <span className="pointer-events-none absolute -bottom-1.5 left-[63px] h-3 w-3 rounded-full border border-[#e4dccb] bg-[#f9f7f1]" />
              </motion.article>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

type WishRow = {
  id: string;
  name: string | null;
  message: string;
  created_at: string;
};

const formatWishDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ms-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const GuestWishes = ({
  refreshKey,
  onWriteWish,
}: {
  refreshKey: number;
  onWriteWish: () => void;
}) => {
  const [wishes, setWishes] = useState<WishRow[]>([]);
  const [loading, setLoading] = useState(true);
  const railRef = useRef<HTMLDivElement>(null);
  const [activeWish, setActiveWish] = useState(0);
  const [showAllWishes, setShowAllWishes] = useState(false);
  const wishItems = wishes.slice(0, 5);

  useEffect(() => {
    setActiveWish(0);
    railRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  }, [refreshKey, wishes.length]);

  const scrollToWish = (index: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.children[index] as HTMLElement | undefined;
    if (!card) return;
    const railRect = rail.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    rail.scrollTo({
      left: rail.scrollLeft + cardRect.left - railRect.left,
      behavior: "smooth",
    });
  };

  const goToWish = (direction: number) => {
    if (wishItems.length < 2) return;
    const next = (activeWish + direction + wishItems.length) % wishItems.length;
    scrollToWish(next);
  };

  const handleWishScroll = () => {
    const rail = railRef.current;
    if (!rail) return;
    const railRect = rail.getBoundingClientRect();
    const center = railRect.left + railRect.width / 2;
    let closest = 0;
    let closestDistance = Number.POSITIVE_INFINITY;

    Array.from(rail.children).forEach((child, index) => {
      const rect = (child as HTMLElement).getBoundingClientRect();
      const distance = Math.abs(rect.left + rect.width / 2 - center);
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = index;
      }
    });

    setActiveWish(closest);
  };

  useEffect(() => {
    let cancelled = false;

    const loadWishes = async () => {
      const { data, error } = await supabase
        .from("wishes")
        .select("id, name, message, created_at")
        .eq("is_visible", true)
        .order("created_at", { ascending: false })
        .limit(200);

      if (cancelled) return;
      if (error) {
        console.error("Failed to load wishes:", error.message);
      } else if (data) {
        setWishes(data as WishRow[]);
      }
      setLoading(false);
    };

    void loadWishes();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!showAllWishes) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [showAllWishes]);

  return (
    <section
      data-tour-target="wishes"
      className="mt-5 overflow-hidden rounded-[26px] border border-[#e4dccb] bg-white/80 p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400">
            Buku Tetamu · Ucapan
          </p>
          <h2 className="mt-1 font-display text-2xl text-slate-700">Dari Tetamu Kami</h2>
          <p className="mt-1 font-serif text-sm italic text-slate-500">
            Nota kecil buat kami berdua
          </p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e4dccb] bg-[#f9f7f1] text-[#c9a86a]">
          <Heart className="h-4 w-4 fill-[#c9a86a]/20" />
        </div>
      </div>

      <div className="mt-3 h-px bg-gradient-to-r from-transparent via-[#e4dccb] to-transparent" />

      {loading ? (
        <div className="mt-4 space-y-3">
          {[0, 1].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-[14px] bg-[#f4f1e9]" />
          ))}
        </div>
      ) : wishes.length > 0 ? (
        <>
          <div className="mt-4">
            <div
              ref={railRef}
              onScroll={handleWishScroll}
              className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {wishItems.map((wish, index) => (
                <motion.article
                  key={wish.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: index * 0.04 }}
                  className={`relative shrink-0 snap-start rounded-[14px] border border-[#e4dccb] bg-[#fffdf8] p-3.5 shadow-[0_10px_22px_rgba(90,95,110,0.06)] ${
                    wishItems.length > 1 ? "w-[88%]" : "w-full"
                  }`}
                >
                  <div className="absolute right-2.5 top-2.5 flex h-11 w-9 rotate-3 flex-col items-center justify-center gap-0.5 border border-dashed border-[#b7a78b] bg-[#f4e8d6] text-center text-[#8d7d64]">
                    <WeddingLogo className="h-4 w-5 text-[#8d7d64]" />
                    <span className="font-mono text-[4.5px] leading-none">24.12</span>
                  </div>
                  <div className="absolute right-7 top-8 flex h-9 w-9 -rotate-12 items-center justify-center rounded-full border border-[#72809c]/35 text-center font-mono text-[4.5px] leading-tight text-[#72809c]/60">
                    MOARA
                    <br />
                    HALL
                    <br />
                    2026
                  </div>

                  <p className="font-mono text-[6.5px] uppercase tracking-[0.18em] text-[#a8895e]">
                    Par avion · Postcard {String(index + 1).padStart(2, "0")}
                  </p>
                  <p className="mt-1 pr-16 font-display text-[17px] leading-tight text-slate-700">
                    {wish.name || "Tetamu"}
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap break-words font-serif text-[14.5px] italic leading-relaxed text-slate-600">
                    “{wish.message}”
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#e4dccb] pt-2">
                    <span className="font-mono text-[5.5px] uppercase tracking-[0.12em] text-slate-400">
                      {formatWishDate(wish.created_at)}
                    </span>
                    <span className="flex items-center gap-1 font-mono text-[5.5px] uppercase tracking-[0.1em] text-[#c9a86a]">
                      <Heart className="h-2.5 w-2.5 fill-current" />
                      dengan kasih
                    </span>
                  </div>
                </motion.article>
              ))}
            </div>

            {wishItems.length > 1 && (
              <>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => goToWish(-1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e4dccb] bg-white/70 text-[#72809c] transition-colors hover:bg-white"
                    aria-label="Ucapan sebelumnya"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div className="flex items-center gap-1.5">
                    {wishItems.map((wish, index) => (
                      <button
                        key={wish.id}
                        type="button"
                        onClick={() => scrollToWish(index)}
                        className={`h-1.5 rounded-full transition-all ${
                          activeWish === index ? "w-5 bg-[#c9a86a]" : "w-1.5 bg-[#d9d0be]"
                        }`}
                        aria-label={`Ucapan ${index + 1}`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => goToWish(1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#e4dccb] bg-white/70 text-[#72809c] transition-colors hover:bg-white"
                    aria-label="Ucapan seterusnya"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-center font-mono text-[5.5px] uppercase tracking-[0.14em] text-slate-400">
                  Swipe untuk ucapan lain →
                </p>
              </>
            )}
          </div>

          <div className="mt-4 space-y-2">
            {wishes.length > wishItems.length && (
              <button
                type="button"
                onClick={() => setShowAllWishes(true)}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#e4dccb] bg-[#fbf8f1] px-4 py-2.5 text-xs font-medium text-[#8d7d64] transition-colors hover:bg-[#f4efe4]"
              >
                <MailCheck className="h-3.5 w-3.5" />
                Lihat semua {wishes.length} ucapan
              </button>
            )}

            <button
              type="button"
              onClick={onWriteWish}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#d7dbea] bg-[#f4f6fb] px-4 py-2.5 text-xs font-medium text-[#64728e] transition-colors hover:bg-[#e9edf6]"
            >
              <Heart className="h-3.5 w-3.5" />
              Tinggalkan ucapan
            </button>
          </div>
        </>
      ) : (
        <div className="mt-4 rounded-[4px] bg-[repeating-linear-gradient(45deg,#72809c_0_7px,#f9f7f1_7px_14px,#c9a86a_14px_21px)] p-[3px]">
          <div className="relative rounded-[2px] bg-[#fffdf8] px-4 py-5 text-center">
            <div className="absolute right-3 top-3 flex h-11 w-9 rotate-3 flex-col items-center justify-center gap-0.5 border border-dashed border-[#b7a78b] bg-[#f4e8d6] text-center text-[#8d7d64]">
              <WeddingLogo className="h-4 w-5 text-[#8d7d64]" />
              <span className="font-mono text-[4.5px] leading-none">24.12</span>
            </div>

            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#e4dccb] bg-[#f9f7f1] text-[#c9a86a]">
              <Heart className="h-5 w-5 fill-[#c9a86a]/20" />
            </div>
            <p className="mt-2 font-display text-lg text-slate-700">Jadilah ucapan pertama</p>
            <p className="mx-auto mt-1 max-w-[250px] font-serif text-sm italic leading-relaxed text-slate-500">
              Ucapan dan doa anda akan muncul di sini selepas anda menghantar RSVP.
            </p>
            <button
              type="button"
              onClick={onWriteWish}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#72809c] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#64728e]"
            >
              <Heart className="h-3.5 w-3.5" />
              Tinggalkan ucapan
            </button>
            <p className="mt-3 font-mono text-[5.5px] uppercase tracking-[0.14em] text-slate-300">
              Kata-kata anda, kenangan kami
            </p>
          </div>
        </div>
      )}

      {createPortal(
        <AnimatePresence>
        {showAllWishes && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAllWishes(false)}
            className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ duration: 0.24 }}
              onClick={(event) => event.stopPropagation()}
              className="flex max-h-[88svh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-[26px] border border-[#e4dccb] bg-[#fffdf8] sm:rounded-[26px]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#e4dccb] px-4 py-3.5">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-slate-400">
                    Buku Tetamu
                  </p>
                  <h3 className="mt-0.5 font-display text-xl text-slate-700">
                    Semua Ucapan
                  </h3>
                  <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#a8895e]">
                    {wishes.length} ucapan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllWishes(false)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e4dccb] bg-white text-slate-500"
                  aria-label="Tutup senarai ucapan"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3.5">
                {wishes.map((wish, index) => (
                  <article
                    key={wish.id}
                    className="relative rounded-[14px] border border-[#e4dccb] bg-white p-3.5 shadow-[0_8px_18px_rgba(90,95,110,0.05)]"
                  >
                    <p className="font-mono text-[6.5px] uppercase tracking-[0.18em] text-[#a8895e]">
                      Postcard {String(index + 1).padStart(2, "0")}
                    </p>
                    <p className="mt-1 font-display text-[16px] leading-tight text-slate-700">
                      {wish.name || "Tetamu"}
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap break-words font-serif text-[14px] italic leading-relaxed text-slate-600">
                      “{wish.message}”
                    </p>
                    <p className="mt-2.5 border-t border-dashed border-[#e4dccb] pt-2 font-mono text-[6px] uppercase tracking-[0.12em] text-slate-400">
                      {formatWishDate(wish.created_at)}
                    </p>
                  </article>
                ))}
              </div>

              <div className="border-t border-[#e4dccb] px-4 py-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAllWishes(false);
                    onWriteWish();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-[#d7dbea] bg-[#f4f6fb] px-4 py-2.5 text-xs font-medium text-[#64728e] transition-colors hover:bg-[#e9edf6]"
                >
                  <Heart className="h-3.5 w-3.5" />
                  Tinggalkan ucapan
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
        document.body,
      )}
    </section>
  );
};

const MobileDock = ({ onSelect }: { onSelect: (info: InfoKey) => void }) => {
  const dockItems = quickCards.filter((card) =>
    ["calendar", "location", "rsvp", "contact"].includes(card.id),
  );

  return (
    <nav className="fixed inset-x-0 bottom-2 z-30 mx-auto w-[min(332px,calc(100vw-28px))] rounded-full border border-white/70 bg-white/72 px-2 py-1.5 shadow-[0_12px_38px_rgba(80,88,110,0.22)] backdrop-blur-md sm:hidden">
      <div className="grid grid-cols-4 gap-0.5">
        {dockItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="flex min-h-10 flex-col items-center justify-center rounded-full text-[#72809c] transition-colors active:bg-[#eef0f4]"
              aria-label={item.title}
            >
              <Icon className="h-4 w-4" />
              <span className="mt-0.5 text-[8px] font-medium leading-none">{item.title}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

type RsvpEntry = {
  name: string;
  attendance: string;
  pax: number;
  wishes: string;
};

type RsvpLookupResult = {
  id: string;
  name: string;
  attendance: string;
  pax: number;
  wishes: string | null;
  created_at: string;
};

const currency = new Intl.NumberFormat("ms-MY", {
  style: "currency",
  currency: "MYR",
  maximumFractionDigits: 0,
});

type SalamKautEntry = {
  name: string;
  amount: number;
};

const TransferDetails = () => (
  <div className="rounded-[22px] bg-white/70 p-4">
    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
      Butiran Pemindahan
    </p>
    <a
      href={paymentUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 flex min-h-12 items-center justify-center rounded-full bg-slate-700 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-800"
    >
      Buka pautan pembayaran Touch ’n Go
    </a>
    <a href={paymentUrl} target="_blank" rel="noopener noreferrer" className="mt-4 block">
      <img
        src="/duitnow-qr.png"
        alt="DuitNow QR code for payment"
        className="mx-auto block h-auto w-full max-w-[260px] rounded-[18px]"
      />
    </a>
  </div>
);

const SalamKaut = () => {
  const [entries, setEntries] = useState<SalamKautEntry[]>([]);
  const [contributorName, setContributorName] = useState("");
  const [amount, setAmount] = useState(50);
  const [thankYou, setThankYou] = useState<string | null>(null);
  const contributionTotal = entries.reduce((total, entry) => total + entry.amount, 0);

  useEffect(() => {
    const saved = window.localStorage.getItem(salamKautStorageKey);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as SalamKautEntry[];
      if (Array.isArray(parsed)) setEntries(parsed);
    } catch {
      setEntries([]);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(salamKautStorageKey, JSON.stringify(entries));
  }, [entries]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const safeAmount = Math.max(1, amount);
    const finalName = contributorName.trim() || "Guest";
    setEntries((current) => [
      ...current,
      {
        name: finalName,
        amount: safeAmount,
      },
    ]);

    void supabase
      .from("donation_confirmations")
      .insert({
        name: finalName,
        amount: String(safeAmount),
        message: "Wedding Contribution",
      })
      .then(({ error }) => {
        if (error) console.error("Failed to save salam kaut:", error.message);
      });

    setContributorName("");
    setAmount(50);
    setThankYou(
      `Sumbangan ${currency.format(safeAmount)} daripada ${finalName} telah direkodkan. Semoga Allah membalas kebaikan anda.`,
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] bg-white/65 p-4">
        <p className="font-serif text-lg italic leading-relaxed text-slate-600">
          Kehadiran dan doa restu anda adalah hadiah paling bermakna. Sebarang tanda kasih dari hati (ikhlas) amat dihargai.
        </p>
      </div>

      <TransferDetails />

      {entries.length > 0 && (
        <div className="rounded-[20px] bg-white/65 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
            Sumbangan anda
          </p>
          <div className="mt-3 space-y-2">
            {entries.map((entry, index) => (
              <div
                key={`${entry.name}-${index}`}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="truncate text-slate-500">{entry.name}</span>
                <b className="text-slate-700">{currency.format(entry.amount)}</b>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 border-t border-dashed border-[#e4dccb] pt-2">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-slate-400">
                Jumlah
              </span>
              <b className="text-slate-700">{currency.format(contributionTotal)}</b>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-[22px] bg-white/70 p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
              Sumbangan
            </p>
            <p className="mt-1 font-display text-2xl text-slate-700">
              {currency.format(amount)}
            </p>
          </div>
          <Heart className="h-8 w-8 text-[#72809c]" />
        </div>

        <label className="mt-4 block">
          <span className="sr-only">Nama anda</span>
          <input
            value={contributorName}
            onChange={(event) => setContributorName(event.target.value)}
            className="w-full rounded-xl border-0 bg-white px-4 py-3 text-sm outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-slate-500"
            placeholder="Nama anda"
            required
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-2 block text-xs font-medium text-slate-500">
            Jumlah sumbangan (ikhlas)
          </span>
          <input
            type="range"
            min={1}
            max={500}
            step={1}
            value={amount}
            onChange={(event) => setAmount(Number(event.target.value))}
            className="w-full accent-slate-700"
          />
          <div className="mt-2 flex justify-between text-[10px] text-slate-500">
            <span>RM1</span>
            <span>RM500</span>
          </div>
        </label>

        <label className="mt-4 block">
          <span className="sr-only">Donation amount</span>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(event) => setAmount(Number(event.target.value))}
            className="w-full rounded-xl border-0 bg-white px-4 py-3 text-sm outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-slate-500"
            placeholder="Jumlah"
          />
        </label>

        <button
          type="submit"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-700 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          <Heart className="h-4 w-4" />
          Hantar Token Kasih
        </button>

      </form>

      <ThankYouPopup
        open={Boolean(thankYou)}
        message={thankYou ?? ""}
        onClose={() => setThankYou(null)}
        autoCloseMs={5000}
      />
    </div>
  );
};

const Barcode = ({ compact = false }: { compact?: boolean }) => (
  <div className={compact ? "mt-4" : "mt-5"}>
    <div className="flex items-end justify-center gap-[2px]" aria-hidden="true">
      {barcodeBars.slice(0, compact ? 24 : undefined).map((bar, index) => (
        <span
          key={index}
          className="rounded-sm bg-slate-500/75"
          style={{ width: bar.width, height: compact ? Math.max(12, bar.height - 8) : bar.height }}
        />
      ))}
    </div>
  </div>
);

const CheckInTicket = ({ name, checkedIn }: { name: string; checkedIn: boolean }) => (
  <div className="relative overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-sm">
    <div className="grid grid-cols-[1fr_78px]">
      <div className="p-3">
        <p className="font-mono text-[7px] uppercase tracking-[0.16em] text-slate-400">
          Boarding ticket to be married
        </p>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div>
            <p className="font-display text-2xl leading-none text-slate-700">SGL</p>
            <p className="mt-0.5 text-[8px] uppercase tracking-[0.15em] text-slate-400">Single</p>
          </div>
          <Plane className="h-4 w-4 rotate-45 text-[#72809c]" />
          <div className="text-right">
            <p className="font-display text-2xl leading-none text-slate-700">FRV</p>
            <p className="mt-0.5 text-[8px] uppercase tracking-[0.15em] text-slate-400">Forever</p>
          </div>
        </div>

        <div className="my-3 border-t border-dashed border-slate-300" />

        <div className="flex items-start justify-between gap-3 text-[10px]">
          <div className="min-w-0">
            <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-slate-400">Passenger</p>
            <p className="mt-0.5 break-words font-medium text-slate-700">{name || "Tetamu"}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-slate-400">Gate</p>
            <p className="mt-0.5 font-medium text-slate-700">Moara Hall</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center gap-1.5 border-l border-dashed border-slate-300 bg-[#f4efe4] px-2 py-3">
        <p className="text-center font-mono text-[6px] uppercase leading-relaxed tracking-[0.12em] text-slate-400">
          Flight
          <span className="mt-0.5 block text-[8px] font-semibold tracking-[0.04em] text-[#5b6884]">
            {timelineFlightCode}
          </span>
        </p>
        <div className="flex items-end justify-center gap-[1.5px]" aria-hidden="true">
          {barcodeBars.slice(0, 9).map((bar, index) => (
            <span
              key={index}
              className="rounded-sm bg-[#6f7c93]/65"
              style={{ width: 1.5, height: Math.round(bar.height * 0.6) }}
            />
          ))}
        </div>
      </div>
    </div>

    <span
      className={`absolute left-[26%] top-[54px] rotate-[-7deg] rounded border bg-white/70 px-2 py-0.5 font-mono text-[7px] uppercase tracking-[0.14em] ${
        checkedIn
          ? "border-emerald-500/60 text-emerald-600"
          : "border-red-400/60 text-red-500/80"
      }`}
    >
      {checkedIn ? "Sudah check-in" : "Belum check-in"}
    </span>
  </div>
);

const RestoreRsvpPanel = ({
  onLookup,
  onRestore,
}: {
  onLookup: (name: string) => Promise<RsvpLookupResult[]>;
  onRestore: (match: RsvpLookupResult) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<RsvpLookupResult[] | null>(null);
  const [message, setMessage] = useState("");

  const search = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setMessage("Masukkan sekurang-kurangnya 3 huruf daripada nama anda.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const found = await onLookup(trimmed);
      setMatches(found);
      if (found.length === 0) {
        setMessage("Tiada RSVP dijumpai atas nama ini. Sila isi borang di bawah.");
      }
    } catch (lookupError) {
      setMatches(null);
      setMessage(lookupError instanceof Error ? lookupError.message : "Carian gagal.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 w-full text-center font-mono text-[8px] uppercase tracking-[0.14em] text-[#72809c] underline underline-offset-4"
      >
        Sudah RSVP sebelum ini? Cari rekod saya
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-[14px] border border-[#d7dbea] bg-white/70 p-3">
      <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-slate-400">
        Cari RSVP sedia ada
      </p>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cth: Aidit"
          aria-label="Nama seperti semasa RSVP"
          className="min-w-0 flex-1 rounded-full border border-[#e4dccb] bg-white px-3 py-2 text-sm text-slate-700"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-[#72809c] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-60"
        >
          {busy ? "..." : "Cari"}
        </button>
      </form>

      {message && <p className="mt-2 text-xs text-slate-500">{message}</p>}

      {matches && matches.length > 0 && (
        <ul className="mt-2 space-y-2">
          {matches.map((match) => (
            <li key={match.id}>
              <button
                type="button"
                onClick={() => onRestore(match)}
                className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#e4dccb] bg-white px-3 py-2 text-left text-xs text-slate-600 transition-colors hover:bg-[#f9f7f1]"
              >
                <span>
                  {match.name} · {attendanceLabelFor(match.attendance)}
                  {match.attendance === "Unable to attend" ? "" : ` · ${match.pax} tetamu`}
                </span>
                <span className="shrink-0 font-medium text-[#72809c]">Guna ini</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const CheckInGate = ({
  guestName,
  initialEntry,
  closed,
  isMuted,
  onToggleMute,
  onCreate,
  onUpdate,
  onEnter,
  onSwitchGuest,
  onLookupRsvp,
  onRestore,
}: {
  guestName: string;
  initialEntry?: CheckInRecord | null;
  closed: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onCreate: (entry: RsvpEntry) => Promise<void>;
  onUpdate: (entry: RsvpEntry) => Promise<void>;
  onEnter: () => void;
  onSwitchGuest: () => void;
  onLookupRsvp: (name: string) => Promise<RsvpLookupResult[]>;
  onRestore: (match: RsvpLookupResult) => void;
}) => {
  const defaultName = initialEntry?.name ?? (guestName === "Dear Guest" ? "" : guestName);
  const [name, setName] = useState(defaultName);
  const [attendance, setAttendance] = useState(initialEntry?.attendance ?? "Attending");
  const [pax, setPax] = useState(initialEntry?.pax ?? 1);
  const [wishes, setWishes] = useState(initialEntry?.wishes ?? "");
  const [editing, setEditing] = useState(Boolean(initialEntry));
  const [status, setStatus] = useState<"form" | "saving" | "success">("form");
  const [error, setError] = useState("");
  const [savedEntry, setSavedEntry] = useState<RsvpEntry | null>(null);

  const isNotAttending = attendance === "Unable to attend";
  const checkedIn = status === "success";

  const handleAttendanceChange = (value: string) => {
    setAttendance(value);
    if (value === "Unable to attend") setPax(0);
    else if (pax < 1) setPax(1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!name.trim()) {
      setError("Sila isi nama anda dahulu.");
      return;
    }

    if (wishes.trim().length < 3) {
      setError("Sila tinggalkan ucapan untuk pengantin (sekurang-kurangnya 3 aksara).");
      return;
    }

    const cooldownKey = editing ? "rsvp-update" : "rsvp-create";
    const cooldown = getCooldownRemaining(cooldownKey);
    if (cooldown > 0) {
      setError(cooldownMessage(cooldown));
      return;
    }

    setError("");
    setStatus("saving");

    const entry: RsvpEntry = {
      name: name.trim(),
      attendance,
      pax: isNotAttending ? 0 : Math.max(1, pax),
      wishes: wishes.trim(),
    };

    try {
      await (editing ? onUpdate(entry) : onCreate(entry));
      markCooldown(cooldownKey, 20000);
      setSavedEntry(entry);
      setStatus("success");
    } catch (saveError) {
      console.error("Check-in failed:", saveError);
      setError(friendlyRsvpError(saveError));
      setStatus("form");
    }
  };

  const handleSwitchGuest = () => {
    setName("");
    setAttendance("Attending");
    setPax(1);
    setWishes("");
    setError("");
    setSavedEntry(null);
    setEditing(false);
    setStatus("form");
    onSwitchGuest();
  };

  if (closed) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkin-title"
        className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/55 px-3 py-5 backdrop-blur-sm sm:items-center"
      >
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={isMuted}
          aria-label={isMuted ? "Hidupkan muzik" : "Matikan muzik"}
          className="fixed right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-white/90 text-[#72809c] shadow-md transition-transform hover:scale-105"
        >
          {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <div className="w-full max-w-[390px] rounded-[26px] border border-white/80 bg-[#f9f7f1] p-4 shadow-[0_24px_80px_rgba(20,28,40,0.45)]">
          <CheckInTicket
            name={initialEntry?.name ?? name}
            checkedIn={Boolean(initialEntry)}
          />

          <div className="mt-4 text-center">
            <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#a29a8a]">
              RSVP ditutup
            </p>
            <h2 id="checkin-title" className="mt-1 font-display text-2xl text-slate-700">
              Tempoh RSVP telah tamat
            </h2>
            <p className="mt-2 font-serif text-sm italic leading-relaxed text-slate-500">
              Tempoh pengesahan kehadiran berakhir pada 17 Disember 2026. Anda masih boleh
              melihat jemputan. Untuk sebarang perubahan, sila hubungi keluarga pengantin.
            </p>
            <button
              type="button"
              onClick={onEnter}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#64728e]"
            >
              Masuk ke jemputan →
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-title"
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/55 px-3 py-5 backdrop-blur-sm sm:items-center"
    >
      <button
        type="button"
        onClick={onToggleMute}
        aria-pressed={isMuted}
        aria-label={isMuted ? "Hidupkan muzik" : "Matikan muzik"}
        className="fixed right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-white/90 text-[#72809c] shadow-md transition-transform hover:scale-105"
      >
        {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>

      <div className="w-full max-w-[390px] rounded-[26px] border border-white/80 bg-[#f9f7f1] p-4 shadow-[0_24px_80px_rgba(20,28,40,0.45)]">
        <CheckInTicket
          name={savedEntry?.name ?? name}
          checkedIn={checkedIn || editing}
        />

        {checkedIn && savedEntry ? (
          <div className="mt-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600">
              <Check className="h-6 w-6" />
            </div>
            <p className="mt-3 font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
              {editing ? "RSVP dikemaskini" : "Check-in selesai"}
            </p>
            <h2 id="checkin-title" className="mt-1 font-display text-2xl text-slate-700">
              Terima kasih, {savedEntry.name.split(" ")[0]}!
            </h2>
            <p className="mt-2 font-serif text-sm italic leading-relaxed text-slate-500">
              {editing
                ? "Perubahan anda telah disimpan."
                : "Kehadiran anda telah direkodkan. Jumpa di Moara Hall."}
            </p>

            <div className="mt-3 space-y-2 rounded-[14px] border border-dashed border-[#e4dccb] bg-white/60 p-3 text-left">
              <div className="flex items-start justify-between gap-3">
                <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-400">
                  Nama
                </span>
                <span className="text-right text-xs font-medium text-slate-600">{savedEntry.name}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-400">
                  Kehadiran
                </span>
                <span className="text-xs font-medium text-slate-600">
                  {attendanceLabelFor(savedEntry.attendance)}
                </span>
              </div>
              {savedEntry.attendance !== "Unable to attend" && (
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-400">
                    Bilangan tetamu
                  </span>
                  <span className="text-xs font-medium text-slate-600">{savedEntry.pax}</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onEnter}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#64728e]"
            >
              Masuk ke jemputan →
            </button>

            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setStatus("form");
                setError("");
              }}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-[#d7dbea] bg-white/60 px-5 py-3 text-sm font-medium text-[#64728e] transition-colors hover:bg-white"
            >
              Kemaskini RSVP
            </button>

            <button
              type="button"
              onClick={handleSwitchGuest}
              className="mt-3 w-full text-center font-mono text-[7px] uppercase tracking-[0.14em] text-slate-400 underline underline-offset-4"
            >
              Bukan anda? Isi untuk tetamu lain
            </button>
          </div>
        ) : (
          <div className="mt-4">
            <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#a29a8a]">
              {editing ? "Kemaskini · RSVP" : "Check-in · RSVP"}
            </p>
            <h2 id="checkin-title" className="mt-1 font-display text-2xl text-slate-700">
              {editing ? "Kemaskini RSVP" : "Sahkan kehadiran"}
            </h2>
            <p className="mt-1 font-serif text-sm italic text-slate-500">
              {editing
                ? "Ubah kehadiran atau bilangan tetamu anda."
                : "Kami dah sediakan tempat untuk anda."}
            </p>

            {!initialEntry && !editing && (
              <RestoreRsvpPanel onLookup={onLookupRsvp} onRestore={onRestore} />
            )}

            <div className="mt-3 rounded-[14px] border border-[#e4dccb] bg-white/70 px-3 py-2">
              <div className="flex items-start justify-between gap-3 py-1">
                <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-[#a29a8a]">
                  Tarikh
                </span>
                <span className="text-right text-[11px] font-medium text-slate-600">
                  Khamis, 24 Dis 2026
                </span>
              </div>
              <div className="flex items-start justify-between gap-3 py-1">
                <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-[#a29a8a]">
                  Masa
                </span>
                <span className="text-right text-[11px] font-medium text-slate-600">
                  12.00 tengah hari
                </span>
              </div>
              <div className="flex items-start justify-between gap-3 py-1">
                <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-[#a29a8a]">
                  Tempat
                </span>
                <span className="text-right text-[11px] font-medium text-slate-600">
                  Moara Hall, Kota Bharu
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-3 space-y-3">
              <label className="block">
                <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
                  Nama
                </span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={120}
                  className="w-full rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none placeholder:text-[#b0a792] focus:border-[#72809c]"
                  placeholder="Nama anda / keluarga"
                />
              </label>

              <div>
                <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
                  Kehadiran
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {attendanceOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleAttendanceChange(option.value)}
                      className={`rounded-[10px] border px-1.5 py-2 text-[11px] font-medium transition-colors ${
                        attendance === option.value
                          ? "border-[#72809c] bg-[#72809c] text-white"
                          : "border-[#e4dccb] bg-white/70 text-slate-500 hover:bg-white"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
                    Bilangan tetamu
                  </span>
                  <span className="font-mono text-[6px] uppercase tracking-[0.1em] text-slate-400">
                    Max 20
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPax((current) => Math.max(1, current - 1))}
                    disabled={isNotAttending || pax <= 1}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#e4dccb] bg-white/70 text-lg leading-none text-[#72809c] transition-colors hover:bg-white disabled:opacity-40"
                    aria-label="Kurangkan tetamu"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={isNotAttending ? 0 : 1}
                    max={isNotAttending ? 0 : 20}
                    value={pax}
                    disabled={isNotAttending}
                    onChange={(event) =>
                      setPax(Math.max(0, Math.min(20, Number(event.target.value) || 0)))
                    }
                    className={`h-10 w-full rounded-[10px] border border-[#e4dccb] px-3 text-center text-sm outline-none ${
                      isNotAttending
                        ? "cursor-not-allowed bg-[#f1ece1] text-slate-400"
                        : "bg-white text-slate-700 focus:border-[#72809c]"
                    }`}
                    placeholder="Bilangan tetamu"
                    required={!isNotAttending}
                  />
                  <button
                    type="button"
                    onClick={() => setPax((current) => Math.min(20, current + 1))}
                    disabled={isNotAttending || pax >= 20}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#e4dccb] bg-white/70 text-lg leading-none text-[#72809c] transition-colors hover:bg-white disabled:opacity-40"
                    aria-label="Tambah tetamu"
                  >
                    +
                  </button>
                </div>
              </div>

              <label className="block">
                <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
                  Ucapan &amp; doa{" "}
                  <span className="normal-case tracking-normal text-[#b0895f]">(wajib)</span>
                </span>
                <textarea
                  value={wishes}
                  onChange={(event) => setWishes(event.target.value)}
                  rows={5}
                  required
                  minLength={3}
                  maxLength={500}
                  className="min-h-[120px] w-full resize-y rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none placeholder:text-[#b0a792] focus:border-[#72809c]"
                  placeholder="Tinggalkan ucapan untuk pengantin..."
                />
                <p className="mt-1 text-[9px] leading-relaxed text-slate-400">
                  Ucapan ini akan dipaparkan di ruangan Dari Tetamu Kami.
                </p>
              </label>

              {error && (
                <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={status === "saving"}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-60"
              >
                {status === "saving"
                  ? "Menyimpan..."
                  : editing
                    ? "Simpan perubahan"
                    : "Hantar RSVP"}
              </button>

              <p className="text-center font-serif text-[11px] italic leading-relaxed text-slate-400">
                {editing
                  ? "Perubahan dikemas kini pada rekod anda."
                  : "Tiada butang tutup · wajib dihantar"}
              </p>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

const InfoPopup = ({
  activeCard,
  activeInfo,
  submitted,
  submittedEntry,
  rsvpClosed,
  onClose,
  onSubmitted,
  onNavigate,
  onEditRsvp,
  onSwitchGuest,
}: {
  activeCard?: (typeof quickCards)[number];
  activeInfo: InfoKey | null;
  submitted: boolean;
  submittedEntry?: RsvpEntry | null;
  rsvpClosed?: boolean;
  onClose: () => void;
  onSubmitted: (entry: RsvpEntry) => Promise<void>;
  onNavigate: (info: InfoKey) => void;
  onEditRsvp?: () => void;
  onSwitchGuest?: () => void;
}) => {
  useEffect(() => {
    if (!activeInfo) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeInfo, onClose]);

  return (
  <AnimatePresence>
    {activeInfo && activeCard && (
      <motion.div
        className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/30 px-3 pb-3 pt-8 backdrop-blur-sm sm:items-center sm:px-5 sm:py-8"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          transition={{ duration: 0.25 }}
          onClick={(event) => event.stopPropagation()}
          className="relative flex max-h-[86svh] w-full max-w-[380px] flex-col overflow-hidden rounded-[28px] border border-[#aeb8cf] bg-[#c7d0e4] text-slate-700 shadow-2xl sm:max-h-[82vh] sm:max-w-[360px]"
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-slate-500 backdrop-blur-sm transition-colors hover:bg-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
          <div
            key={activeInfo}
            className="overflow-y-auto overscroll-contain px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5 [&::-webkit-scrollbar-track]:bg-transparent"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-slate-500">
              {activeInfo === "photos" ? "Kamera tetamu" : "Maklumat jemputan"}
            </p>
            <h2 className="mt-2 font-display text-2xl">{activeCard.title}</h2>
            <div className="mt-5">
              {renderPopup(
                activeInfo,
                submitted,
                submittedEntry,
                onSubmitted,
                onNavigate,
                onEditRsvp,
                onSwitchGuest,
                rsvpClosed,
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  );
};

const attendanceOptions = [
  { value: "Attending", label: "Hadir" },
  { value: "Maybe", label: "Mungkin" },
  { value: "Unable to attend", label: "Tidak hadir" },
] as const;

const RsvpForm = ({
  submitted,
  submittedEntry,
  closed,
  onSubmitted,
  onEditRsvp,
  onSwitchGuest,
}: {
  submitted: boolean;
  submittedEntry?: RsvpEntry | null;
  closed?: boolean;
  onSubmitted: (entry: RsvpEntry) => Promise<void>;
  onEditRsvp?: () => void;
  onSwitchGuest?: () => void;
}) => {
  const [name, setName] = useState("");
  const [attendance, setAttendance] = useState("Attending");
  const [pax, setPax] = useState(1);
  const [wishes, setWishes] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const isNotAttending = attendance === "Unable to attend";
  const attendanceLabel =
    attendance === "Attending" ? "Hadir" : attendance === "Maybe" ? "Mungkin" : "Tidak hadir";

  const summaryName = submittedEntry?.name ?? name;
  const summaryAttendance = submittedEntry?.attendance ?? attendance;
  const summaryPax = submittedEntry?.pax ?? (isNotAttending ? 0 : pax);
  const summaryIsNotAttending = summaryAttendance === "Unable to attend";
  const summaryAttendanceLabel = attendanceLabelFor(summaryAttendance);

  const handleAttendanceChange = (value: string) => {
    setAttendance(value);
    if (value === "Unable to attend") {
      setPax(0);
    } else if (pax === 0) {
      setPax(1);
    }
  };

  if (closed && !submittedEntry) {
    return (
      <div className="-mx-1 rounded-[24px] bg-[#f9f7f1] p-6 text-center">
        <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#a29a8a]">
          RSVP ditutup
        </p>
        <h3 className="mt-1 font-display text-2xl text-slate-700">Tempoh RSVP telah tamat</h3>
        <p className="mt-2 font-serif text-sm italic leading-relaxed text-slate-500">
          Tempoh pengesahan kehadiran berakhir pada 17 Disember 2026. Anda masih boleh melihat
          jemputan. Untuk sebarang perubahan, sila hubungi keluarga pengantin.
        </p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="-mx-1 rounded-[24px] bg-[#f9f7f1] p-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600">
          <Check className="h-6 w-6" />
        </div>
        <p className="mt-3 font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
          RSVP diterima
        </p>
        <h3 className="mt-1 font-display text-2xl text-slate-700">Terima kasih!</h3>
        <p className="mt-2 font-serif text-sm italic leading-relaxed text-slate-500">
          Kehadiran anda telah direkodkan. Ucapan anda dipaparkan di{" "}
          <b>Dari Tetamu Kami</b>.
        </p>

        {summaryName.trim() && (
          <div className="mt-4 space-y-2 rounded-[14px] border border-dashed border-[#e4dccb] bg-white/60 p-3 text-left">
            <div className="flex items-start justify-between gap-3">
              <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-400">
                Nama
              </span>
              <span className="text-right text-xs font-medium text-slate-600">{summaryName}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-400">
                Kehadiran
              </span>
              <span className="text-xs font-medium text-slate-600">
                {summaryAttendanceLabel}
              </span>
            </div>
            {!summaryIsNotAttending && (
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-400">
                  Bilangan tetamu
                </span>
                <span className="text-xs font-medium text-slate-600">{summaryPax}</span>
              </div>
            )}
          </div>
        )}

        {onEditRsvp && (
          <button
            type="button"
            onClick={onEditRsvp}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[#d7dbea] bg-white/70 px-4 py-2.5 text-xs font-medium text-[#64728e] transition-colors hover:bg-white"
          >
            Kemaskini RSVP
          </button>
        )}

        {onSwitchGuest && (
          <button
            type="button"
            onClick={onSwitchGuest}
            className="mt-3 w-full text-center font-mono text-[6px] uppercase tracking-[0.12em] text-slate-400 underline underline-offset-4"
          >
            Bukan anda? Isi untuk tetamu lain
          </button>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#e4dccb] pt-2 font-mono text-[6px] uppercase tracking-[0.14em] text-slate-400">
          <span>Aidit &amp; Athirah</span>
          <span>24.12.26</span>
        </div>
      </div>
    );
  }

  return (
    <div className="-mx-1 rounded-[24px] bg-[#f9f7f1] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#a29a8a]">
            Wedding pass · RSVP
          </p>
          <h3 className="mt-1 font-display text-xl text-slate-700">Sahkan kehadiran</h3>
          <p className="mt-1 font-serif text-sm italic text-slate-500">Kami dah sediakan tempat untuk anda.</p>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e4dccb] bg-white/70 text-[#72809c]">
          <Plane className="h-4 w-4 rotate-45" />
        </div>
      </div>

      <div className="my-3 border-t border-dashed border-[#e4dccb]" />

      <form
        className="space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();

          if (wishes.trim().length < 3) {
            setFormError(
              "Sila tinggalkan ucapan untuk pengantin (sekurang-kurangnya 3 aksara).",
            );
            return;
          }

          const cooldown = getCooldownRemaining("rsvp-create");
          if (cooldown > 0) {
            setFormError(cooldownMessage(cooldown));
            return;
          }

          setFormError("");
          setSaving(true);

          try {
            await onSubmitted({
              name: name.trim() || "Guest",
              attendance,
              pax: isNotAttending ? 0 : Math.max(1, pax),
              wishes: wishes.trim(),
            });
            markCooldown("rsvp-create", 20000);
          } catch (error) {
            console.error("Failed to save RSVP:", error);
            setFormError("RSVP gagal dihantar. Sila cuba lagi.");
          } finally {
            setSaving(false);
          }
        }}
      >
        <label className="block">
          <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
            Nama
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none placeholder:text-[#b0a792] focus:border-[#72809c]"
            placeholder="Nama anda / keluarga"
            maxLength={120}
            required
          />
        </label>

        <div>
          <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
            Kehadiran
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {attendanceOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => handleAttendanceChange(option.value)}
                className={`rounded-[10px] border px-1.5 py-2 text-[11px] font-medium transition-colors ${
                  attendance === option.value
                    ? "border-[#72809c] bg-[#72809c] text-white"
                    : "border-[#e4dccb] bg-white/70 text-slate-500 hover:bg-white"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
              Bilangan tetamu
            </span>
            <span className="font-mono text-[6px] uppercase tracking-[0.1em] text-slate-400">
              Max 20
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPax((current) => Math.max(1, current - 1))}
              disabled={isNotAttending || pax <= 1}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#e4dccb] bg-white/70 text-lg leading-none text-[#72809c] transition-colors hover:bg-white disabled:opacity-40"
              aria-label="Kurangkan tetamu"
            >
              −
            </button>
            <input
              type="number"
              min={isNotAttending ? 0 : 1}
              max={isNotAttending ? 0 : 20}
              value={pax}
              disabled={isNotAttending}
              onChange={(event) =>
                setPax(Math.max(0, Math.min(20, Number(event.target.value) || 0)))
              }
              className={`h-10 w-full rounded-[10px] border border-[#e4dccb] px-3 text-center text-sm outline-none ${
                isNotAttending
                  ? "cursor-not-allowed bg-[#f1ece1] text-slate-400"
                  : "bg-white text-slate-700 focus:border-[#72809c]"
              }`}
              placeholder="Bilangan tetamu"
              required={!isNotAttending}
            />
            <button
              type="button"
              onClick={() => setPax((current) => Math.min(20, current + 1))}
              disabled={isNotAttending || pax >= 20}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#e4dccb] bg-white/70 text-lg leading-none text-[#72809c] transition-colors hover:bg-white disabled:opacity-40"
              aria-label="Tambah tetamu"
            >
              +
            </button>
          </div>
        </div>

        <label className="block">
          <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.12em] text-[#9a9182]">
            Ucapan &amp; doa{" "}
            <span className="normal-case tracking-normal text-[#b0895f]">(wajib)</span>
          </span>
          <textarea
            value={wishes}
            onChange={(event) => setWishes(event.target.value)}
            rows={5}
            required
            minLength={3}
            maxLength={500}
            className="min-h-[120px] w-full resize-y rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none placeholder:text-[#b0a792] focus:border-[#72809c]"
            placeholder="Tinggalkan ucapan untuk pengantin..."
          />
          <p className="mt-1 text-[9px] leading-relaxed text-slate-400">
            Ucapan ini akan dipaparkan di ruangan Dari Tetamu Kami.
          </p>
        </label>

        {formError && (
          <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
            {formError}
          </p>
        )}

        <button
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {saving ? "Menyimpan..." : "Hantar RSVP"}
        </button>

        <div className="flex items-center justify-between border-t border-dashed border-[#e4dccb] pt-2 font-mono text-[6px] uppercase tracking-[0.14em] text-slate-400">
          <span>Aidit &amp; Athirah</span>
          <span>24.12.26</span>
        </div>
      </form>
    </div>
  );
};

function renderPopup(
  activeInfo: InfoKey,
  submitted: boolean,
  submittedEntry: RsvpEntry | null | undefined,
  onSubmitted: (entry: RsvpEntry) => Promise<void>,
  onNavigate: (info: InfoKey) => void,
  onEditRsvp?: () => void,
  onSwitchGuest?: () => void,
  rsvpClosed?: boolean,
) {
  switch (activeInfo) {
    case "calendar":
      return (
        <div className="space-y-4 text-center">
          <div className="flex justify-center py-1">
            <img
              src={calendarDecember}
              alt="Kalendar Disember 2026, 24 Disember ditanda"
              className="w-[88%] max-w-[310px] drop-shadow-[0_14px_22px_rgba(67,80,106,0.18)]"
            />
          </div>
          <div className="space-y-1">
            <p className="font-mono text-xs uppercase tracking-[0.18em]">Khamis, 24 Disember 2026</p>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-slate-600">14 Rejab 1448H</p>
          </div>
          <p className="text-sm text-slate-600">12:00 tengah hari – 4:30 petang</p>
          <div className="grid grid-cols-2 gap-3">
            <a
              href={calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-white/70 px-4 py-3 text-sm font-medium"
            >
              Tambah Acara
            </a>
            <a
              href={calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-white/70 px-4 py-3 text-sm font-medium"
            >
              Google Calendar
            </a>
          </div>
        </div>
      );
    case "location":
      return (
        <div className="space-y-4 text-center">
          <img
            src={venueImg}
            alt="Wedding venue"
            className="aspect-[736/650] w-full rounded-[18px] object-cover"
          />
          <h3 className="font-display text-xl">Moara Hall</h3>
          <p className="text-sm leading-relaxed text-slate-600">
            Lot 418, Hujung Tanjung, Pulau Belanga,<br />
            16100 Kota Bharu, Kelantan.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white/70 px-4 py-3 text-sm font-medium"
            >
              <Navigation className="h-4 w-4" />
              Google Maps
            </a>
            <a
              href={wazeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white/70 px-4 py-3 text-sm font-medium"
            >
              <Navigation className="h-4 w-4" />
              Waze
            </a>
          </div>
        </div>
      );
    case "rsvp":
      return (
        <RsvpForm
          submitted={submitted}
          submittedEntry={submittedEntry}
          closed={rsvpClosed}
          onSubmitted={onSubmitted}
          onEditRsvp={onEditRsvp}
          onSwitchGuest={onSwitchGuest}
        />
      );
    case "gallery":
      return <MomentsGallery />;
    case "dresscode":
      return <DressCodePanel />;
    case "gift":
      return (
        <GiftRegistry
          paymentUrl={paymentUrl}
          onOpenSalamKaut={() => onNavigate("salamkaut")}
        />
      );
    case "salamkaut":
      return <SalamKaut />;
    case "contact":
      return (
        <div className="space-y-3">
          {contacts.map((contact) => (
            <a
              key={contact.phone}
              href={`https://wa.me/${contact.phone.replace(/\+/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-[18px] bg-white/65 p-4"
            >
              <span>
                <span className="block text-xs uppercase tracking-[0.18em] text-slate-500">
                  {contact.side}
                </span>
                <span className="mt-1 block font-display text-xl">{contact.name}</span>
                <span className="mt-0.5 block font-mono text-[10px] tracking-[0.06em] text-slate-400">
                  {contact.displayPhone}
                </span>
              </span>
              <Phone className="h-5 w-5 text-slate-600" />
            </a>
          ))}
        </div>
      );
    case "photos":
      return <GuestPhotoQR />;
    default:
      return null;
  }
}

export default Index;
