export const MAX_FILE_MB = 15;

export const photoApiUrl = (
  import.meta.env.VITE_PHOTO_API_URL as string | undefined
)?.replace(/\/$/, "");

export const isLocalPhotoApi = Boolean(
  photoApiUrl && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(photoApiUrl),
);

export type GuestPhoto = {
  id: string;
  guest_name: string | null;
  message: string | null;
  image_url: string;
  created_at: string;
  likes: number;
  liked: boolean;
};

export type PendingPhoto = {
  rawBlob: Blob;
  blob: Blob;
  previewUrl: string;
  templateId: string | null;
  locked?: boolean;
};

export type WishRow = {
  id: string;
  name: string | null;
  message: string;
  created_at: string;
};

export const timeAgo = (value: string) => {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "";

  const diff = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "baru sahaja";
  if (minutes < 60) return `${minutes} minit lalu`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} bulan lalu`;

  return `${Math.floor(months / 12)} tahun lalu`;
};

export const malaysiaDate = (value: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(value);

export const compressImage = async (input: Blob): Promise<Blob> => {
  let source: ImageBitmap | HTMLImageElement;
  let objectUrl = "";

  try {
    source = await createImageBitmap(input);
  } catch {
    objectUrl = URL.createObjectURL(input);
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
      image.src = objectUrl;
    });
  }

  try {
    const sourceWidth = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const sourceHeight =
      source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    const maxDimension = 1600;
    const ratio = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * ratio));
    const height = Math.max(1, Math.round(sourceHeight * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Gambar tidak dapat diproses.");

    context.drawImage(source, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Gambar tidak dapat diproses."))),
        "image/jpeg",
        0.85,
      );
    });
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (source instanceof ImageBitmap) source.close();
  }
};

export type UploadResult = { ok: boolean; status: number; body: string };

export const uploadPhoto = async (
  formData: FormData,
  onProgress: (percent: number) => void,
): Promise<UploadResult> => {
  if (!photoApiUrl) {
    throw new Error("Photo API belum disambungkan.");
  }

  // Fail fast when the local API is not running instead of hanging at 0%.
  const controller = new AbortController();
  const healthTimer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(`${photoApiUrl}/api/photos?visitor_id=health`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Photo API returned ${response.status}`);
  } catch {
    throw new Error(
      isLocalPhotoApi
        ? `API foto local (${photoApiUrl}) tidak dapat dihubungi. Pastikan “npm run photos:dev” berjalan di terminal lain.`
        : "API foto tidak dapat dihubungi. Sila cuba lagi.",
    );
  } finally {
    window.clearTimeout(healthTimer);
  }

  return new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${photoApiUrl}/api/photos`);
    xhr.timeout = 30000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        body: xhr.responseText,
      });
    };
    xhr.onerror = () =>
      reject(
        new Error(
          isLocalPhotoApi
            ? `API foto local (${photoApiUrl}) tidak dapat dihubungi. Pastikan “npm run photos:dev” berjalan di terminal lain.`
            : "Rangkaian bermasalah. Pastikan API foto sedang berjalan.",
        ),
      );
    xhr.ontimeout = () =>
      reject(
        new Error(
          isLocalPhotoApi
            ? "Upload timeout. Pastikan “npm run photos:dev” berjalan dan cuba lagi."
            : "Upload ambil masa terlalu lama. Sila cuba lagi.",
        ),
      );
    xhr.send(formData);
  });
};
