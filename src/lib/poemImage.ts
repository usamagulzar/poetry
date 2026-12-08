// Draws a poem as a shareable image on a <canvas>.
// Everything is drawn by hand (no libraries), so it works offline and the
// Nastaliq text stays crisp at full resolution.

export type Palette = {
  id: string;
  name: string;
  bg: string;
  bg2: string;
  ink: string;
  accent: string;
  muted: string;
};

export const PALETTES: Palette[] = [
  { id: 'ivory', name: 'عاج', bg: '#f7f3ea', bg2: '#ece4d3', ink: '#231f1a', accent: '#9a4a2c', muted: '#8a8172' },
  { id: 'white', name: 'سفید', bg: '#ffffff', bg2: '#f1f1ef', ink: '#151515', accent: '#151515', muted: '#7a7a7a' },
  { id: 'rose', name: 'گلاب', bg: '#f6e8e5', bg2: '#ecd3ce', ink: '#3a1e23', accent: '#a5465a', muted: '#94707a' },
  { id: 'sage', name: 'سبزہ', bg: '#e7ece3', bg2: '#d5ddcf', ink: '#1f2b25', accent: '#557455', muted: '#6f7d72' },
  { id: 'sky', name: 'آسمانی', bg: '#e7eef6', bg2: '#d3dfec', ink: '#18283a', accent: '#36659a', muted: '#6a7d92' },
  { id: 'night', name: 'رات', bg: '#121212', bg2: '#202020', ink: '#eee8de', accent: '#d9a06a', muted: '#8f887e' },
  { id: 'indigo', name: 'نیلم', bg: '#1b2340', bg2: '#27315a', ink: '#f2ead8', accent: '#d6b26c', muted: '#9aa0b8' },
  { id: 'emerald', name: 'زمرد', bg: '#0f3a32', bg2: '#175045', ink: '#f3ecd9', accent: '#d8b46a', muted: '#94b0a6' },
  { id: 'maroon', name: 'عنابی', bg: '#4a1520', bg2: '#62202d', ink: '#f6e9dc', accent: '#e3b27a', muted: '#c49a9f' },
  { id: 'sand', name: 'ریت', bg: '#e9dcc6', bg2: '#dcc9a8', ink: '#2e2418', accent: '#7c4f22', muted: '#8a775c' },
];

export type Size = { id: string; name: string; w: number; h: number };
export const SIZES: Size[] = [
  { id: 'post', name: 'پوسٹ', w: 1080, h: 1350 },
  { id: 'square', name: 'مربع', w: 1080, h: 1080 },
  { id: 'story', name: 'سٹوری', w: 1080, h: 1920 },
];

type Box = { x: number; y: number; w: number; h: number };
export type Design = {
  id: string;
  name: string;
  /** Draws the background and returns the safe area for the text. */
  draw: (c: CanvasRenderingContext2D, w: number, h: number, p: Palette) => Box;
};

/* ───────── helpers ───────── */

const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

// Small seeded random, so textures look the same in preview and download.
const seeded = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const fill = (c: CanvasRenderingContext2D, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
};

const vignette = (c: CanvasRenderingContext2D, w: number, h: number, color: string, strength: number) => {
  const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, alpha(color, 0));
  g.addColorStop(1, alpha(color, strength));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
};

const diamond = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r, y);
  c.closePath();
  c.fill();
};

const roundRect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};

const inset = (w: number, h: number, mx: number, my = mx): Box => ({ x: mx, y: my, w: w - mx * 2, h: h - my * 2 });

/* ───────── designs ───────── */

