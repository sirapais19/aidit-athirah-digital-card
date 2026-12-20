export type PhotoBox = {
  /** Normalized 0..1 coordinates relative to the 1080x1350 (4:5) template canvas */
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  arch?: boolean;
};

export type PhotoTemplate = {
  id: string;
  name: string;
  subtitle: string;
  accent: string;
  kind: "builtin" | "custom";
  photoBox: PhotoBox;
  frameUrl?: string;
  drawOverlay?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  /** Multi-photo collage layouts */
  collage?: "polaroid-stack";
  minPhotos?: number;
  maxPhotos?: number;
};

export const TEMPLATE_WIDTH = 1080;
export const TEMPLATE_HEIGHT = 1350;

export function addPhotoBoxPath(
  ctx: CanvasRenderingContext2D,
  box: PhotoBox,
  w: number,
  h: number,
) {
  const bx = box.x * w;
  const by = box.y * h;
  const bw = box.w * w;
  const bh = box.h * h;

  if (box.arch) {
    const r = bw / 2;
    ctx.moveTo(bx, by + bh);
    ctx.lineTo(bx, by + r);
    ctx.arc(bx + r, by + r, r, Math.PI, 0, false);
    ctx.lineTo(bx + bw, by + bh);
    ctx.closePath();
    return;
  }

  const r = Math.min(box.radius ?? 0, bw / 2, bh / 2);
  if (r <= 0) {
    ctx.rect(bx, by, bw, bh);
    return;
  }

  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + bw - r, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  ctx.lineTo(bx + bw, by + bh - r);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  ctx.lineTo(bx + r, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
}

export function fillOutsidePhotoBox(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  box: PhotoBox,
  fillStyle: string | CanvasGradient,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  addPhotoBoxPath(ctx, box, w, h);
  ctx.fillStyle = fillStyle;
  ctx.fill("evenodd");
  ctx.restore();
}

export function strokePhotoBox(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  box: PhotoBox,
  strokeStyle: string,
  lineWidth: number,
  inset = 0,
) {
  ctx.save();
  ctx.beginPath();
  const insetBox: PhotoBox = {
    x: box.x + inset / w,
    y: box.y + inset / h,
    w: box.w - (inset * 2) / w,
    h: box.h - (inset * 2) / h,
    radius: box.radius ? Math.max(0, box.radius - inset) : 0,
    arch: box.arch,
  };
  addPhotoBoxPath(ctx, insetBox, w, h);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
  ctx.restore();
}

export function drawCornerFlourish(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  flipX: number,
  flipY: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, size);
  ctx.lineTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(10, size * 0.65);
  ctx.quadraticCurveTo(10, 10, size * 0.65, 10);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawLeafSprig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;

  // Stem
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(22, -48, 56, -86);
  ctx.stroke();

  // Leaves
  const leaves = [
    { lx: 14, ly: -22, rot: -0.65, rx: 14, ry: 6 },
    { lx: 22, ly: -32, rot: 0.45, rx: 14, ry: 6 },
    { lx: 32, ly: -50, rot: -0.7, rx: 13, ry: 5.5 },
    { lx: 40, ly: -60, rot: 0.4, rx: 13, ry: 5.5 },
    { lx: 56, ly: -86, rot: -0.25, rx: 12, ry: 5 },
  ];
  for (const leaf of leaves) {
    ctx.save();
    ctx.translate(leaf.lx, leaf.ly);
    ctx.rotate(leaf.rot);
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.ellipse(0, 0, leaf.rx, leaf.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * ============================================================================
 * 10 BUILT-IN WEDDING TEMPLATES
 * ============================================================================
 */
export const BUILTIN_PHOTO_TEMPLATES: PhotoTemplate[] = [
  {
    id: "polaroid",
    name: "Classic Polaroid",
    subtitle: "Bingkai polaroid klasik",
    accent: "#f3eee3",
    kind: "builtin",
    photoBox: { x: 0.075, y: 0.065, w: 0.85, h: 0.72, radius: 6 },
    drawOverlay: (ctx, w, h) => {
      fillOutsidePhotoBox(ctx, w, h, { x: 0.075, y: 0.065, w: 0.85, h: 0.72, radius: 6 }, "#faf7f0");
      strokePhotoBox(ctx, w, h, { x: 0.075, y: 0.065, w: 0.85, h: 0.72, radius: 6 }, "rgba(114, 128, 156, 0.22)", 3);

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#334155";
      ctx.font = 'italic 600 54px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.875);

      ctx.fillStyle = "#72809c";
      ctx.font = '500 24px "Source Code Pro", monospace';
      ctx.fillText("24  ·  12  ·  2026", w / 2, h * 0.93);
      ctx.restore();
    },
  },
  {
    id: "dusty-arch",
    name: "Dusty Blue Arch",
    subtitle: "Gerbang biru lembut",
    accent: "#72809c",
    kind: "builtin",
    photoBox: { x: 0.09, y: 0.145, w: 0.82, h: 0.725, arch: true },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.09, y: 0.145, w: 0.82, h: 0.725, arch: true };
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#72809c");
      grad.addColorStop(1, "#5c6a87");
      fillOutsidePhotoBox(ctx, w, h, box, grad);
      strokePhotoBox(ctx, w, h, box, "#e5d1a7", 4, -10);

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#f9f7f1";
      ctx.font = '500 22px "Montserrat", sans-serif';
      ctx.fillText("WALIMATULURUS", w / 2, h * 0.065);
      ctx.fillStyle = "#e8d6b3";
      ctx.font = '600 42px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.108);

      ctx.fillStyle = "#f9f7f1";
      ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("24 Disember 2026  ·  Memories", w / 2, h * 0.935);
      ctx.restore();
    },
  },
  {
    id: "gold-crest",
    name: "Champagne Crest",
    subtitle: "Bingkai emas mewah",
    accent: "#c9a86a",
    kind: "builtin",
    photoBox: { x: 0.085, y: 0.12, w: 0.83, h: 0.73, radius: 14 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.085, y: 0.12, w: 0.83, h: 0.73, radius: 14 };
      fillOutsidePhotoBox(ctx, w, h, box, "#f9f6ee");
      strokePhotoBox(ctx, w, h, box, "#c9a86a", 4);
      strokePhotoBox(ctx, w, h, box, "rgba(201, 168, 106, 0.45)", 2, 12);

      // Outer border
      ctx.save();
      ctx.strokeStyle = "rgba(201, 168, 106, 0.55)";
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 28, w - 56, h - 56);
      ctx.restore();

      drawCornerFlourish(ctx, 44, 44, 48, 1, 1, "#b89352");
      drawCornerFlourish(ctx, w - 44, 44, 48, -1, 1, "#b89352");
      drawCornerFlourish(ctx, 44, h - 44, 48, 1, -1, "#b89352");
      drawCornerFlourish(ctx, w - 44, h - 44, 48, -1, -1, "#b89352");

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#9b7a3f";
      ctx.font = '600 40px "Playfair Display", Georgia, serif';
      ctx.fillText("A  &  A", w / 2, h * 0.08);

      ctx.fillStyle = "#475569";
      ctx.font = 'italic 36px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.905);
      ctx.fillStyle = "#9b7a3f";
      ctx.font = '500 20px "Montserrat", sans-serif';
      ctx.fillText("24 DISEMBER 2026", w / 2, h * 0.945);
      ctx.restore();
    },
  },
  {
    id: "boarding-pass",
    name: "Boarding Pass",
    subtitle: "Tema pas penerbangan",
    accent: "#24344d",
    kind: "builtin",
    photoBox: { x: 0.07, y: 0.165, w: 0.86, h: 0.655, radius: 16 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.07, y: 0.165, w: 0.86, h: 0.655, radius: 16 };
      fillOutsidePhotoBox(ctx, w, h, box, "#f4f1ea");

      // Top navy boarding header
      ctx.save();
      ctx.fillStyle = "#223047";
      ctx.fillRect(0, 0, w, h * 0.14);

      ctx.fillStyle = "#e6c78b";
      ctx.font = '600 20px "Source Code Pro", monospace';
      ctx.textAlign = "left";
      ctx.fillText("BOARDING PASS  ·  FLIGHT AA2026", 62, 68);

      ctx.fillStyle = "#ffffff";
      ctx.font = '700 44px "Playfair Display", Georgia, serif';
      ctx.fillText("AIDIT  ✈  ATHIRAH", 62, 132);

      // Dashed tear line
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(48, h * 0.855);
      ctx.lineTo(w - 48, h * 0.855);
      ctx.stroke();
      ctx.setLineDash([]);

      // Side notches
      ctx.fillStyle = "#223047";
      ctx.beginPath();
      ctx.arc(0, h * 0.855, 22, 0, Math.PI * 2);
      ctx.arc(w, h * 0.855, 22, 0, Math.PI * 2);
      ctx.fill();

      // Ticket footer metadata
      ctx.fillStyle = "#64748b";
      ctx.font = '500 18px "Source Code Pro", monospace';
      ctx.fillText("DATE", 68, h * 0.9);
      ctx.fillText("GATE", w * 0.44, h * 0.9);
      ctx.fillText("SEAT", w * 0.76, h * 0.9);

      ctx.fillStyle = "#1e293b";
      ctx.font = '700 26px "Montserrat", sans-serif';
      ctx.fillText("24 DEC 2026", 68, h * 0.94);
      ctx.fillText("FOREVER", w * 0.44, h * 0.94);
      ctx.fillText("VIP-01", w * 0.76, h * 0.94);
      ctx.restore();
    },
  },
  {
    id: "editorial",
    name: "Editorial Cover",
    subtitle: "Gaya majalah perkahwinan",
    accent: "#334155",
    kind: "builtin",
    photoBox: { x: 0, y: 0, w: 1, h: 1 },
    drawOverlay: (ctx, w, h) => {
      ctx.save();
      // Subtle top & bottom gradient scrims
      const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.25);
      topGrad.addColorStop(0, "rgba(15, 23, 42, 0.58)");
      topGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, w, h * 0.25);

      const botGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
      botGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
      botGrad.addColorStop(1, "rgba(15, 23, 42, 0.72)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      // Thin white editorial border
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.strokeRect(32, 32, w - 64, h - 64);

      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.font = '500 20px "Montserrat", sans-serif';
      ctx.fillText("SPECIAL EDITION  ·  24.12.2026", w / 2, 86);

      ctx.fillStyle = "#ffffff";
      ctx.font = '700 72px "Playfair Display", Georgia, serif';
      ctx.fillText("THE WEDDING", w / 2, 162);

      ctx.font = 'italic 48px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h - 108);
      ctx.fillStyle = "rgba(255,255,255,0.82)";
      ctx.font = '400 20px "Montserrat", sans-serif';
      ctx.fillText("SHARE YOUR MOMENTS", w / 2, h - 64);
      ctx.restore();
    },
  },
  {
    id: "film-strip",
    name: "Vintage Film",
    subtitle: "Filem 35mm retro",
    accent: "#1f1f1f",
    kind: "builtin",
    photoBox: { x: 0.11, y: 0.08, w: 0.78, h: 0.8, radius: 10 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.11, y: 0.08, w: 0.78, h: 0.8, radius: 10 };
      fillOutsidePhotoBox(ctx, w, h, box, "#18181b");

      // Sprocket holes on left and right
      ctx.save();
      ctx.fillStyle = "#faf7f0";
      const holeW = 36;
      const holeH = 54;
      const step = 96;
      for (let y = 52; y < h - 60; y += step) {
        // Left hole
        ctx.beginPath();
        addPhotoBoxPath(
          ctx,
          { x: 34 / w, y: y / h, w: holeW / w, h: holeH / h, radius: 8 },
          w,
          h,
        );
        ctx.fill();
        // Right hole
        ctx.beginPath();
        addPhotoBoxPath(
          ctx,
          { x: (w - 34 - holeW) / w, y: y / h, w: holeW / w, h: holeH / h, radius: 8 },
          w,
          h,
        );
        ctx.fill();
      }

      ctx.fillStyle = "#f59e0b";
      ctx.font = '700 24px "Source Code Pro", monospace';
      ctx.textAlign = "left";
      ctx.fillText("KODAK 400  ·  A&A", w * 0.11, h * 0.94);

      ctx.textAlign = "right";
      ctx.fillStyle = "#fb923c";
      ctx.fillText("'26 12 24", w * 0.89, h * 0.94);
      ctx.restore();
    },
  },
  {
    id: "botanical",
    name: "Botanical Sage",
    subtitle: "Daun zaitun & krim",
    accent: "#7c8c74",
    kind: "builtin",
    photoBox: { x: 0.08, y: 0.09, w: 0.84, h: 0.75, radius: 18 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.08, y: 0.09, w: 0.84, h: 0.75, radius: 18 };
      fillOutsidePhotoBox(ctx, w, h, box, "#f4f5ef");
      strokePhotoBox(ctx, w, h, box, "#8b9b82", 3);

      drawLeafSprig(ctx, 36, 175, 0.25, 1.35, "#6b7d63");
      drawLeafSprig(ctx, w - 36, h - 195, -2.85, 1.35, "#6b7d63");

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#4b5a44";
      ctx.font = 'italic 48px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.905);
      ctx.fillStyle = "#76876d";
      ctx.font = '500 20px "Montserrat", sans-serif';
      ctx.fillText("24 DISEMBER 2026", w / 2, h * 0.948);
      ctx.restore();
    },
  },
  {
    id: "postage-stamp",
    name: "Romantic Stamp",
    subtitle: "Setem pos kenangan",
    accent: "#b56767",
    kind: "builtin",
    photoBox: { x: 0.09, y: 0.085, w: 0.82, h: 0.73, radius: 6 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.09, y: 0.085, w: 0.82, h: 0.73, radius: 6 };
      fillOutsidePhotoBox(ctx, w, h, box, "#fbf8f1");
      strokePhotoBox(ctx, w, h, box, "rgba(181, 103, 103, 0.35)", 2.5);

      // Perforated stamp outer edge
      ctx.save();
      ctx.fillStyle = "#d9d2c3";
      const r = 13;
      const gap = 42;
      for (let x = 24; x <= w - 24; x += gap) {
        ctx.beginPath();
        ctx.arc(x, 0, r, 0, Math.PI * 2);
        ctx.arc(x, h, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let y = 24; y <= h - 24; y += gap) {
        ctx.beginPath();
        ctx.arc(0, y, r, 0, Math.PI * 2);
        ctx.arc(w, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Postmark circular seal
      ctx.translate(w - 165, h - 135);
      ctx.rotate(-0.18);
      ctx.strokeStyle = "rgba(181, 103, 103, 0.78)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(181, 103, 103, 0.85)";
      ctx.textAlign = "center";
      ctx.font = '700 16px "Source Code Pro", monospace';
      ctx.fillText("24 DIS 2026", 0, -6);
      ctx.fillText("AIRMAIL", 0, 18);
      ctx.restore();

      ctx.save();
      ctx.textAlign = "left";
      ctx.fillStyle = "#475569";
      ctx.font = 'italic 44px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w * 0.095, h * 0.895);
      ctx.fillStyle = "#94a3b8";
      ctx.font = '500 20px "Source Code Pro", monospace';
      ctx.fillText("KENANGAN ABADI", w * 0.095, h * 0.935);
      ctx.restore();
    },
  },
  {
    id: "minimal-glass",
    name: "Minimalist Glass",
    subtitle: "Kapsyen kaca moden",
    accent: "#cbd5e1",
    kind: "builtin",
    photoBox: { x: 0, y: 0, w: 1, h: 1 },
    drawOverlay: (ctx, w, h) => {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 26, w - 52, h - 52);

      // Frosted bottom pill
      const pillW = w * 0.72;
      const pillH = 112;
      const pillX = (w - pillW) / 2;
      const pillY = h - 154;

      ctx.beginPath();
      addPhotoBoxPath(
        ctx,
        { x: pillX / w, y: pillY / h, w: pillW / w, h: pillH / h, radius: 56 },
        w,
        h,
      );
      ctx.fillStyle = "rgba(249, 247, 241, 0.86)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#334155";
      ctx.font = '600 34px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, pillY + 52);
      ctx.fillStyle = "#64748b";
      ctx.font = '500 18px "Montserrat", sans-serif';
      ctx.fillText("24 DISEMBER 2026", w / 2, pillY + 86);
      ctx.restore();
    },
  },
  {
    id: "midnight-gold",
    name: "Midnight Gold",
    subtitle: "Malam biru & emas",
    accent: "#1e293b",
    kind: "builtin",
    photoBox: { x: 0.08, y: 0.1, w: 0.84, h: 0.74, radius: 12 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.08, y: 0.1, w: 0.84, h: 0.74, radius: 12 };
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#172033");
      grad.addColorStop(1, "#24324d");
      fillOutsidePhotoBox(ctx, w, h, box, grad);
      strokePhotoBox(ctx, w, h, box, "#d4b375", 3.5);

      ctx.save();
      ctx.strokeStyle = "rgba(212, 179, 117, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      ctx.textAlign = "center";
      ctx.fillStyle = "#e8cf9b";
      ctx.font = '500 20px "Montserrat", sans-serif';
      ctx.fillText("THE WEDDING CELEBRATION", w / 2, h * 0.062);

      ctx.fillStyle = "#f8e7c0";
      ctx.font = '600 44px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.905);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = '400 20px "Source Code Pro", monospace';
      ctx.fillText("24 · 12 · 2026", w / 2, h * 0.946);
      ctx.restore();
    },
  },
];

/**
 * ============================================================================
 * TEMPLATE KHAS ANDA (CUSTOM PNG OVERLAYS)
 * ============================================================================
 * Letakkan gambar PNG bingkai lutsinar (transparent PNG, saiz disyorkan 1080x1350)
 * di dalam folder `public/templates/` dan daftarkan di bawah ini.
 *
 * Contoh:
 * {
 *   id: "custom-1",
 *   name: "Rekaan Khas 1",
 *   subtitle: "Template sendiri",
 *   accent: "#c9a86a",
 *   kind: "custom",
 *   frameUrl: "/templates/custom-1.png",
 *   photoBox: { x: 0, y: 0, w: 1, h: 1 },
 * }
 */
export const CUSTOM_PHOTO_TEMPLATES: PhotoTemplate[] = [];

export const ALL_PHOTO_TEMPLATES: PhotoTemplate[] = [
  ...BUILTIN_PHOTO_TEMPLATES,
  ...CUSTOM_PHOTO_TEMPLATES,
];

export function getPhotoTemplateById(id: string | null | undefined): PhotoTemplate | null {
  if (!id || id === "none") return null;
  return ALL_PHOTO_TEMPLATES.find((template) => template.id === id) ?? null;
}
