export type StripLayoutId =
  | "strip-3"
  | "strip-4"
  | "card-4"
  | "polaroid-3"
  | "film-4"
  | "grid-6";

export type StripLayout = {
  id: StripLayoutId;
  name: string;
  slots: number;
  description: string;
};

export const STRIP_LAYOUTS: StripLayout[] = [
  { id: "strip-3", name: "Strip 3", slots: 3, description: "2×6 · 3 gambar" },
  { id: "strip-4", name: "Strip 4", slots: 4, description: "2×6 · 4 gambar" },
  { id: "card-4", name: "Card 4", slots: 4, description: "4×6 · 4 gambar" },
  { id: "polaroid-3", name: "Polaroid", slots: 3, description: "3 polaroid" },
  { id: "film-4", name: "Film", slots: 4, description: "Film strip · 4 gambar" },
  { id: "grid-6", name: "Grid", slots: 6, description: "2×3 · 6 gambar" },
];

const STRIP_WIDTH = 1080;
const STRIP_HEIGHT = 1350;
const PAGE = "#faf7f0";
const INK = "#43506a";
const MUTED = "#8a93a4";
const GOLD = "#b38f52";
const GOLD_SOFT = "#d8c5a2";

type LoadedImage = {
  image: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

const loadImage = async (blob: Blob): Promise<LoadedImage> => {
  try {
    const bitmap = await createImageBitmap(blob);
    return {
      image: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  } catch {
    const url = URL.createObjectURL(blob);
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Gambar tidak dapat dibaca."));
      element.src = url;
    });
    return {
      image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  }
};

const drawCover = (
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  const sourceRatio = sourceWidth / sourceHeight;
  const destinationRatio = width / height;
  let cropX = 0;
  let cropY = 0;
  let cropWidth = sourceWidth;
  let cropHeight = sourceHeight;

  if (sourceRatio > destinationRatio) {
    cropWidth = sourceHeight * destinationRatio;
    cropX = (sourceWidth - cropWidth) / 2;
  } else {
    cropHeight = sourceWidth / destinationRatio;
    cropY = (sourceHeight - cropHeight) / 2;
  }

  ctx.drawImage(
    image,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    x,
    y,
    width,
    height,
  );
};

const roundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

const drawPage = (ctx: CanvasRenderingContext2D) => {
  ctx.fillStyle = PAGE;
  ctx.fillRect(0, 0, STRIP_WIDTH, STRIP_HEIGHT);

  ctx.strokeStyle = "rgba(201, 168, 106, 0.32)";
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, STRIP_WIDTH - 56, STRIP_HEIGHT - 56);

  const gradient = ctx.createLinearGradient(0, 0, STRIP_WIDTH, STRIP_HEIGHT);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.45)");
  gradient.addColorStop(1, "rgba(228, 213, 180, 0.12)");
  ctx.fillStyle = gradient;
  ctx.fillRect(28, 28, STRIP_WIDTH - 56, STRIP_HEIGHT - 56);
};

const drawCaption = (
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  color = INK,
) => {
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.font = '500 26px "Playfair Display", Georgia, serif';
  ctx.fillText("AIDIT  &  ATHIRAH", centerX, y);
  ctx.fillStyle = GOLD;
  ctx.font = '500 15px "Source Code Pro", monospace';
  ctx.fillText("24 · 12 · 2026", centerX, y + 24);
  ctx.restore();
};

const drawWhiteCard = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  ctx.save();
  ctx.shadowColor = "rgba(30, 41, 59, 0.18)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#ffffff";
  roundedRect(ctx, x, y, width, height, 18);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "rgba(228, 220, 203, 0.9)";
  ctx.lineWidth = 1.5;
  roundedRect(ctx, x, y, width, height, 18);
  ctx.stroke();
  ctx.restore();
};