export const DESIGNS: Design[] = [
  {
    id: 'plain',
    name: 'سادہ',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg);
      vignette(c, w, h, p.ink, 0.06);
      return inset(w, h, w * 0.1, w * 0.1);
    },
  },
  {
    id: 'frame',
    name: 'حاشیہ',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg);
      const m = w * 0.045;
      c.strokeStyle = p.accent;
      c.lineWidth = 3;
      c.strokeRect(m, m, w - m * 2, h - m * 2);
      c.lineWidth = 1.2;
      c.strokeRect(m + 14, m + 14, w - (m + 14) * 2, h - (m + 14) * 2);
      c.fillStyle = p.accent;
      for (const [x, y] of [
        [m + 7, m + 7],
        [w - m - 7, m + 7],
        [m + 7, h - m - 7],
        [w - m - 7, h - m - 7],
      ])
        diamond(c, x, y, 11);
      // small diamonds in the middle of each side
      diamond(c, w / 2, m + 7, 8);
      diamond(c, w / 2, h - m - 7, 8);
      return inset(w, h, w * 0.13, w * 0.12);
    },
  },
  {
    id: 'arch',
    name: 'محراب',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg2);
      const m = w * 0.08;
      const left = m;
      const right = w - m;
      const bottom = h - m;
      const aw = right - left;
      const springY = m + aw * 0.55; // where the arch starts curving
      const apexY = m;
      const path = () => {
        c.beginPath();
        c.moveTo(left, bottom);
        c.lineTo(left, springY);
        c.bezierCurveTo(left, springY - aw * 0.32, w / 2 - aw * 0.08, apexY + aw * 0.12, w / 2, apexY);
        c.bezierCurveTo(w / 2 + aw * 0.08, apexY + aw * 0.12, right, springY - aw * 0.32, right, springY);
        c.lineTo(right, bottom);
        c.closePath();
      };
      path();
      c.fillStyle = p.bg;
      c.fill();
      c.strokeStyle = p.accent;
      c.lineWidth = 3;
      c.stroke();
      c.save();
      c.translate(w / 2, h / 2);
      c.scale(0.96, 0.975);
      c.translate(-w / 2, -h / 2);
      path();
      c.lineWidth = 1.2;
      c.strokeStyle = alpha(p.accent, 0.6);
      c.stroke();
      c.restore();
      c.fillStyle = p.accent;
      diamond(c, w / 2, apexY - 18, 9);
      return { x: left + aw * 0.1, y: apexY + aw * 0.3, w: aw * 0.8, h: bottom - (apexY + aw * 0.3) - aw * 0.08 };
    },
  },
  {
    id: 'girih',
    name: 'گرہ',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg2);
      const s = w / 9;
      c.strokeStyle = alpha(p.accent, 0.35);
      c.lineWidth = 1.5;
      for (let y = 0; y < h + s; y += s) {
        for (let x = 0; x < w + s; x += s) {
          const r = s * 0.42;
          for (const rot of [0, Math.PI / 4]) {
            c.save();
            c.translate(x, y);
            c.rotate(rot);
            c.strokeRect(-r * 0.71, -r * 0.71, r * 1.42, r * 1.42);
            c.restore();
          }
        }
      }
      const m = w * 0.08;
      roundRect(c, m, m, w - m * 2, h - m * 2, 28);
      c.fillStyle = p.bg;
      c.fill();
      c.strokeStyle = p.accent;
      c.lineWidth = 2;
      c.stroke();
      return inset(w, h, w * 0.14, w * 0.13);
    },
  },
  {
    id: 'dusk',
    name: 'شفق',
    draw: (c, w, h, p) => {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, p.bg);
      g.addColorStop(1, p.bg2);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      const glow = c.createRadialGradient(w * 0.78, h * 0.18, 0, w * 0.78, h * 0.18, w * 0.7);
      glow.addColorStop(0, alpha(p.accent, 0.22));
      glow.addColorStop(1, alpha(p.accent, 0));
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      return inset(w, h, w * 0.1, w * 0.1);
    },
  },
  {
    id: 'paper',
    name: 'کاغذ',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg);
      const rnd = seeded(7);
      for (let i = 0; i < 14000; i++) {
        c.fillStyle = alpha(rnd() > 0.5 ? p.ink : p.bg2, 0.025 + rnd() * 0.05);
        c.fillRect(rnd() * w, rnd() * h, 1.6, 1.6);
      }
      for (let i = 0; i < 40; i++) {
        c.strokeStyle = alpha(p.ink, 0.03);
        c.lineWidth = 1;
        c.beginPath();
        const y = rnd() * h;
        c.moveTo(0, y);
        c.lineTo(w, y + (rnd() - 0.5) * 40);
        c.stroke();
      }
      vignette(c, w, h, p.ink, 0.16);
      return inset(w, h, w * 0.1, w * 0.1);
    },
  },
  {
    id: 'vine',
    name: 'بیل',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg);
      const curl = (x: number, y: number, sx: number, sy: number) => {
        c.save();
        c.translate(x, y);
        c.scale(sx, sy);
        c.strokeStyle = p.accent;
        c.lineWidth = 2.2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(0, 230);
        c.bezierCurveTo(0, 90, 40, 20, 230, 0);
        c.stroke();
        c.lineWidth = 1.6;
        for (const [t, len] of [
          [0.25, 60],
          [0.5, 75],
          [0.75, 55],
        ]) {
          // little spirals along the stem
          const px = 230 * t * t * 0.9 + 4;
          const py = 230 * (1 - t) * (1 - t) + 6;
          c.beginPath();
          c.moveTo(px, py);
          c.quadraticCurveTo(px + len * 0.6, py + len * 0.1, px + len * 0.55, py + len * 0.55);
          c.quadraticCurveTo(px + len * 0.3, py + len * 0.75, px + len * 0.2, py + len * 0.45);
          c.stroke();
          c.fillStyle = alpha(p.accent, 0.8);
          c.beginPath();
          c.ellipse(px - 8, py - 14, 13, 6, -0.8, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      };
      const m = w * 0.05;
      curl(m, m, 1, 1);
      curl(w - m, m, -1, 1);
      curl(m, h - m, 1, -1);
      curl(w - m, h - m, -1, -1);
      return inset(w, h, w * 0.14, w * 0.15);
    },
  },
  {
    id: 'moon',
    name: 'چاند',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg);
      const r = w * 0.36;
      const cx = w * 0.5;
      const cy = h * 0.5;
      c.fillStyle = alpha(p.accent, 0.1);
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = alpha(p.accent, 0.35);
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(cx, cy, r + 22, 0, Math.PI * 2);
      c.stroke();
      const rnd = seeded(11);
      c.fillStyle = alpha(p.accent, 0.6);
      for (let i = 0; i < 40; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        if (Math.hypot(x - cx, y - cy) < r + 60) continue;
        diamond(c, x, y, 2 + rnd() * 3);
      }
      return inset(w, h, w * 0.1, w * 0.1);
    },
  },
  {
    id: 'tiles',
    name: 'کنارہ',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg);
      const band = w * 0.06;
      c.fillStyle = p.bg2;
      c.fillRect(0, 0, w, band);
      c.fillRect(0, h - band, w, band);
      c.fillRect(0, 0, band, h);
      c.fillRect(w - band, 0, band, h);
      c.fillStyle = p.accent;
      const step = band;
      for (let x = step / 2; x < w; x += step) {
        diamond(c, x, band / 2, band * 0.22);
        diamond(c, x, h - band / 2, band * 0.22);
      }
      for (let y = step * 1.5; y < h - step; y += step) {
        diamond(c, band / 2, y, band * 0.22);
        diamond(c, w - band / 2, y, band * 0.22);
      }
      c.strokeStyle = p.accent;
      c.lineWidth = 1.5;
      c.strokeRect(band + 10, band + 10, w - (band + 10) * 2, h - (band + 10) * 2);
      return inset(w, h, w * 0.14, w * 0.13);
    },
  },
  {
    id: 'waves',
    name: 'لہریں',
    draw: (c, w, h, p) => {
      fill(c, w, h, p.bg);
      for (let i = 0; i < 7; i++) {
        c.strokeStyle = alpha(p.accent, 0.12 + i * 0.05);
        c.lineWidth = 2;
        c.beginPath();
        const base = h - w * 0.05 - i * 18;
        for (let x = 0; x <= w; x += 8) {
          const y = base + Math.sin(x / (90 + i * 6) + i * 0.7) * 14;
          if (x === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
      return { x: w * 0.1, y: w * 0.1, w: w * 0.8, h: h - w * 0.1 - w * 0.25 };
    },
  },
];

/* ───────── text ───────── */

export type PoemForImage = {
  heading: string;
  lines: string[];
  stanzaSize: number;
  poet: string;
};

/** Draws one justified RTL line between x (left) and x + width (right). */
function drawJustified(c: CanvasRenderingContext2D, line: string, x: number, width: number, y: number) {
  const words = line.split(/\s+/).filter(Boolean);
  const widths = words.map((word) => c.measureText(word).width);
  const total = widths.reduce((a, b) => a + b, 0);
  if (words.length < 2) {
    c.textAlign = 'center';
    c.fillText(line, x + width / 2, y);
    return;
  }
  let gap = (width - total) / (words.length - 1);
  let right = x + width;
  // Very short lines: keep natural spacing and centre them instead of stretching.
  const space = c.measureText(' ').width;
  if (gap > space * 5) {
    gap = space * 1.4;
    const used = total + gap * (words.length - 1);
    right = x + width / 2 + used / 2;
  }
  c.textAlign = 'right';
  words.forEach((word, i) => {
    c.fillText(word, right, y);
    right -= widths[i] + gap;
  });
}

export function drawPoemImage(
  canvas: HTMLCanvasElement,
  poem: PoemForImage,
  opts: { palette: Palette; design: Design; size: Size; fontFamily: string }
) {
  const { palette: p, design, size, fontFamily } = opts;
  canvas.width = size.w;
  canvas.height = size.h;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.direction = 'rtl';
  c.textBaseline = 'alphabetic';

  const box = design.draw(c, size.w, size.h, p);

  // Vertical rhythm, in units of the body font size.
  const LINE = 2.0;
  const STANZA = 0.85;
  const HEAD = 1.2; // heading size relative to body
  const headBlock = HEAD * 2.0 + 1.3; // heading line + ornament
  const footBlock = 1.0 + 0.72 * 2.0; // gap + poet line
  const gaps =
    poem.stanzaSize > 0 ? Math.floor((poem.lines.length - 1) / poem.stanzaSize) : 0;
  const units = headBlock + poem.lines.length * LINE + gaps * STANZA + footBlock;

  const font = (px: number) => `${px}px ${fontFamily}`;
  c.font = font(100);
  const widest = Math.max(...poem.lines.map((l) => c.measureText(l).width), 1) / 100;
  const headWidth = c.measureText(poem.heading).width / 100;

  const f = Math.min(
    box.h / units,
    (box.w * 0.98) / widest,
    (box.w * 0.9) / (headWidth * HEAD),
    size.w * 0.056
  );
  const textW = Math.min(box.w, widest * f * 1.02);
  const left = box.x + (box.w - textW) / 2;
  let y = box.y + (box.h - units * f) / 2;

  // Heading
  c.fillStyle = p.accent;
  c.font = font(f * HEAD);
  c.textAlign = 'center';
  y += HEAD * f * 1.45;
  c.fillText(poem.heading, size.w / 2, y);
  y += HEAD * f * 0.55;

  // Ornament
  y += f * 0.45;
  const ow = Math.min(textW * 0.5, f * 6);
  const og = c.createLinearGradient(size.w / 2 - ow, 0, size.w / 2 + ow, 0);
  og.addColorStop(0, alpha(p.accent, 0));
  og.addColorStop(0.5, alpha(p.accent, 0.7));
  og.addColorStop(1, alpha(p.accent, 0));
  c.fillStyle = og;
  c.fillRect(size.w / 2 - ow, y - 0.75, ow * 2, 1.5);
  c.fillStyle = p.accent;
  diamond(c, size.w / 2, y, f * 0.14);
  y += f * 0.85;

  // Lines
  c.fillStyle = p.ink;
  c.font = font(f);
  poem.lines.forEach((line, i) => {
    drawJustified(c, line, left, textW, y + f * LINE * 0.68);
    y += f * LINE;
    if (poem.stanzaSize > 0 && (i + 1) % poem.stanzaSize === 0 && i !== poem.lines.length - 1) y += f * STANZA;
  });

  // Poet
  y += f * 1.0;
  c.fillStyle = p.muted;
  c.font = font(f * 0.72);
  c.textAlign = 'center';
  c.fillText(poem.poet, size.w / 2, y + f * 0.72 * 1.4);
}

/** Small preview of a design with placeholder lines instead of text. */
export function drawDesignThumb(canvas: HTMLCanvasElement, design: Design, palette: Palette) {
  const W = 1080;
  const H = 1350;
  const scale = canvas.width / W;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.save();
  c.scale(scale, scale);
  const box = design.draw(c, W, H, palette);
  c.fillStyle = alpha(palette.ink, 0.55);
  const lw = box.w * 0.62;
  const cx = box.x + box.w / 2;
  let y = box.y + box.h * 0.22;
  c.fillStyle = palette.accent;
  c.fillRect(cx - lw * 0.3, y, lw * 0.6, 22);
  y += 80;
  c.fillStyle = alpha(palette.ink, 0.5);
  for (let i = 0; i < 6; i++) {
    c.fillRect(cx - lw / 2, y, lw, 16);
    y += i % 2 ? 72 : 44;
  }
  c.restore();
}
