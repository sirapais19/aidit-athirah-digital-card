import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  Gift,
  Heart,
  LogOut,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { downloadCsv } from "@/lib/csv";
import WeddingLogo from "@/components/wedding/WeddingLogo";

type RsvpRow = {
  id: string;
  name: string;
  attendance: string;
  pax: number;
  wishes: string | null;
  created_at: string;
};

type WishRow = {
  id: string;
  name: string | null;
  message: string;
  is_visible: boolean;
  created_at: string;
};

type GiftRow = {
  id: string;
  gift_title: string | null;
  guest_name: string;
  amount: number | string;
  message: string | null;
  payment_method: string;
  gift_method: string;
  status: string;
  created_at: string;
};

type CommentRow = {
  id: string;
  journey_key: string;
  name: string;
  message: string;
  is_visible: boolean;
  created_at: string;
};

type DonationRow = {
  id: string;
  name: string;
  amount: number | string;
  message: string | null;
  created_at: string;
};

type DonationSummary = {
  total_count: number;
  total_amount: number | string;
};

type SummaryRow = {
  total_rsvp: number;
  attending: number;
  maybe: number;
  not_attending: number;
  total_guests: number;
};

type StatsRow = {
  total_opens: number;
  unique_visitors: number;
  named_guests: number;
  opens_today: number;
  visitors_today: number;
  opens_last_7_days: number;
  first_open: string | null;
  last_open: string | null;
};

type PhotoAdminRow = {
  id: string;
  guest_name: string | null;
  message: string | null;
  created_at: string;
  is_visible: boolean;
  image_url: string;
};

type TabKey = "summary" | "rsvp" | "wishes" | "gifts" | "donations" | "comments" | "photos";

const photoApiUrl = (import.meta.env.VITE_PHOTO_API_URL as string | undefined)?.replace(/\/$/, "");

const currency = new Intl.NumberFormat("ms-MY", {
  style: "currency",
  currency: "MYR",
  maximumFractionDigits: 0,
});

const formatDate = (value: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ms-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const attendanceLabel = (value: string) =>
  value === "Attending" ? "Hadir" : value === "Maybe" ? "Mungkin" : "Tidak hadir";

const giftStatusLabel = (value: string) =>
  value === "confirmed" ? "Disahkan" : value === "cancelled" ? "Dibatalkan" : "Menunggu";

const giftMethodLabel = (value: string) =>
  value === "self" ? "Beli sendiri" : "Sumbangan";

const StatCard = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) => (
  <div className="rounded-[18px] border border-white/80 bg-white/80 p-4 shadow-sm">
    <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-slate-400">{label}</p>
    <p className="mt-1 font-display text-3xl leading-none text-slate-700">{value}</p>
    {hint && <p className="mt-1.5 text-[10px] text-slate-400">{hint}</p>}
  </div>
);

