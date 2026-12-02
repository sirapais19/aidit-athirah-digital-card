import { sendWhatsApp, type WhatsAppEnv, type WhatsAppEvent } from "../_whatsapp";

type Env = WhatsAppEnv & {
  NOTIFY_SECRET?: string;
};

type WebhookBody = {
  event?: string;
  table?: string;
  record?: Record<string, unknown>;
  name?: string;
  message?: string;
  attendance?: string;
  pax?: number;
  amount?: number | string;
  payment_method?: string;
  gift_method?: string;
  source?: string;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const secret = context.env.NOTIFY_SECRET;
  if (!secret) {
    return json({ error: "NOTIFY_SECRET is not configured." }, 503);
  }

  const auth = context.request.headers.get("Authorization") || "";
  if (auth !== `Bearer ${secret}`) {
    return json({ error: "Unauthorized" }, 401);
  }

  const body = (await context.request.json().catch(() => null)) as WebhookBody | null;
  if (!body) {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const url = new URL(context.request.url);
  const eventParam = url.searchParams.get("event") || body.event;
  const table = body.table || "";
  const record = body.record ?? body;

  const rawEvent =
    eventParam ||
    (table === "rsvp_entries"
      ? "rsvp"
      : table === "wishes"
        ? "wish"
        : table === "gift_reservations"
          ? "gift"
          : table === "donation_confirmations"
            ? "donation"
            : "");

  const eventName =
    rawEvent === "rsvp_entries"
      ? "rsvp"
      : rawEvent === "wishes"
        ? "wish"
        : rawEvent === "gift_reservations"
          ? "gift"
          : rawEvent === "donation_confirmations"
            ? "donation"
            : rawEvent;

  if (
    eventName !== "rsvp" &&
    eventName !== "wish" &&
    eventName !== "photo" &&
    eventName !== "gift" &&
    eventName !== "donation"
  ) {
    return json({ error: "Unknown event." }, 400);
  }

  const source = typeof record.source === "string" ? record.source : null;

  // The RSVP notification already includes the wish, so skip the duplicate
  // "wish" webhook for wishes created by create_rsvp_entry().
  if (eventName === "wish" && source === "rsvp") {
    return json({ ok: true, skipped: "rsvp wish" });
  }

  const event: WhatsAppEvent = {
    event: eventName,
    name:
      typeof record.name === "string"
        ? record.name
        : typeof record.guest_name === "string"
          ? record.guest_name
          : null,
    message:
      typeof record.message === "string"
        ? record.message
        : typeof record.wishes === "string"
          ? record.wishes
          : null,
    attendance: typeof record.attendance === "string" ? record.attendance : null,
    pax: typeof record.pax === "number" ? record.pax : Number(record.pax) || 0,
    amount:
      typeof record.amount === "number" || typeof record.amount === "string"
        ? record.amount
        : null,
    paymentMethod:
      typeof record.payment_method === "string"
        ? record.payment_method
        : typeof record.gift_method === "string"
          ? record.gift_method
          : null,
    source,
  };

  try {
    const result = await sendWhatsApp(context.env, event);
    return json({ ok: true, ...result });
  } catch (error) {
    console.error("WhatsApp notification failed:", error);
    return json({ error: "WhatsApp notification failed." }, 502);
  }
}
