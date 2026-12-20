import {
  STORY_HEIGHT,
  STORY_WIDTH,
  type StoryTemplate,
} from "@/data/igStoryTemplates";

const thumbnailCache = new Map<string, string>();

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuatkan gambar: ${src}`));
    img.src = src;
  });

const loadBlobSource = async (
  input: Blob,
): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}> => {
  try {
    const bitmap = await createImageBitmap(input);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  } catch {
    const url = URL.createObjectURL(input);
    const img = await loadImageElement(url);
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  }
};

const drawCover = (
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  srcW: number,
  srcH: number,
  destW: number,
  destH: number,
) => {
  const srcRatio = srcW / srcH;
  const destRatio = destW / destH;
  let cropX = 0;
  let cropY = 0;
  let cropW = srcW;
  let cropH = srcH;

  if (srcRatio > destRatio) {
    cropW = srcH * destRatio;
    cropX = (srcW - cropW) / 2;
  } else {
    cropH = srcW / destRatio;
    cropY = (srcH - cropH) / 2;
  }

  ctx.drawImage(image, cropX, cropY, cropW, cropH, 0, 0, destW, destH);
};

export function getStoryThumbnailUrl(template: StoryTemplate): string {
  const cached = thumbnailCache.get(template.id);
  if (cached) return cached;

  const scale = 0.25;
  const w = Math.round(STORY_WIDTH * scale);
  const h = Math.round(STORY_HEIGHT * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.save();
  ctx.scale(scale, scale);

  const bg = ctx.createLinearGradient(0, 0, STORY_WIDTH, STORY_HEIGHT);
  bg.addColorStop(0, "#d7dfe9");
  bg.addColorStop(0.55, "#c5cedc");
  bg.addColorStop(1, "#e5dac8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

  ctx.fillStyle = "rgba(255, 255, 255, 0.34)";
  ctx.beginPath();
  ctx.arc(STORY_WIDTH * 0.43, STORY_HEIGHT * 0.4, 108, 0, Math.PI * 2);
  ctx.arc(STORY_WIDTH * 0.57, STORY_HEIGHT * 0.42, 100, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(STORY_WIDTH * 0.5, STORY_HEIGHT * 0.68, 290, 220, 0, Math.PI, 0, false);
  ctx.fill();

  template.drawOverlay(ctx, STORY_WIDTH, STORY_HEIGHT);
  ctx.restore();

  const url = canvas.toDataURL("image/png");
  thumbnailCache.set(template.id, url);
  return url;
}

export async function composeStoryImage(
  input: Blob,
  template: StoryTemplate,
): Promise<Blob> {
  const { source, width, height, cleanup } = await loadBlobSource(input);

  try {
    const canvas = document.createElement("canvas");
    canvas.width = STORY_WIDTH;
    canvas.height = STORY_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak disokong pada peranti ini.");

    ctx.fillStyle = "#faf7f0";
    ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
    drawCover(ctx, source, width, height, STORY_WIDTH, STORY_HEIGHT);
    template.drawOverlay(ctx, STORY_WIDTH, STORY_HEIGHT);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Story gagal diproses."))),
        "image/jpeg",
        0.92,
      );
    });
  } finally {
    cleanup();
  }
}
