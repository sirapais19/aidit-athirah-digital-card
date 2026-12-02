export type WhatsAppEnv = {
  WHATSAPP_PHONE?: string;
  CALLMEBOT_API_KEY?: string;
  WHATSAPP_WEBHOOK_URL?: string;
};

export type WhatsAppEvent = {
  event: "rsvp" | "wish" | "photo" | "gift" | "donation";
  name?: string | null;
  message?: string | null;
  attendance?: string | null;
  pax?: number | null;
  amount?: number | string | null;
  paymentMethod?: string | null;
  source?: string | null;
};

const amountLabel = (value: number | string | null | undefined) => {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "—";
  return `RM${amount.toLocaleString("en-MY", { maximumFractionDigits: 2 })}`;
};

const clip = (value: string | null | undefined, max: number) =>
  (value ?? "").trim().slice(0, max);

const attendanceLabel = (value: string | null | undefined) => {
  if (value === "Attending") return "Hadir";
  if (value === "Maybe") return "Mungkin";
  if (value === "Unable to attend") return "Tidak hadir";
  return "—";
};

export const buildWhatsAppMessage = (event: WhatsAppEvent): string => {
  const name = clip(event.name, 120) || "Tetamu";
  const message = clip(event.message, 500);

  if (event.event === "rsvp") {
    return [
      "💌 RSVP baru — Aidit & Athirah",
      "",
      `Nama: ${name}`,
      `Kehadiran: ${attendanceLabel(event.attendance)}`,
      `Bilangan tetamu: ${Math.max(0, Number(event.pax) || 0)}`,
      message ? `Ucapan: “${message}”` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (event.event === "wish") {
    return [
      "💬 Ucapan baru — Aidit & Athirah",
      "",
      `Nama: ${name}`,
      `Ucapan: “${message || "—"}”`,
    ].join("\n");
  }

  if (event.event === "gift") {
    return [
      "🎁 Hadiah baru — Aidit & Athirah",
      "",
      `Nama: ${name}`,
      `Jumlah: ${amountLabel(event.amount)}`,
      event.paymentMethod ? `Kaedah: ${clip(event.paymentMethod, 80)}` : "",
      message ? `Ucapan: “${message}”` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (event.event === "donation") {
    return [
      "💝 Token Kasih baru — Aidit & Athirah",
      "",
      `Nama: ${name}`,
      `Jumlah: ${amountLabel(event.amount)}`,
      message ? `Ucapan: “${message}”` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    "📸 Foto baru — Aidit & Athirah",
    "",
    `Nama: ${name}`,
    message ? `Ucapan: “${message}”` : "Ada tetamu kongsi gambar baru.",
  ]
    .filter(Boolean)
    .join("\n");
};

export const sendWhatsApp = async (
  env: WhatsAppEnv,
  event: WhatsAppEvent,
): Promise<{ ok: true; skipped?: true; provider?: "webhook" | "callmebot" }> => {
  const text = buildWhatsAppMessage(event);

  if (env.WHATSAPP_WEBHOOK_URL) {
    const response = await fetch(env.WHATSAPP_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, ...event }),
    });

    if (!response.ok) {
      throw new Error(`WhatsApp webhook returned ${response.status}`);
    }

    return { ok: true, provider: "webhook" };
  }

  if (env.WHATSAPP_PHONE && env.CALLMEBOT_API_KEY) {
    const url =
      "https://api.callmebot.com/whatsapp.php" +
      `?phone=${encodeURIComponent(env.WHATSAPP_PHONE)}` +
      `&text=${encodeURIComponent(text)}` +
      `&apikey=${encodeURIComponent(env.CALLMEBOT_API_KEY)}`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`CallMeBot returned ${response.status}`);
    }

    return { ok: true, provider: "callmebot" };
  }

  return { ok: true, skipped: true };
};
