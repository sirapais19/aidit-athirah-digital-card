import {
  addPhotoBoxPath,
  drawCornerFlourish,
  drawLeafSprig,
  fillOutsidePhotoBox,
  strokePhotoBox,
  type PhotoBox,
} from "@/data/photoTemplates";

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export type StoryTemplate = {
  id: string;
  name: string;
  subtitle: string;
  accent: string;
  photoBox: PhotoBox;
  drawOverlay: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
};

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  spacing: number,
) {
  const chars = Array.from(text);
  const widths = chars.map((char) => ctx.measureText(char).width);
  const total =
    widths.reduce((sum, width) => sum + width, 0) + spacing * Math.max(0, chars.length - 1);

  ctx.save();
  ctx.textAlign = "left";
  let cursor = centerX - total / 2;
  chars.forEach((char, index) => {
    ctx.fillText(char, cursor, y);
    cursor += widths[index] + spacing;
  });
  ctx.restore();
}

function drawSpacedTextLeft(
  ctx: CanvasRenderingContext2D,
  text: string,
  startX: number,
  y: number,
  spacing: number,
) {
  const chars = Array.from(text);
  ctx.save();
  ctx.textAlign = "left";
  let cursor = startX;
  chars.forEach((char) => {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + spacing;
  });
  ctx.restore();
}

function drawLineLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(length * 0.3, -width, length * 0.72, -width, length, 0);
  ctx.bezierCurveTo(length * 0.72, width, length * 0.3, width, 0, 0);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(length * 0.84, 0);
  ctx.stroke();
  ctx.restore();
}

