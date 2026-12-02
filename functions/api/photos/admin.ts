type D1PreparedStatement = {
  bind: (...values: unknown[]) => D1PreparedStatement;
  all: () => Promise<{ results?: unknown[] }>;
  run: () => Promise<unknown>;
  first: () => Promise<Record<string, unknown> | null>;
};

type Env = {
  DB: { prepare: (query: string) => D1PreparedStatement };
  PHOTOS: {
    delete: (key: string) => Promise<void>;
  };
  PHOTO_ADMIN_TOKEN?: string;
};

type PhotoRow = {
  id: string;
  guest_name: string | null;
  message: string | null;
  image_key: string;
  is_visible: number;
  created_at: string;
};

const corsHeaders = {
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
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

const authorized = (request: Request, env: Env) => {
  const token = env.PHOTO_ADMIN_TOKEN;
  if (!token) return { ok: false, status: 503, error: "PHOTO_ADMIN_TOKEN is not configured." };
  const auth = request.headers.get("Authorization") || "";
  if (auth !== `Bearer ${token}`) return { ok: false, status: 401, error: "Unauthorized" };
  return { ok: true as const };
};

export async function onRequestGet(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const auth = authorized(context.request, context.env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  try {
    const result = await context.env.DB.prepare(
      `SELECT id, guest_name, message, image_key, is_visible, created_at
       FROM guest_photos
       ORDER BY created_at DESC
       LIMIT 300`,
    ).all();

    const apiOrigin = new URL(context.request.url).origin;
    const photos = ((result.results ?? []) as PhotoRow[]).map((photo) => ({
      id: photo.id,
      guest_name: photo.guest_name,
      message: photo.message,
      created_at: photo.created_at,
      is_visible: Boolean(Number(photo.is_visible)),
      image_url: `${apiOrigin}/api/photos/${encodeURIComponent(photo.id)}/image`,
    }));

    return json({ photos });
  } catch (error) {
    console.error("Unable to list photos for admin:", error);
    return json({ error: "Could not load photos." }, 500);
  }
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const auth = authorized(context.request, context.env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  try {
    const body = (await context.request.json().catch(() => null)) as {
      id?: string;
      action?: string;
    } | null;

    const id = String(body?.id ?? "").trim();
    const action = String(body?.action ?? "").trim();

    if (!id || !["hide", "show", "delete"].includes(action)) {
      return json({ error: "Invalid photo action." }, 400);
    }

    if (action === "delete") {
      const photo = await context.env.DB.prepare(
        "SELECT image_key FROM guest_photos WHERE id = ? LIMIT 1",
      )
        .bind(id)
        .first();

      const imageKey = typeof photo?.image_key === "string" ? photo.image_key : "";
      if (!imageKey) {
        return json({ error: "Photo not found." }, 404);
      }

      await context.env.PHOTOS.delete(imageKey);
      await context.env.DB.prepare("DELETE FROM guest_photos WHERE id = ?").bind(id).run();

      return json({ ok: true });
    }

    await context.env.DB.prepare("UPDATE guest_photos SET is_visible = ? WHERE id = ?")
      .bind(action === "show" ? 1 : 0, id)
      .run();

    return json({ ok: true });
  } catch (error) {
    console.error("Unable to moderate photo:", error);
    return json({ error: "Could not update photo." }, 500);
  }
}
