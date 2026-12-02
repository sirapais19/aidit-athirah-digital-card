import { sendWhatsApp, type WhatsAppEnv } from "../_whatsapp";

type D1PreparedStatement = {
  bind: (...values: unknown[]) => D1PreparedStatement;
  all: () => Promise<{ results?: unknown[] }>;
  run: () => Promise<unknown>;
  first: () => Promise<Record<string, unknown> | null>;
};

type Env = WhatsAppEnv & {
  DB: { prepare: (query: string) => D1PreparedStatement };
  PHOTOS: {
    put: (
      key: string,
      value: ArrayBuffer,
      options?: { httpMetadata?: { contentType?: string } },
    ) => Promise<unknown>;
    get: (
      key: string,
    ) => Promise<{
      body: ReadableStream;
      httpMetadata?: { contentType?: string };
      httpEtag: string;
    } | null>;
    delete: (key: string) => Promise<void>;
  };
};

type PhotoRow = {
  id: string;
  guest_name: string | null;
  message: string | null;
  image_key: string;
  created_at: string;
  likes?: number | string;
  liked?: number | string;
};

const DEFAULT_PHOTO_LIMIT = 80;
const MAX_PHOTO_LIMIT = 300;
const MAX_UPLOADS_PER_HOUR = 10;

const corsHeaders = {
  // Access-Control-Allow-Origin is added by functions/api/_middleware.ts
  // after checking the request origin.
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function onRequestGet(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  try {
    const url = new URL(context.request.url);
    const visitorId = url.searchParams.get("visitor_id")?.slice(0, 100) ?? "";
    const requestedLimit = Number(url.searchParams.get("limit"));
    const limit = Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(MAX_PHOTO_LIMIT, Math.floor(requestedLimit))
      : DEFAULT_PHOTO_LIMIT;

    let result: { results?: unknown[] };

    try {
      result = await context.env.DB.prepare(
        `SELECT p.id, p.guest_name, p.message, p.image_key, p.created_at,
                (SELECT COUNT(*) FROM guest_photo_likes l WHERE l.photo_id = p.id) AS likes,
                EXISTS(SELECT 1 FROM guest_photo_likes l WHERE l.photo_id = p.id AND l.visitor_id = ?) AS liked
         FROM guest_photos p
         WHERE p.is_visible = 1
         ORDER BY p.created_at DESC
         LIMIT ?`,
      )
        .bind(visitorId, limit)
        .all();
    } catch (queryError) {
      const message = String(queryError).toLowerCase();

      if (message.includes("is_visible")) {
        result = await context.env.DB.prepare(
          "SELECT id, guest_name, message, image_key, created_at FROM guest_photos ORDER BY created_at DESC LIMIT ?",
        )
          .bind(limit)
          .all();
      } else if (message.includes("guest_photo_likes")) {
        result = await context.env.DB.prepare(
          "SELECT id, guest_name, message, image_key, created_at FROM guest_photos WHERE is_visible = 1 ORDER BY created_at DESC LIMIT ?",
        )
          .bind(limit)
          .all();
      } else {
        throw queryError;
      }
    }

    const apiOrigin = new URL(context.request.url).origin;
    const photos = ((result.results ?? []) as PhotoRow[]).map((photo) => ({
      id: photo.id,
      guest_name: photo.guest_name,
      message: photo.message,
      created_at: photo.created_at,
      likes: Number(photo.likes) || 0,
      liked: Boolean(Number(photo.liked)),
      image_url: `${apiOrigin}/api/photos/${encodeURIComponent(photo.id)}/image`,
    }));

    return json({ photos });
  } catch (error) {
    console.error("Unable to list guest photos:", error);
    return json({ error: "Could not load the guest gallery." }, 500);
  }
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  let imageKey = "";

  try {
    const form = await context.request.formData();
    const photo = form.get("photo");
    if (!(photo instanceof File)) {
      return json({ error: "Choose a photo to upload." }, 400);
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
      return json({ error: "Upload a JPEG, PNG, or WebP image." }, 415);
    }
    if (photo.size <= 0 || photo.size > 15 * 1024 * 1024) {
      return json({ error: "The photo must be smaller than 15 MB." }, 413);
    }

    const visitorId = String(form.get("visitor_id") || "").trim().slice(0, 100);
    const id = crypto.randomUUID();
    imageKey = `aidit-athirah/${id}.jpg`;
    const guestName = String(form.get("guest_name") || "Tetamu").trim().slice(0, 120) || "Tetamu";
    const message = String(form.get("message") || "").trim().slice(0, 500) || null;

    if (visitorId) {
      try {
        const recent = await context.env.DB.prepare(
          "SELECT COUNT(*) AS count FROM guest_photos WHERE visitor_id = ? AND created_at > datetime('now', '-1 hour')",
        )
          .bind(visitorId)
          .first();

        if (Number(recent?.count) >= MAX_UPLOADS_PER_HOUR) {
          return json({ error: "Terlalu banyak upload. Sila cuba lagi selepas satu jam." }, 429);
        }
      } catch (rateError) {
        // Older D1 databases may not have visitor_id yet.
        if (!String(rateError).toLowerCase().includes("visitor_id")) throw rateError;
      }
    }

    // Read the body fully before writing to R2. Some dev runtimes stall when
    // piping a multipart stream straight into a local R2 binding.
    const bytes = await photo.arrayBuffer();
    if (bytes.byteLength === 0) {
      return json({ error: "The uploaded photo is empty." }, 400);
    }

    await context.env.PHOTOS.put(imageKey, bytes, {
      httpMetadata: { contentType: photo.type },
    });

    try {
      await context.env.DB.prepare(
        "INSERT INTO guest_photos (id, guest_name, message, image_key, visitor_id) VALUES (?, ?, ?, ?, ?)",
      )
        .bind(id, guestName, message, imageKey, visitorId || null)
        .run();
    } catch (insertError) {
      if (!String(insertError).toLowerCase().includes("visitor_id")) throw insertError;

      // Older D1 databases may not have visitor_id yet.
      await context.env.DB.prepare(
        "INSERT INTO guest_photos (id, guest_name, message, image_key) VALUES (?, ?, ?, ?)",
      )
        .bind(id, guestName, message, imageKey)
        .run();
    }

    try {
      await sendWhatsApp(context.env, {
        event: "photo",
        name: guestName,
        message,
      });
    } catch (notifyError) {
      // Never fail the upload because the notification provider is down.
      console.error("Unable to send photo WhatsApp notification:", notifyError);
    }

    return json({ id }, 201);
  } catch (error) {
    if (imageKey) {
      try {
        await context.env.PHOTOS.delete(imageKey);
      } catch (cleanupError) {
        console.error("Unable to clean up failed photo upload:", cleanupError);
      }
    }
    console.error("Unable to upload guest photo:", error);
    return json({ error: "Photo upload failed. Please try again." }, 500);
  }
}