function drawBerry(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const STORY_TEMPLATES: StoryTemplate[] = [
  {
    id: "cream-editorial",
    name: "Cream Editorial",
    subtitle: "Kulit majalah klasik",
    accent: "#c9a86a",
    photoBox: { x: 0, y: 0, w: 1, h: 1 },
    drawOverlay: (ctx, w, h) => {
      const top = ctx.createLinearGradient(0, 0, 0, h * 0.26);
      top.addColorStop(0, "rgba(28, 22, 16, 0.5)");
      top.addColorStop(1, "rgba(28, 22, 16, 0)");
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, w, h * 0.26);

      const bottom = ctx.createLinearGradient(0, h * 0.58, 0, h);
      bottom.addColorStop(0, "rgba(20, 15, 10, 0)");
      bottom.addColorStop(1, "rgba(20, 15, 10, 0.82)");
      ctx.fillStyle = bottom;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 3;
      ctx.strokeRect(38, 38, w - 76, h - 76);

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
      ctx.font = '500 24px "Montserrat", sans-serif';
      ctx.fillText("THE WEDDING OF", w / 2, h * 0.078);

      ctx.fillStyle = "#ffffff";
      ctx.font = '700 80px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit  &  Athirah", w / 2, h * 0.132);

      ctx.fillStyle = "#f6e7c8";
      ctx.font = 'italic 58px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("24 Disember 2026", w / 2, h * 0.865);

      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.font = '500 21px "Source Code Pro", monospace';
      ctx.fillText("OUR WEDDING DAY  ·  AA241226", w / 2, h * 0.922);
      ctx.restore();
    },
  },
  {
    id: "botanical-frame",
    name: "Botanical Frame",
    subtitle: "Frame daun putih klasik",
    accent: "#f8f6f0",
    photoBox: { x: 0, y: 0, w: 1, h: 1 },
    drawOverlay: (ctx, w, h) => {
      const lineColor = "rgba(255, 255, 255, 0.94)";
      const frameLeft = 66;
      const frameRight = w - 66;
      const frameTop = 168;
      const frameBottom = h - 300;

      // Thin full-bleed frame
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 4;
      ctx.strokeRect(frameLeft, frameTop, frameRight - frameLeft, frameBottom - frameTop);

      // Top title
      ctx.fillStyle = "#ffffff";
      ctx.font = '500 38px "Cormorant Garamond", Georgia, serif';
      drawSpacedText(ctx, "THE CEREMONY OF", w / 2, 114, 11);

      // Date inside frame, bottom left
      ctx.font = '500 40px "Cormorant Garamond", Georgia, serif';
      drawSpacedTextLeft(ctx, "24.12.2026", frameLeft + 34, frameBottom - 36, 9);

      // Botanical line-art vine: top left
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(38, -14);
      ctx.bezierCurveTo(20, 170, 152, 246, 96, 548);
      ctx.stroke();

      drawLineLeaf(ctx, 50, 108, 108, 32, -0.72, lineColor);
      drawLineLeaf(ctx, 92, 210, 104, 30, 0.42, lineColor);
      drawLineLeaf(ctx, 62, 292, 96, 28, 1.05, lineColor);
      drawLineLeaf(ctx, 124, 352, 92, 27, -0.18, lineColor);
      drawLineLeaf(ctx, 86, 430, 88, 25, 1.32, lineColor);
      drawLineLeaf(ctx, 116, 512, 74, 21, -0.52, lineColor);
      drawBerry(ctx, 126, 134, 7, lineColor);
      drawBerry(ctx, 150, 170, 5, lineColor);
      drawBerry(ctx, 112, 190, 4.5, lineColor);

      // Botanical line-art vine: bottom right
      ctx.beginPath();
      ctx.moveTo(w - 42, h + 10);
      ctx.bezierCurveTo(w - 12, h - 210, w - 158, h - 330, w - 102, h - 650);
      ctx.stroke();

      drawLineLeaf(ctx, w - 70, h - 118, 108, 32, -2.32, lineColor);
      drawLineLeaf(ctx, w - 108, h - 226, 106, 30, 2.62, lineColor);
      drawLineLeaf(ctx, w - 76, h - 320, 100, 28, -1.96, lineColor);
      drawLineLeaf(ctx, w - 134, h - 392, 96, 27, 2.95, lineColor);
      drawLineLeaf(ctx, w - 98, h - 478, 90, 25, -1.66, lineColor);
      drawLineLeaf(ctx, w - 136, h - 558, 82, 23, 3.08, lineColor);
      drawLineLeaf(ctx, w - 112, h - 636, 70, 20, -1.28, lineColor);
      drawBerry(ctx, w - 132, h - 150, 7, lineColor);
      drawBerry(ctx, w - 160, h - 188, 5, lineColor);
      drawBerry(ctx, w - 120, h - 210, 4.5, lineColor);

      // Couple monogram with their names in small vertical script
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = '500 162px "Playfair Display", Georgia, serif';
      ctx.fillText("AA", w / 2, h - 92);

      ctx.font = 'italic 54px "Cormorant Garamond", Georgia, serif';
      ctx.save();
      ctx.translate(w / 2 - 165, h - 138);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText("Athirah", 0, 0);
      ctx.restore();
      ctx.save();
      ctx.translate(w / 2 + 176, h - 138);
      ctx.rotate(Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText("Aidit", 0, 0);
      ctx.restore();
      ctx.restore();
    },
  },
  {
    id: "dusty-arch",
    name: "Dusty Blue Arch",
    subtitle: "Gerbang biru lembut",
    accent: "#72809c",
    photoBox: { x: 0.09, y: 0.16, w: 0.82, h: 0.61, arch: true },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.09, y: 0.16, w: 0.82, h: 0.61, arch: true };
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#72809c");
      grad.addColorStop(1, "#52607c");
      fillOutsidePhotoBox(ctx, w, h, box, grad);
      strokePhotoBox(ctx, w, h, box, "#e5d1a7", 6, -16);

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#f9f7f1";
      ctx.font = '500 25px "Montserrat", sans-serif';
      ctx.fillText("WALIMATULURUS", w / 2, h * 0.072);
      ctx.fillStyle = "#e8d6b3";
      ctx.font = '600 62px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.12);

      ctx.fillStyle = "#f9f7f1";
      ctx.font = 'italic 46px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("24 Disember 2026", w / 2, h * 0.88);
      ctx.restore();
    },
  },
  {
    id: "midnight-gold",
    name: "Midnight Gold",
    subtitle: "Malam biru & emas",
    accent: "#1e293b",
    photoBox: { x: 0.08, y: 0.145, w: 0.84, h: 0.59, radius: 20 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.08, y: 0.145, w: 0.84, h: 0.59, radius: 20 };
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#141d30");
      grad.addColorStop(1, "#273651");
      fillOutsidePhotoBox(ctx, w, h, box, grad);
      strokePhotoBox(ctx, w, h, box, "#d4b375", 5);
      strokePhotoBox(ctx, w, h, box, "rgba(212, 179, 117, 0.45)", 2, 15);

      ctx.save();
      ctx.strokeStyle = "rgba(212, 179, 117, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(34, 34, w - 68, h - 68);

      drawCornerFlourish(ctx, 52, 52, 52, 1, 1, "#b89352");
      drawCornerFlourish(ctx, w - 52, 52, 52, -1, 1, "#b89352");
      drawCornerFlourish(ctx, 52, h - 52, 52, 1, -1, "#b89352");
      drawCornerFlourish(ctx, w - 52, h - 52, 52, -1, -1, "#b89352");

      ctx.textAlign = "center";
      ctx.fillStyle = "#e8cf9b";
      ctx.font = '500 24px "Montserrat", sans-serif';
      ctx.fillText("THE WEDDING CELEBRATION", w / 2, h * 0.058);
      ctx.fillStyle = "#f8e7c0";
      ctx.font = '600 62px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.105);

      ctx.fillStyle = "#f8e7c0";
      ctx.font = '600 54px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.84);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = '400 25px "Source Code Pro", monospace';
      ctx.fillText("24 · 12 · 2026", w / 2, h * 0.895);
      ctx.restore();
    },
  },
  {
    id: "polaroid-story",
    name: "Polaroid Story",
    subtitle: "Bingkai polaroid manis",
    accent: "#f3eee3",
    photoBox: { x: 0.115, y: 0.16, w: 0.77, h: 0.56, radius: 8 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.115, y: 0.16, w: 0.77, h: 0.56, radius: 8 };
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#fbf7ee");
      grad.addColorStop(1, "#ece2cf");
      fillOutsidePhotoBox(ctx, w, h, box, grad);

      ctx.save();
      ctx.shadowColor = "rgba(62, 52, 38, 0.22)";
      ctx.shadowBlur = 34;
      ctx.shadowOffsetY = 14;
      strokePhotoBox(ctx, w, h, box, "#ffffff", 44);
      ctx.restore();
      strokePhotoBox(ctx, w, h, box, "rgba(183, 156, 114, 0.25)", 3);

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#334155";
      ctx.font = 'italic 600 64px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.81);

      ctx.fillStyle = "#72809c";
      ctx.font = '500 26px "Source Code Pro", monospace';
      ctx.fillText("24 · 12 · 2026", w / 2, h * 0.865);

      ctx.fillStyle = "#9b8b72";
      ctx.font = 'italic 34px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("our sweetest memory", w / 2, h * 0.925);
      ctx.restore();
    },
  },
  {
    id: "botanical-sage",
    name: "Botanical Sage",
    subtitle: "Daun sage & krim",
    accent: "#7c8c74",
    photoBox: { x: 0.08, y: 0.14, w: 0.84, h: 0.6, radius: 28 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.08, y: 0.14, w: 0.84, h: 0.6, radius: 28 };
      fillOutsidePhotoBox(ctx, w, h, box, "#f4f5ef");
      strokePhotoBox(ctx, w, h, box, "#8b9b82", 4);

      drawLeafSprig(ctx, 42, 270, 0.25, 1.7, "#6b7d63");
      drawLeafSprig(ctx, w - 42, h - 340, -2.85, 1.7, "#6b7d63");

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#4b5a44";
      ctx.font = 'italic 62px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, h * 0.83);

      ctx.fillStyle = "#76876d";
      ctx.font = '500 25px "Montserrat", sans-serif';
      ctx.fillText("24 DISEMBER 2026", w / 2, h * 0.885);
      ctx.fillStyle = "#8b9b82";
      ctx.font = 'italic 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("with love & gratitude", w / 2, h * 0.935);
      ctx.restore();
    },
  },
  {
    id: "film-story",
    name: "Vintage Film",
    subtitle: "Filem 35mm retro",
    accent: "#1f1f1f",
    photoBox: { x: 0.1, y: 0.145, w: 0.8, h: 0.58, radius: 10 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.1, y: 0.145, w: 0.8, h: 0.58, radius: 10 };
      fillOutsidePhotoBox(ctx, w, h, box, "#18181b");
      strokePhotoBox(ctx, w, h, box, "#2d2d31", 4);

      ctx.save();
      ctx.fillStyle = "#faf7f0";
      const holeW = 40;
      const holeH = 62;
      const step = 112;
      for (let y = 62; y < h - 70; y += step) {
        ctx.beginPath();
        addPhotoBoxPath(
          ctx,
          { x: 32 / w, y: y / h, w: holeW / w, h: holeH / h, radius: 10 },
          w,
          h,
        );
        ctx.fill();
        ctx.beginPath();
        addPhotoBoxPath(
          ctx,
          { x: (w - 32 - holeW) / w, y: y / h, w: holeW / w, h: holeH / h, radius: 10 },
          w,
          h,
        );
        ctx.fill();
      }

      ctx.fillStyle = "#f59e0b";
      ctx.font = '700 30px "Source Code Pro", monospace';
      ctx.textAlign = "left";
      ctx.fillText("KODAK 400  ·  A&A", w * 0.1, h * 0.83);

      ctx.textAlign = "right";
      ctx.fillStyle = "#fb923c";
      ctx.fillText("'26 12 24", w * 0.9, h * 0.83);

      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(250, 247, 240, 0.8)";
      ctx.font = '500 24px "Montserrat", sans-serif';
      ctx.fillText("OUR WEDDING FILM", w / 2, h * 0.9);
      ctx.fillStyle = "rgba(250, 247, 240, 0.45)";
      ctx.font = '400 21px "Source Code Pro", monospace';
      ctx.fillText("AIDIT & ATHIRAH  ·  24 DIS 2026", w / 2, h * 0.942);
      ctx.restore();
    },
  },
  {
    id: "minimal-glass",
    name: "Minimal Glass",
    subtitle: "Kapsyen kaca moden",
    accent: "#cbd5e1",
    photoBox: { x: 0, y: 0, w: 1, h: 1 },
    drawOverlay: (ctx, w, h) => {
      ctx.save();
      const bottom = ctx.createLinearGradient(0, h * 0.68, 0, h);
      bottom.addColorStop(0, "rgba(15, 23, 42, 0)");
      bottom.addColorStop(1, "rgba(15, 23, 42, 0.55)");
      ctx.fillStyle = bottom;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 3;
      ctx.strokeRect(34, 34, w - 68, h - 68);

      const pillW = w * 0.74;
      const pillH = 168;
      const pillX = (w - pillW) / 2;
      const pillY = h * 0.79;

      ctx.beginPath();
      addPhotoBoxPath(
        ctx,
        { x: pillX / w, y: pillY / h, w: pillW / w, h: pillH / h, radius: 84 },
        w,
        h,
      );
      ctx.fillStyle = "rgba(249, 247, 241, 0.88)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#334155";
      ctx.font = '600 48px "Playfair Display", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w / 2, pillY + 72);
      ctx.fillStyle = "#64748b";
      ctx.font = '500 23px "Montserrat", sans-serif';
      ctx.fillText("24 DISEMBER 2026", w / 2, pillY + 122);
      ctx.restore();
    },
  },
  {
    id: "rose-stamp",
    name: "Rose Stamp",
    subtitle: "Setem cinta bloom",
    accent: "#b56767",
    photoBox: { x: 0.1, y: 0.145, w: 0.8, h: 0.58, radius: 10 },
    drawOverlay: (ctx, w, h) => {
      const box: PhotoBox = { x: 0.1, y: 0.145, w: 0.8, h: 0.58, radius: 10 };
      fillOutsidePhotoBox(ctx, w, h, box, "#fbf3f1");
      strokePhotoBox(ctx, w, h, box, "rgba(181, 103, 103, 0.4)", 3);

      ctx.save();
      ctx.fillStyle = "#e8d2cc";
      const r = 18;
      const gap = 58;
      for (let x = 34; x <= w - 34; x += gap) {
        ctx.beginPath();
        ctx.arc(x, 0, r, 0, Math.PI * 2);
        ctx.arc(x, h, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let y = 34; y <= h - 34; y += gap) {
        ctx.beginPath();
        ctx.arc(0, y, r, 0, Math.PI * 2);
        ctx.arc(w, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(w - 205, h * 0.8);
      ctx.rotate(-0.16);
      ctx.strokeStyle = "rgba(181, 103, 103, 0.78)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 80, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(181, 103, 103, 0.85)";
      ctx.textAlign = "center";
      ctx.font = '700 21px "Source Code Pro", monospace';
      ctx.fillText("24 DIS 2026", 0, -6);
      ctx.fillText("WITH LOVE", 0, 24);
      ctx.restore();

      ctx.save();
      ctx.textAlign = "left";
      ctx.fillStyle = "#6b3f3f";
      ctx.font = 'italic 60px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("Aidit & Athirah", w * 0.1, h * 0.815);
      ctx.fillStyle = "#a86565";
      ctx.font = '500 24px "Source Code Pro", monospace';
      ctx.fillText("KENANGAN ABADI  ·  24 DIS 2026", w * 0.1, h * 0.87);
      ctx.fillStyle = "rgba(181, 103, 103, 0.6)";
      ctx.font = 'italic 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText("two hearts, one promise", w * 0.1, h * 0.925);
      ctx.restore();
    },
  },
];

export function getStoryTemplateById(id: string | null | undefined): StoryTemplate | null {
  if (!id) return null;
  return STORY_TEMPLATES.find((template) => template.id === id) ?? null;
}
