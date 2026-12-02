type D1PreparedStatement = {
  bind: (...values: unknown[]) => D1PreparedStatement;
  first: () => Promise<Record<string, unknown> | null>;
  run: () => Promise<unknown>;
};

type Env = {
  DB: { prepare: (query: string) => D1PreparedStatement };
};

const corsHeaders = {
  // Access-Control-Allow-Origin is added by functions/api/_middleware.ts
  // after checking the request origin.
  "Access-Control-Allow-Methods": "POST,OPTIONS",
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

export async function onRequestPost(context: {
  request: Request;
  env: Env;
  params: { id: string };
}): Promise<Response> {
  try {
    const body = (await context.request.json().catch(() => ({}))) as {
      visitor_id?: string;
    };
    const visitorId = String(body.visitor_id ?? "").trim().slice(0, 100);

    if (visitorId.length < 8) {
      return json({ error: "Invalid visitor id." }, 400);
    }

    const photo = await context.env.DB.prepare(
      "SELECT id FROM guest_photos WHERE id = ? LIMIT 1",
    )
      .bind(context.params.id)
      .first();

    if (!photo?.id) {
      return json({ error: "Photo not found." }, 404);
    }

    const existing = await context.env.DB.prepare(
      "SELECT id FROM guest_photo_likes WHERE photo_id = ? AND visitor_id = ? LIMIT 1",
    )
      .bind(context.params.id, visitorId)
      .first();

    let liked: boolean;

    if (existing?.id) {
      await context.env.DB.prepare(
        "DELETE FROM guest_photo_likes WHERE photo_id = ? AND visitor_id = ?",
      )
        .bind(context.params.id, visitorId)
        .run();
      liked = false;
    } else {
      await context.env.DB.prepare(
        "INSERT INTO guest_photo_likes (id, photo_id, visitor_id) VALUES (?, ?, ?)",
      )
        .bind(crypto.randomUUID(), context.params.id, visitorId)
        .run();
      liked = true;
    }

    const count = await context.env.DB.prepare(
      "SELECT COUNT(*) AS likes FROM guest_photo_likes WHERE photo_id = ?",
    )
      .bind(context.params.id)
      .first();

    return json({ liked, likes: Number(count?.likes) || 0 });
  } catch (error) {
    console.error("Unable to toggle guest photo like:", error);
    return json({ error: "Like belum diaktifkan. Jalankan guest_photo_likes.sql." }, 500);
  }
}