const drawStrip = (
  ctx: CanvasRenderingContext2D,
  images: LoadedImage[],
  count: number,
) => {
  const cardWidth = count === 3 ? 344 : 300;
  const photoWidth = count === 3 ? 300 : 228;
  const photoHeight = count === 3 ? 375 : 285;
  const gap = count === 3 ? 12 : 10;
  const padding = count === 3 ? 22 : 18;
  const captionHeight = count === 3 ? 86 : 78;
  const cardHeight =
    padding * 2 + count * photoHeight + (count - 1) * gap + captionHeight;
  const cardX = (STRIP_WIDTH - cardWidth) / 2;
  const cardY = (STRIP_HEIGHT - cardHeight) / 2;

  drawWhiteCard(ctx, cardX, cardY, cardWidth, cardHeight);

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = '600 13px "Source Code Pro", monospace';
  ctx.fillText("WEDDING MEMORIES", STRIP_WIDTH / 2, cardY + 22);
  ctx.restore();

  images.slice(0, count).forEach((image, index) => {
    drawCover(
      ctx,
      image.image,
      image.width,
      image.height,
      cardX + (cardWidth - photoWidth) / 2,
      cardY + padding + 14 + index * (photoHeight + gap),
      photoWidth,
      photoHeight,
    );
  });

  drawCaption(ctx, STRIP_WIDTH / 2, cardY + cardHeight - 44);
};

const drawCard4 = (ctx: CanvasRenderingContext2D, images: LoadedImage[]) => {
  const cardWidth = 840;
  const cardHeight = 1110;
  const cardX = (STRIP_WIDTH - cardWidth) / 2;
  const cardY = (STRIP_HEIGHT - cardHeight) / 2;
  const photoWidth = 380;
  const photoHeight = 460;
  const gap = 24;
  const startX = cardX + (cardWidth - photoWidth * 2 - gap) / 2;
  const startY = cardY + 64;

  drawWhiteCard(ctx, cardX, cardY, cardWidth, cardHeight);

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = '600 14px "Source Code Pro", monospace';
  ctx.fillText("PHOTOBOOTH CARD", STRIP_WIDTH / 2, cardY + 30);
  ctx.restore();

  images.slice(0, 4).forEach((image, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    drawCover(
      ctx,
      image.image,
      image.width,
      image.height,
      startX + column * (photoWidth + gap),
      startY + row * (photoHeight + gap),
      photoWidth,
      photoHeight,
    );
  });

  drawCaption(ctx, STRIP_WIDTH / 2, cardY + cardHeight - 108);
};

const drawPolaroid = (ctx: CanvasRenderingContext2D, images: LoadedImage[]) => {
  drawPage(ctx);

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = '500 42px "Playfair Display", Georgia, serif';
  ctx.fillText("AIDIT  &  ATHIRAH", STRIP_WIDTH / 2, 120);
  ctx.fillStyle = GOLD;
  ctx.font = '600 16px "Source Code Pro", monospace';
  ctx.fillText("WEDDING MEMORIES · 24 · 12 · 2026", STRIP_WIDTH / 2, 152);
  ctx.restore();

  const cards = [
    { x: 168, y: 230, angle: -0.12 },
    { x: 402, y: 330, angle: 0.1 },
    { x: 286, y: 540, angle: -0.03 },
  ];
  const cardWidth = 350;
  const cardHeight = 430;
  const photoSize = 310;

  images.slice(0, 3).forEach((image, index) => {
    const card = cards[index];
    ctx.save();
    ctx.translate(card.x + cardWidth / 2, card.y + cardHeight / 2);
    ctx.rotate(card.angle);
    ctx.shadowColor = "rgba(30, 41, 59, 0.24)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#ffffff";
    roundedRect(ctx, -cardWidth / 2, -cardHeight / 2, cardWidth, cardHeight, 6);
    ctx.fill();
    ctx.shadowColor = "transparent";

    drawCover(
      ctx,
      image.image,
      image.width,
      image.height,
      -photoSize / 2,
      -cardHeight / 2 + 20,
      photoSize,
      photoSize,
    );

    ctx.fillStyle = MUTED;
    ctx.font = 'italic 25px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = "center";
    ctx.fillText(["our moment", "with love", "24.12.26"][index], 0, cardHeight / 2 - 30);
    ctx.restore();
  });
};

