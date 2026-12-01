import { supabase } from "@/lib/supabase";

const VISITOR_STORAGE_KEY = "wedding-visitor-id-v1";
const OPEN_GUARD_MS = 3000;

// Avoid double-recording from a double click on the cover.
let lastTrackedAt = 0;

export const createUuid = () => {
  const cryptoApi = typeof globalThis.crypto !== "undefined" ? globalThis.crypto : undefined;

  if (cryptoApi?.randomUUID) {
    return cryptoApi.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (cryptoApi?.getRandomValues) {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < 16; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const createVisitorId = () => createUuid();

export const getVisitorId = () => {
  try {
    const saved = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (saved) return saved;

    const id = createVisitorId();
    window.localStorage.setItem(VISITOR_STORAGE_KEY, id);
    return id;
  } catch {
    // Private mode / storage blocked: still return an id for this page load.
    return createVisitorId();
  }
};

type OpenContext = {
  guestName?: string;
  source?: string;
};

/**
 * Records one invitation open in Supabase (`public.invitation_opens`).
 * Fire-and-forget: never block opening the invitation.
 */
export const trackInvitationOpen = ({ guestName, source }: OpenContext = {}) => {
  if (typeof window === "undefined") return;

  const timestamp = Date.now();
  if (timestamp - lastTrackedAt < OPEN_GUARD_MS) return;
  lastTrackedAt = timestamp;

  try {
    const params = new URLSearchParams(window.location.search);
    const namedLink = Boolean(params.get("to") || params.get("guest"));
    const guest = guestName?.trim().slice(0, 120) || null;
    const openSource = (
      source ??
      params.get("utm_source") ??
      (namedLink ? "named-link" : "direct")
    ).slice(0, 120);

    const referrer = document.referrer ? document.referrer.slice(0, 500) : null;
    const userAgent = navigator.userAgent ? navigator.userAgent.slice(0, 500) : null;

    void supabase
      .from("invitation_opens")
      .insert({
        visitor_id: getVisitorId(),
        guest_name: guest,
        source: openSource,
        referrer,
        user_agent: userAgent,
      })
      .then(({ error }) => {
        if (error) console.warn("Failed to record invitation open:", error.message);
      });
  } catch (error) {
    console.warn("Failed to record invitation open:", error);
  }
};