const DataTable = ({
  columns,
  rows,
  empty,
}: {
  columns: Array<{ key: string; label: string; render?: (row: Record<string, unknown>) => ReactNode }>;
  rows: Array<Record<string, unknown>>;
  empty: string;
}) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-[640px] border-collapse text-left text-sm">
      <thead>
        <tr className="border-b border-[#e4dccb]">
          {columns.map((column) => (
            <th
              key={column.key}
              className="whitespace-nowrap px-3 py-2 font-mono text-[7px] uppercase tracking-[0.14em] text-slate-400"
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={columns.length} className="px-3 py-8 text-center font-serif text-sm italic text-slate-400">
              {empty}
            </td>
          </tr>
        ) : (
          rows.map((row, index) => (
            <tr key={String(row.id ?? index)} className="border-b border-[#efe7d8] last:border-0">
              {columns.map((column) => (
                <td key={column.key} className="px-3 py-2.5 align-top text-slate-600">
                  {column.render ? column.render(row) : String(row[column.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

const Admin = () => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [tab, setTab] = useState<TabKey>("summary");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [rsvpRows, setRsvpRows] = useState<RsvpRow[]>([]);
  const [wishes, setWishes] = useState<WishRow[]>([]);
  const [gifts, setGifts] = useState<GiftRow[]>([]);
  const [donations, setDonations] = useState<DonationRow[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [summary, setSummary] = useState<SummaryRow | null>(null);
  const [stats, setStats] = useState<StatsRow | null>(null);
  const [donationSummary, setDonationSummary] = useState<DonationSummary | null>(null);
  const [photoToken, setPhotoToken] = useState(() => {
    try {
      return window.sessionStorage.getItem("photo-admin-token") || "";
    } catch {
      return "";
    }
  });
  const [photoRows, setPhotoRows] = useState<PhotoAdminRow[]>([]);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoActionId, setPhotoActionId] = useState<string | null>(null);
  const photoTokenRef = useRef(photoToken);

  useEffect(() => {
    document.title = "Wedding Admin | Aidit & Athirah";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) setSession(data.session);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const timer = window.setInterval(() => setRefreshKey((key) => key + 1), 60000);
    return () => window.clearInterval(timer);
  }, [session]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");

      const [
        rsvpResult,
        summaryResult,
        wishResult,
        giftResult,
        donationResult,
        donationSummaryResult,
        commentResult,
        statsResult,
      ] = await Promise.all([
        supabase.from("rsvp_report").select("*").order("created_at", { ascending: false }),
        supabase.from("rsvp_summary").select("*").maybeSingle(),
        supabase.from("wish_report").select("*").order("created_at", { ascending: false }),
        supabase.from("gift_report").select("*").order("created_at", { ascending: false }),
        supabase.from("donation_report").select("*").order("created_at", { ascending: false }),
        supabase.from("donation_summary").select("*").maybeSingle(),
        supabase
          .from("journey_comment_report")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("invitation_stats").select("*").maybeSingle(),
      ]);

      if (cancelled) return;

      const firstError = [
        rsvpResult.error,
        summaryResult.error,
        wishResult.error,
        giftResult.error,
        donationResult.error,
        donationSummaryResult.error,
        commentResult.error,
        statsResult.error,
      ].find(Boolean);

      if (firstError) {
        setError(
          `Sebahagian laporan belum tersedia: ${firstError.message}. Jalankan supabase/reports.sql dan supabase/admin_access.sql.`,
        );
      }

      setRsvpRows((rsvpResult.data ?? []) as RsvpRow[]);
      setWishes((wishResult.data ?? []) as WishRow[]);
      setGifts((giftResult.data ?? []) as GiftRow[]);
      setDonations((donationResult.data ?? []) as DonationRow[]);
      setComments((commentResult.data ?? []) as CommentRow[]);
      setSummary((summaryResult.data as SummaryRow | null) ?? null);
      setStats((statsResult.data as StatsRow | null) ?? null);
      setDonationSummary((donationSummaryResult.data as DonationSummary | null) ?? null);
      setLastUpdated(new Date());
      setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [session, refreshKey]);

  useEffect(() => {
    photoTokenRef.current = photoToken;
  }, [photoToken]);

  useEffect(() => {
    if (tab !== "photos" || !session) return;

    const token = photoTokenRef.current.trim();
    if (!token || !photoApiUrl) {
      setPhotoRows([]);
      return;
    }

    let active = true;
    setPhotoLoading(true);
    setPhotoError("");

    void fetch(`${photoApiUrl}/api/photos/admin`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Photo API returned ${response.status}`);
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("Admin photo API is not deployed");
        }
        return (await response.json()) as { photos?: PhotoAdminRow[] };
      })
      .then(({ photos }) => {
        if (!active) return;
        setPhotoRows(photos ?? []);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        console.error("Failed to load admin photos:", loadError);
        setPhotoError(
          "Foto tidak dapat dimuatkan. Pastikan /api/photos/admin sudah di-deploy ke Cloudflare Pages dan token admin betul.",
        );
      })
      .finally(() => {
        if (active) setPhotoLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tab, session, refreshKey]);

  const savePhotoToken = (value: string) => {
    setPhotoToken(value);
    try {
      window.sessionStorage.setItem("photo-admin-token", value);
    } catch {
      // Storage blocked; the token still works for this session.
    }
  };

  const mutatePhoto = async (
    id: string,
    action: "hide" | "show" | "delete",
  ) => {
    if (!photoApiUrl) return;
    const token = photoToken.trim();
    if (!token) {
      setPhotoError("Masukkan admin token dahulu.");
      return;
    }
    if (action === "delete" && !window.confirm("Padam foto ini dari D1 dan R2?")) {
      return;
    }

    setPhotoActionId(id);
    setPhotoError("");

    try {
      const response = await fetch(`${photoApiUrl}/api/photos/admin`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id, action }),
      });

      if (!response.ok) throw new Error(`Photo API returned ${response.status}`);

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error("Admin photo API is not deployed");
      }

      setPhotoRows((current) => {
        if (action === "delete") return current.filter((photo) => photo.id !== id);
        return current.map((photo) =>
          photo.id === id ? { ...photo, is_visible: action === "show" } : photo,
        );
      });
    } catch (actionError) {
      console.error("Failed to moderate photo:", actionError);
      setPhotoError("Foto gagal dikemas kini. Cuba lagi.");
    } finally {
      setPhotoActionId(null);
    }
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSigningIn(true);
    setLoginError("");

    const { error: loginErrorValue } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (loginErrorValue) {
      setLoginError("Emel atau kata laluan tidak sah.");
    }

    setSigningIn(false);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setTab("summary");
  };

  const pendingGifts = useMemo(
    () => gifts.filter((gift) => gift.status === "pending").length,
    [gifts],
  );

  const exportCurrent = () => {
    if (tab === "rsvp") {
      downloadCsv("rsvp.csv", rsvpRows as unknown as Record<string, unknown>[]);
      return;
    }
    if (tab === "wishes") {
      downloadCsv("ucapan.csv", wishes as unknown as Record<string, unknown>[]);
      return;
    }
    if (tab === "gifts") {
      downloadCsv("hadiah.csv", gifts as unknown as Record<string, unknown>[]);
      return;
    }
    if (tab === "donations") {
      downloadCsv("token-kasih.csv", donations as unknown as Record<string, unknown>[]);
      return;
    }
    if (tab === "comments") {
      downloadCsv("komen-journey.csv", comments as unknown as Record<string, unknown>[]);
      return;
    }
    if (tab === "photos") {
      downloadCsv("foto.csv", photoRows as unknown as Record<string, unknown>[]);
      return;
    }
    if (summary) {
      downloadCsv("ringkasan-rsvp.csv", [summary as unknown as Record<string, unknown>]);
    }
  };

  if (session === undefined) {
    return (
      <main className="grid min-h-[100svh] place-items-center bg-[#eef0f4]">
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-slate-400">
          Memuatkan…
        </p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="grid min-h-[100svh] place-items-center bg-[#eef0f4] px-4 py-8 text-slate-800">
        <div className="w-full max-w-[380px]">
          <div className="rounded-[30px] border border-white/80 bg-[#f9f7f1] p-6 shadow-[0_24px_80px_rgba(80,88,110,0.16)]">
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#72809c] text-white">
                <WeddingLogo className="h-8 w-10 text-[#f9f7f1]" />
              </span>
              <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.26em] text-slate-400">
                Akses pengantin
              </p>
              <h1 className="mt-1 font-display text-2xl text-slate-700">Wedding Admin</h1>
              <p className="mt-1.5 font-serif text-sm italic text-slate-500">
                Log masuk untuk lihat RSVP, ucapan, hadiah dan komen.
              </p>
            </div>

            <form onSubmit={handleLogin} className="mt-5 space-y-3">
              <label className="block">
                <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.14em] text-[#9a9182]">
                  Emel
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                  className="w-full rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#72809c]"
                  placeholder="nama@emel.com"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-mono text-[7px] uppercase tracking-[0.14em] text-[#9a9182]">
                  Kata laluan
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  className="w-full rounded-[10px] border border-[#e4dccb] bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#72809c]"
                  placeholder="••••••••"
                />
              </label>

              {loginError && (
                <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#72809c] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#64728e] disabled:opacity-60"
              >
                {signingIn ? "Log masuk…" : "Log masuk"}
              </button>
            </form>

            <p className="mt-4 text-center font-serif text-[11px] italic leading-relaxed text-slate-400">
              Akaun admin dicipta di Supabase → Authentication → Users.
            </p>
          </div>

          <div className="mt-4 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400 underline underline-offset-4"
            >
              <ArrowLeft className="h-3 w-3" />
              Kembali ke jemputan
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const tabs: Array<{ key: TabKey; label: string; count?: number }> = [
    { key: "summary", label: "Ringkasan" },
    { key: "rsvp", label: "RSVP", count: rsvpRows.length },
    { key: "wishes", label: "Ucapan", count: wishes.length },
    { key: "gifts", label: "Hadiah", count: gifts.length },
    { key: "donations", label: "Token Kasih", count: donations.length },
    { key: "comments", label: "Komen Journey", count: comments.length },
    { key: "photos", label: "Foto", count: photoRows.length },
  ];

  return (
    <main className="min-h-[100svh] bg-[#eef0f4] px-3 py-5 text-slate-800 sm:px-5">
      <div className="mx-auto w-full max-w-[1100px]">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-white/80 bg-white/80 px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#72809c] text-white">
              <WeddingLogo className="h-6 w-7 text-[#f9f7f1]" />
            </span>
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.22em] text-slate-400">
                Akses pengantin
              </p>
              <h1 className="font-display text-xl leading-none text-slate-700">Wedding Admin</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden max-w-[220px] truncate font-mono text-[8px] text-slate-400 sm:block">
              {session.user.email}
            </span>
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              title="Auto setiap 60 saat"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e4dccb] bg-white px-3 py-2 text-[10px] font-medium text-slate-600 transition-colors hover:bg-[#f9f7f1]"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
              Muat semula
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#72809c] px-3 py-2 text-[10px] font-medium text-white transition-colors hover:bg-[#64728e]"
            >
              <LogOut className="h-3 w-3" />
              Keluar
            </button>
          </div>
        </header>

        {error && (
          <p className="mt-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
            {error}
          </p>
        )}

        <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <StatCard
            label="Buka kad"
            value={stats?.total_opens ?? 0}
            hint={`${stats?.unique_visitors ?? 0} orang unik`}
          />
          <StatCard
            label="Buka hari ini"
            value={stats?.opens_today ?? 0}
            hint={`${stats?.visitors_today ?? 0} orang hari ini`}
          />
          <StatCard
            label="RSVP"
            value={summary?.total_rsvp ?? rsvpRows.length}
            hint="jumlah rekod"
          />
          <StatCard
            label="Hadir"
            value={summary?.attending ?? 0}
            hint={`${summary?.maybe ?? 0} mungkin · ${summary?.not_attending ?? 0} tidak`}
          />
          <StatCard
            label="Jumlah tetamu"
            value={summary?.total_guests ?? 0}
            hint="anggaran tempat duduk"
          />
          <StatCard
            label="Hadiah pending"
            value={pendingGifts}
            hint={`${wishes.length} ucapan · ${comments.length} komen`}
          />
          <StatCard
            label="Token Kasih"
            value={currency.format(Number(donationSummary?.total_amount ?? 0))}
            hint={`${donationSummary?.total_count ?? donations.length} sumbangan`}
          />
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <nav className="flex flex-wrap gap-1.5">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`rounded-full border px-3 py-2 text-[10px] font-medium transition-colors ${
                  tab === item.key
                    ? "border-[#72809c] bg-[#72809c] text-white"
                    : "border-[#e4dccb] bg-white/70 text-slate-600 hover:bg-white"
                }`}
              >
                {item.label}
                {typeof item.count === "number" ? ` (${item.count})` : ""}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {lastUpdated && (
              <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-slate-400">
                Dikemas kini {formatDate(lastUpdated.toISOString())}
              </span>
            )}
            <button
              type="button"
              onClick={exportCurrent}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d7dbea] bg-white px-3 py-2 text-[10px] font-medium text-[#64728e] transition-colors hover:bg-[#f4f6fb]"
            >
              <Download className="h-3 w-3" />
              Export CSV
            </button>
          </div>
        </div>

        <section className="mt-3 rounded-[22px] border border-white/80 bg-[#f9f7f1] p-3 shadow-sm sm:p-4">
          {tab === "summary" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[18px] border border-[#e4dccb] bg-white/70 p-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#72809c]" />
                  <h2 className="font-display text-lg text-slate-700">Kehadiran</h2>
                </div>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Hadir</span>
                    <b className="text-slate-700">{summary?.attending ?? 0}</b>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Mungkin</span>
                    <b className="text-slate-700">{summary?.maybe ?? 0}</b>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Tidak hadir</span>
                    <b className="text-slate-700">{summary?.not_attending ?? 0}</b>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-dashed border-[#e4dccb] pt-2">
                    <span className="text-slate-500">Jumlah tetamu (Hadir)</span>
                    <b className="text-slate-700">{summary?.total_guests ?? 0}</b>
                  </div>
                </div>
              </div>

              <div className="rounded-[18px] border border-[#e4dccb] bg-white/70 p-4">
                <div className="flex items-center gap-2">
                  <Heart className="h-4 w-4 text-[#c9a86a]" />
                  <h2 className="font-display text-lg text-slate-700">Kad jemputan</h2>
                </div>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Jumlah buka</span>
                    <b className="text-slate-700">{stats?.total_opens ?? 0}</b>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">Orang unik</span>
                    <b className="text-slate-700">{stats?.unique_visitors ?? 0}</b>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">7 hari lepas</span>
                    <b className="text-slate-700">{stats?.opens_last_7_days ?? 0}</b>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-dashed border-[#e4dccb] pt-2">
                    <span className="text-slate-500">Buka terakhir</span>
                    <b className="text-slate-700">{formatDate(stats?.last_open ?? null)}</b>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "rsvp" && (
            <DataTable
              empty="Belum ada RSVP."
              rows={rsvpRows as unknown as Record<string, unknown>[]}
              columns={[
                { key: "name", label: "Nama" },
                {
                  key: "attendance",
                  label: "Kehadiran",
                  render: (row) => attendanceLabel(String(row.attendance)),
                },
                { key: "pax", label: "Tetamu" },
                {
                  key: "wishes",
                  label: "Ucapan",
                  render: (row) => (
                    <span className="block max-w-[320px] whitespace-pre-wrap font-serif italic">
                      {String(row.wishes ?? "—")}
                    </span>
                  ),
                },
                {
                  key: "created_at",
                  label: "Tarikh",
                  render: (row) => formatDate(String(row.created_at)),
                },
              ]}
            />
          )}

          {tab === "wishes" && (
            <DataTable
              empty="Belum ada ucapan."
              rows={wishes as unknown as Record<string, unknown>[]}
              columns={[
                { key: "name", label: "Nama" },
                {
                  key: "message",
                  label: "Ucapan",
                  render: (row) => (
                    <span className="block max-w-[460px] whitespace-pre-wrap font-serif italic">
                      {String(row.message ?? "")}
                    </span>
                  ),
                },
                {
                  key: "is_visible",
                  label: "Papar",
                  render: (row) => (row.is_visible ? "Ya" : "Tidak"),
                },
                {
                  key: "created_at",
                  label: "Tarikh",
                  render: (row) => formatDate(String(row.created_at)),
                },
              ]}
            />
          )}

          {tab === "gifts" && (
            <DataTable
              empty="Belum ada tempahan hadiah."
              rows={gifts as unknown as Record<string, unknown>[]}
              columns={[
                { key: "guest_name", label: "Tetamu" },
                { key: "gift_title", label: "Hadiah" },
                {
                  key: "amount",
                  label: "Jumlah",
                  render: (row) => currency.format(Number(row.amount) || 0),
                },
                {
                  key: "gift_method",
                  label: "Cara",
                  render: (row) => giftMethodLabel(String(row.gift_method)),
                },
                {
                  key: "status",
                  label: "Status",
                  render: (row) => giftStatusLabel(String(row.status)),
                },
                {
                  key: "created_at",
                  label: "Tarikh",
                  render: (row) => formatDate(String(row.created_at)),
                },
              ]}
            />
          )}

          {tab === "donations" && (
            <DataTable
              empty="Belum ada sumbangan Token Kasih."
              rows={donations as unknown as Record<string, unknown>[]}
              columns={[
                { key: "name", label: "Nama" },
                {
                  key: "amount",
                  label: "Jumlah",
                  render: (row) => currency.format(Number(row.amount) || 0),
                },
                {
                  key: "message",
                  label: "Mesej",
                  render: (row) => (
                    <span className="block max-w-[360px] whitespace-pre-wrap font-serif italic">
                      {String(row.message ?? "—")}
                    </span>
                  ),
                },
                {
                  key: "created_at",
                  label: "Tarikh",
                  render: (row) => formatDate(String(row.created_at)),
                },
              ]}
            />
          )}

          {tab === "comments" && (
            <DataTable
              empty="Belum ada komen journey."
              rows={comments as unknown as Record<string, unknown>[]}
              columns={[
                { key: "journey_key", label: "Moment" },
                { key: "name", label: "Nama" },
                {
                  key: "message",
                  label: "Komen",
                  render: (row) => (
                    <span className="block max-w-[420px] whitespace-pre-wrap font-serif italic">
                      {String(row.message ?? "")}
                    </span>
                  ),
                },
                {
                  key: "is_visible",
                  label: "Papar",
                  render: (row) => (row.is_visible ? "Ya" : "Tidak"),
                },
                {
                  key: "created_at",
                  label: "Tarikh",
                  render: (row) => formatDate(String(row.created_at)),
                },
              ]}
            />
          )}

          {tab === "photos" && (
            <div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-slate-400">
                    D1 · Guest photos
                  </p>
                  <h2 className="mt-1 font-display text-xl text-slate-700">Moderasi foto</h2>
                  <p className="mt-1 font-serif text-sm italic text-slate-500">
                    Sembunyikan atau padam foto dari galeri awam.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRefreshKey((key) => key + 1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#e4dccb] bg-white px-3 py-2 text-[10px] font-medium text-slate-600 transition-colors hover:bg-[#f9f7f1]"
                >
                  <RefreshCw className={`h-3 w-3 ${photoLoading ? "animate-spin" : ""}`} />
                  Muat semula
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  value={photoToken}
                  onChange={(event) => savePhotoToken(event.target.value)}
                  placeholder="Photo admin token"
                  className="w-full max-w-[280px] rounded-full border border-[#e4dccb] bg-white px-4 py-2 text-xs text-slate-700 outline-none focus:border-[#72809c]"
                />
                <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-slate-400">
                  Disimpan dalam sessionStorage
                </span>
              </div>

              {!photoApiUrl && (
                <p className="mt-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                  Tetapkan VITE_PHOTO_API_URL untuk buka moderasi foto.
                </p>
              )}

              {photoError && (
                <p className="mt-3 rounded-[14px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  {photoError}
                </p>
              )}

              {photoLoading ? (
                <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-400">
                  Memuatkan foto…
                </p>
              ) : photoRows.length === 0 ? (
                <p className="mt-4 rounded-[16px] border border-dashed border-[#e4dccb] bg-white/50 px-4 py-8 text-center text-sm text-slate-500">
                  Tiada foto atau token belum dimasukkan.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {photoRows.map((photo) => (
                    <div
                      key={photo.id}
                      className="overflow-hidden rounded-[16px] border border-[#e4dccb] bg-white/70"
                    >
                      <div className="aspect-[4/5] bg-[#e9e2d3]">
                        {photo.is_visible ? (
                          <img
                            src={photo.image_url}
                            alt={`Gambar daripada ${photo.guest_name || "tetamu"}`}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-500">
                            <EyeOff className="h-7 w-7" />
                            <span className="font-mono text-[7px] uppercase tracking-[0.12em]">
                              Disembunyikan
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-slate-700">
                            {photo.guest_name || "Tetamu"}
                          </p>
                          <span
                            className={`shrink-0 font-mono text-[6px] uppercase tracking-[0.1em] ${
                              photo.is_visible ? "text-emerald-600" : "text-amber-600"
                            }`}
                          >
                            {photo.is_visible ? "Visible" : "Hidden"}
                          </span>
                        </div>
                        {photo.message && (
                          <p className="mt-1 line-clamp-2 font-serif text-xs italic leading-relaxed text-slate-500">
                            {photo.message}
                          </p>
                        )}
                        <p className="mt-1 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-400">
                          {formatDate(photo.created_at)}
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void mutatePhoto(photo.id, photo.is_visible ? "hide" : "show")
                            }
                            disabled={photoActionId === photo.id}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#e4dccb] bg-white px-3 py-2 text-[10px] font-medium text-slate-600 disabled:opacity-50"
                          >
                            {photo.is_visible ? (
                              <EyeOff className="h-3 w-3" />
                            ) : (
                              <Eye className="h-3 w-3" />
                            )}
                            {photo.is_visible ? "Sembunyi" : "Papar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void mutatePhoto(photo.id, "delete")}
                            disabled={photoActionId === photo.id}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-medium text-rose-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Padam
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <p className="mt-3 font-serif text-xs italic leading-relaxed text-slate-400">
                Set <span className="font-mono not-italic">PHOTO_ADMIN_TOKEN</span> dalam Cloudflare
                Pages. Foto yang disembunyikan tidak dimuatkan dalam galeri awam.
              </p>
            </div>
          )}
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pb-6">
          <p className="font-mono text-[7px] uppercase tracking-[0.14em] text-slate-400">
            <Gift className="mr-1 inline h-3 w-3" />
            Data adalah peribadi — jangan kongsi pautan /admin.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-500 underline underline-offset-4"
          >
            <ArrowLeft className="h-3 w-3" />
            Lihat jemputan
          </Link>
        </div>
      </div>
    </main>
  );
};

export default Admin;
