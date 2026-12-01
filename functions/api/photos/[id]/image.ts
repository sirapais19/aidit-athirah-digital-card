type D1PreparedStatement = {
  bind: (...values: unknown[]) => D1PreparedStatement;
  first: () => Promise<{ image_key?: string } | null>;
};

type Env = {
  DB: { prepare: (query: string) => D1PreparedStatement };
  PHOTOS: {
    get: (
      key: string,
    ) => Promise<{
      body: ReadableStream;
      httpMetadata?: { contentType?: string };
      httpEtag: string;
    } | null>;
  };
};

export async function onRequestGet(context: {
  request: Request;
  env: Env;
  params: { id: string };
}): Promise<Response> {
  try {
    let photo: { image_key?: string } | null;

    try {
      photo = await context.env.DB.prepare(
        "SELECT image_key FROM guest_photos WHERE id = ? AND is_visible = 1 LIMIT 1",
      )
        .bind(context.params.id)
        .first();
    } catch (queryError) {
      // Older D1 databases may not have the is_visible column yet.
      if (!String(queryError).toLowerCase().includes("is_visible")) throw queryError;
      photo = await context.env.DB.prepare(
        "SELECT image_key FROM guest_photos WHERE id = ? LIMIT 1",
      )
        .bind(context.params.id)
        .first();
    }

    if (!photo?.image_key) return new Response("Photo not found", { status: 404 });

    const object = await context.env.PHOTOS.get(photo.image_key);
    if (!object) return new Response("Photo file not found", { status: 404 });

    const isDownload =
      new URL(context.request.url).searchParams.get("download") === "1";

    return new Response(object.body, {
      headers: {
        "Content-Type": object.httpMetadata?.contentType || "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Disposition": isDownload
          ? `attachment; filename="aidit-athirah-${context.params.id}.jpg"`
          : "inline",
        ETag: object.httpEtag,
      },
    });
  } catch (error) {
    console.error("Unable to fetch guest photo:", error);
    return new Response("Could not fetch photo", { status: 500 });
  }
}