const drawFilm = (ctx: CanvasRenderingContext2D, images: LoadedImage[]) => {
  const cardWidth = 410;
  const cardHeight = 1210;
  const cardX = (STRIP_WIDTH - cardWidth) / 2;
  const cardY = (STRIP_HEIGHT - cardHeight) / 2;
  const photoWidth = 250;
  const photoHeight = 255;
  const gap = 14;
  const startX = cardX + (cardWidth - photoWidth) / 2;
  const startY = cardY + 52;

  ctx.save();
  ctx.shadowColor = "rgba(30, 41, 59, 0.24)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#242832";
  roundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 14);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "rgba(216, 197, 162, 0.6)";
  ctx.lineWidth = 2;
  roundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 14);
  ctx.stroke();
  ctx.restore();

  // Sprocket holes.
  ctx.fillStyle = "rgba(250, 247, 240, 0.8)";
  for (let y = cardY + 28; y < cardY + cardHeight - 28; y += 38) {
    roundedRect(ctx, cardX + 12, y, 14, 18, 3);
    ctx.fill();
    roundedRect(ctx, cardX + cardWidth - 26, y, 14, 18, 3);
    ctx.fill();
  }

  images.slice(0, 4).forEach((image, index) => {
    drawCover(
      ctx,
      image.image,
      image.width,
      image.height,
      startX,
      startY + index * (photoHeight + gap),
      photoWidth,
      photoHeight,
    );
  });

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f7f3ed";
  ctx.font = '500 23px "Playfair Display", Georgia, serif';
  ctx.fillText("AIDIT  &  ATHIRAH", STRIP_WIDTH / 2, cardY + cardHeight - 54);
  ctx.fillStyle = GOLD_SOFT;
  ctx.font = '500 13px "Source Code Pro", monospace';
  ctx.fillText("24 · 12 · 2026", STRIP_WIDTH / 2, cardY + cardHeight - 28);
  ctx.restore();
};

const drawGrid6 = (ctx: CanvasRenderingContext2D, images: LoadedImage[]) => {
  const cardWidth = 880;
  const cardHeight = 930;
  const cardX = (STRIP_WIDTH - cardWidth) / 2;
  const cardY = (STRIP_HEIGHT - cardHeight) / 2;
  const photoWidth = 260;
  const photoHeight = 325;
  const gap = 20;
  const columns = 3;
  const rows = 2;
  const gridWidth = columns * photoWidth + (columns - 1) * gap;
  const gridHeight = rows * photoHeight + (rows - 1) * gap;
  const startX = cardX + (cardWidth - gridWidth) / 2;
  const startY = cardY + 62;

  drawWhiteCard(ctx, cardX, cardY, cardWidth, cardHeight);

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = '600 14px "Source Code Pro", monospace';
  ctx.fillText("WEDDING MEMORIES", STRIP_WIDTH / 2, cardY + 32);
  ctx.restore();

  images.slice(0, 6).forEach((image, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    drawCover(
      ctx,
      image.image,
      image.width,
      image.height,
      startX + column * (photoWidth + gap),
      startY + row * (photoHeight + gap),
      photoWidth,
      photoHeight,
    );
  });

  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = '500 22px "Playfair Display", Georgia, serif';
  ctx.fillText("AIDIT  &  ATHIRAH", STRIP_WIDTH / 2, cardY + cardHeight - 58);
  ctx.fillStyle = GOLD;
  ctx.font = '500 13px "Source Code Pro", monospace';
  ctx.fillText("24 · 12 · 2026", STRIP_WIDTH / 2, cardY + cardHeight - 34);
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

export async function renderPhotoStrip(
  blobs: Blob[],
  layoutId: StripLayoutId,
): Promise<Blob> {
  if (blobs.length === 0) {
    throw new Error("Pilih sekurang-kurangnya satu gambar.");
  }

  const layout = STRIP_LAYOUTS.find((item) => item.id === layoutId) ?? STRIP_LAYOUTS[0];
  const filled = Array.from({ length: layout.slots }, (_, index) => blobs[index % blobs.length]);
  const loaded = await Promise.all(filled.map(loadImage));

  try {
    const canvas = document.createElement("canvas");
    canvas.width = STRIP_WIDTH;
    canvas.height = STRIP_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas tidak disokong pada peranti ini.");

    drawPage(ctx);

    switch (layout.id) {
      case "strip-3":
        drawStrip(ctx, loaded, 3);
        break;
      case "strip-4":
        drawStrip(ctx, loaded, 4);
        break;
      case "card-4":
        drawCard4(ctx, loaded);
        break;
      case "polaroid-3":
        drawPolaroid(ctx, loaded);
        break;
      case "film-4":
        drawFilm(ctx, loaded);
        break;
      case "grid-6":
      default:
        drawGrid6(ctx, loaded);
        break;
    }

    return await canvasToJpeg(canvas);
  } finally {
    loaded.forEach((item) => item.cleanup());
  }
}

export function stripLayoutForMode(mode: "strip-3" | "card-4" | "pose-4"): StripLayoutId {
  if (mode === "card-4") return "card-4";
  if (mode === "pose-4") return "strip-4";
  return "strip-3";
}
