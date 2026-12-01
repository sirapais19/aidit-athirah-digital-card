import {
  addPhotoBoxPath,
  TEMPLATE_HEIGHT,
  TEMPLATE_WIDTH,
  type PhotoTemplate,
} from "@/data/photoTemplates";

const overlayCache = new Map<string, string>();
const thumbnailCache = new Map<string, string>();

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuatkan gambar template: ${src}`));
    img.src = src;
  });

const loadBlobSource = async (
  input: Blob,
): Promise<{ source: ImageBitmap | HTMLImageElement; width: number; height: number; cleanup: () => void }> => {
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

const imageSize = (image: CanvasImageSource) => {
  if (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement) {
    return { width: image.naturalWidth, height: image.naturalHeight };
  }
  return {
    width: Number((image as ImageBitmap).width) || 1,
    height: Number((image as ImageBitmap).height) || 1,
  };
};

const drawCoverImage = (
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  const { width: srcW, height: srcH } = imageSize(image);
  const srcRatio = srcW / srcH;
  const destRatio = width / height;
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

  ctx.drawImage(image, cropX, cropY, cropW, cropH, x, y, width, height);
};

const drawPhotoPlaceholder = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  const grad = ctx.createLinearGradient(x, y, x + width, y + height);
  grad.addColorStop(0, "#d7dfe9");
  grad.addColorStop(0.55, "#c5cedc");
  grad.addColorStop(1, "#e5dac8");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
  ctx.beginPath();
  ctx.arc(x + width * 0.43, y + height * 0.42, width * 0.11, 0, Math.PI * 2);
  ctx.arc(x + width * 0.57, y + height * 0.44, width * 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(
    x + width * 0.5,
    y + height * 0.72,
    width * 0.3,
    height * 0.22,
    0,
    Math.PI,
    0,
    false,
  );
  ctx.fill();
};

const drawBarcode = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  const bars = [2, 5, 3, 7, 2, 4, 6, 3, 8, 2, 5, 3, 6, 4, 2, 7, 3, 5, 4, 6, 2, 8, 3, 4, 6, 2];
  let cursor = x;
  ctx.fillStyle = "rgba(91, 104, 132, 0.8)";

  for (let index = 0; index < bars.length && cursor < x + width; index += 1) {
    const barWidth = bars[index] % 3 === 0 ? 3 : 1.5;
    const barHeight = height * (0.55 + ((index * 7) % 10) / 20);
    ctx.fillRect(cursor, y + height - barHeight, barWidth, barHeight);
    cursor += barWidth + 2.2;
  }
};

const drawPolaroidScene = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  images: Array<CanvasImageSource | null>,
) => {
  // Passport page background
  ctx.fillStyle = "#faf7f0";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(201, 168, 106, 0.55)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Passport header
  ctx.fillStyle = "#223047";
  ctx.fillRect(0, 0, w, h * 0.09);
  ctx.fillStyle = "#e6c78b";
  ctx.font = '600 20px "Source Code Pro", monospace';
  ctx.textAlign = "left";
  ctx.fillText("WEDDING PASSPORT", 54, h * 0.038);
  ctx.fillStyle = "#ffffff";
  ctx.font = '500 34px "Playfair Display", Georgia, serif';
  ctx.fillText("AIDIT  &  ATHIRAH", 54, h * 0.075);
  ctx.textAlign = "right";
  ctx.fillStyle = "#e6c78b";
  ctx.font = '500 18px "Source Code Pro", monospace';
  ctx.fillText("AA241226", w - 54, h * 0.042);
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.font = '500 16px "Source Code Pro", monospace';
  ctx.fillText("24 · 12 · 2026", w - 54, h * 0.072);

  const cardWidth = w * 0.43;
  const photoSize = cardWidth - 26;
  const cardHeight = photoSize + 82;
  const captions = ["our moment", "with love", "24.12.26"];
  const cards = [
    { x: w * 0.06, y: h * 0.14, angle: -0.122 },
    { x: w * 0.49, y: h * 0.2, angle: 0.105 },
    { x: w * 0.26, y: h * 0.47, angle: -0.035 },
  ];

  const visibleCards = Math.min(images.length, cards.length);

  for (let index = 0; index < visibleCards; index += 1) {
    const card = cards[index];
    const image = images[index];

    ctx.save();
    ctx.translate(card.x + cardWidth / 2, card.y + cardHeight / 2);
    ctx.rotate(card.angle);
    ctx.shadowColor = "rgba(30, 41, 59, 0.28)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight);
    ctx.shadowColor = "transparent";

    const photoX = -cardWidth / 2 + 13;
    const photoY = -cardHeight / 2 + 13;

    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX, photoY, photoSize, photoSize);
    ctx.clip();
    if (image) {
      drawCoverImage(ctx, image, photoX, photoY, photoSize, photoSize);
    } else {
      drawPhotoPlaceholder(ctx, photoX, photoY, photoSize, photoSize);
    }
    ctx.restore();

    ctx.fillStyle = "#64748b";
    ctx.font = 'italic 23px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = "center";
    ctx.fillText(captions[index], 0, cardHeight / 2 - 24);
    ctx.restore();
  }

  // Monogram when only 2 photos are used
  if (visibleCards < 3) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(201, 168, 106, 0.9)";
    ctx.font = '500 64px "Playfair Display", Georgia, serif';
    ctx.fillText("A  &  A", w / 2, h * 0.83);
    ctx.fillStyle = "rgba(114, 128, 156, 0.8)";
    ctx.font = '500 18px "Source Code Pro", monospace';
    ctx.fillText("MEMORIES OF OUR DAY", w / 2, h * 0.86);
    ctx.restore();
  }

  // Passport footer
  ctx.save();
  ctx.strokeStyle = "rgba(114, 128, 156, 0.35)";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(54, h * 0.88);
  ctx.lineTo(w - 54, h * 0.88);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = '500 16px "Source Code Pro", monospace';
  ctx.fillText("PASSENGER", 54, h * 0.915);
  ctx.fillStyle = "#223047";
  ctx.font = '600 24px "Montserrat", sans-serif';
  ctx.fillText("AIDIT & ATHIRAH", 54, h * 0.945);
  ctx.fillStyle = "#64748b";
  ctx.font = '500 16px "Source Code Pro", monospace';
  ctx.fillText("GATE  ·  MOARA HALL", 54, h * 0.972);

  drawBarcode(ctx, w * 0.42, h * 0.915, w * 0.28, 42);

  // Stamp
  ctx.translate(w - 180, h * 0.93);
  ctx.rotate(-0.12);
  ctx.strokeStyle = "rgba(178, 74, 74, 0.75)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-88, -38, 176, 76);
  ctx.fillStyle = "rgba(178, 74, 74, 0.85)";
  ctx.textAlign = "center";
  ctx.font = '600 16px "Source Code Pro", monospace';
  ctx.fillText("MEMORIES", 0, -6);
  ctx.font = '500 13px "Source Code Pro", monospace';
  ctx.fillText("24 · 12 · 2026", 0, 18);
  ctx.restore();
  ctx.restore();
};

const canvasToJpeg = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Gambar gagal diproses."))),
      "image/jpeg",
      0.92,
    );
  });

/**
 * Generates a transparent PNG data URL of the template frame for live camera overlays.
 */
export function getTemplateOverlayUrl(template: PhotoTemplate): string {
  if (template.collage) {
    return "";
  }

  if (template.kind === "custom" && template.frameUrl) {
    return template.frameUrl;
  }

  const cached = overlayCache.get(template.id);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = TEMPLATE_WIDTH;
  canvas.height = TEMPLATE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  template.drawOverlay?.(ctx, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);
  const url = canvas.toDataURL("image/png");
  overlayCache.set(template.id, url);
  return url;
}

/**
 * Generates a compact thumbnail preview of the template with a soft placeholder scene.
 */
export function getTemplateThumbnailUrl(template: PhotoTemplate): string {
  if (template.kind === "custom" && template.frameUrl) {
    return template.frameUrl;
  }

  const cached = thumbnailCache.get(template.id);
  if (cached) return cached;

  if (template.collage === "polaroid-stack") {
    const full = document.createElement("canvas");
    full.width = TEMPLATE_WIDTH;
    full.height = TEMPLATE_HEIGHT;
    const fullCtx = full.getContext("2d");
    if (!fullCtx) return "";

    drawPolaroidScene(fullCtx, TEMPLATE_WIDTH, TEMPLATE_HEIGHT, [null, null, null]);

    const thumb = document.createElement("canvas");
    thumb.width = 378;
    thumb.height = 472;
    const thumbCtx = thumb.getContext("2d");
    if (!thumbCtx) return "";

    thumbCtx.drawImage(full, 0, 0, 378, 472);
    const url = thumb.toDataURL("image/png");
    thumbnailCache.set(template.id, url);
    return url;
  }

  const scale = 0.35;
  const w = Math.round(TEMPLATE_WIDTH * scale);
  const h = Math.round(TEMPLATE_HEIGHT * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.save();
  ctx.scale(scale, scale);

  // Soft studio backdrop inside the photo window so each template is easy to preview.
  const bgGrad = ctx.createLinearGradient(0, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);
  bgGrad.addColorStop(0, "#d7dfe9");
  bgGrad.addColorStop(0.55, "#c5cedc");
  bgGrad.addColorStop(1, "#e5dac8");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);

  // Subtle decorative couple silhouette hint in the photo window.
  ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
  ctx.beginPath();
  ctx.arc(TEMPLATE_WIDTH * 0.43, TEMPLATE_HEIGHT * 0.42, 68, 0, Math.PI * 2);
  ctx.arc(TEMPLATE_WIDTH * 0.57, TEMPLATE_HEIGHT * 0.44, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(TEMPLATE_WIDTH * 0.5, TEMPLATE_HEIGHT * 0.65, 190, 140, 0, Math.PI, 0, false);
  ctx.fill();

  template.drawOverlay?.(ctx, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);
  ctx.restore();

  const url = canvas.toDataURL("image/png");
  thumbnailCache.set(template.id, url);
  return url;
}

/**
 * Composites a photo Blob into the selected template at 1080x1350 resolution.
 */
export async function composePhotoWithTemplate(
  input: Blob | Blob[],
  template: PhotoTemplate,
): Promise<Blob> {
  const blobs = Array.isArray(input) ? input : [input];
  if (blobs.length === 0) {
    throw new Error("Tiada gambar untuk diproses.");
  }

  if (template.collage === "polaroid-stack") {
    const maxPhotos = template.maxPhotos ?? 3;
    const loaded = await Promise.all(blobs.slice(0, maxPhotos).map(loadBlobSource));

    try {
      const canvas = document.createElement("canvas");
      canvas.width = TEMPLATE_WIDTH;
      canvas.height = TEMPLATE_HEIGHT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak disokong pada peranti ini.");

      drawPolaroidScene(
        ctx,
        TEMPLATE_WIDTH,
        TEMPLATE_HEIGHT,
        loaded.map((item) => item.source),
      );

      return await canvasToJpeg(canvas);
    } finally {
      loaded.forEach((item) => item.cleanup());
    }
  }

  const { source, width: srcW, height: srcH, cleanup } = await loadBlobSource(blobs[0]);

  try {
    const canvas = document.createElement("canvas");
    canvas.width = TEMPLATE_WIDTH;
    canvas.height = TEMPLATE_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak disokong pada peranti ini.");

    ctx.fillStyle = "#faf7f0";
    ctx.fillRect(0, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);

    const box = template.photoBox;
    const destX = box.x * TEMPLATE_WIDTH;
    const destY = box.y * TEMPLATE_HEIGHT;
    const destW = box.w * TEMPLATE_WIDTH;
    const destH = box.h * TEMPLATE_HEIGHT;

    // Cover-crop source image into the template's photoBox.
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

    ctx.save();
    ctx.beginPath();
    addPhotoBoxPath(ctx, box, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);
    ctx.clip();
    ctx.drawImage(source, cropX, cropY, cropW, cropH, destX, destY, destW, destH);
    ctx.restore();

    if (template.kind === "custom" && template.frameUrl) {
      const overlayImg = await loadImageElement(template.frameUrl);
      ctx.drawImage(overlayImg, 0, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);
    } else {
      template.drawOverlay?.(ctx, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);
    }

    return await canvasToJpeg(canvas);
  } finally {
    cleanup();
  }
}
