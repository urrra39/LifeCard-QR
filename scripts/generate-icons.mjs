#!/usr/bin/env node
/**
 * Generates PNG icons for the LifeCard-QR PWA from the in-repo SVG master.
 *
 * This is a *build-time* helper. It uses no external dependencies and is
 * intentionally tiny: it draws a flat-colored rounded-square red badge with
 * three QR finder patterns and a centered white heart with an ECG pulse.
 *
 * If you have ImageMagick / rsvg-convert / Inkscape available, you can also
 * regenerate from `public/favicon.svg`. This pure-Node script ships so that
 * `npm run build` works in any environment.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '..', 'public', 'icons');

// --- Minimal PNG encoder ---------------------------------------------------
// Encodes an RGBA Uint8Array (length = width*height*4) as a PNG buffer.
function crc32(buf) {
  let c;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = (table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8); // bit depth
  ihdr.writeUInt8(6, 9); // color type RGBA
  ihdr.writeUInt8(0, 10);
  ihdr.writeUInt8(0, 11);
  ihdr.writeUInt8(0, 12);

  // Add filter byte (0) at the start of every scanline
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// --- Drawing primitives ----------------------------------------------------
function makeCanvas(size) {
  return { w: size, h: size, data: Buffer.alloc(size * size * 4) };
}
function setPx(c, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return;
  const i = (y * c.w + x) * 4;
  c.data[i] = r;
  c.data[i + 1] = g;
  c.data[i + 2] = b;
  c.data[i + 3] = a;
}
function fillRoundedRect(c, x0, y0, w, h, radius, [r, g, b, a]) {
  const x1 = x0 + w;
  const y1 = y0 + h;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      // distance to nearest corner
      let dx = 0;
      let dy = 0;
      if (x < x0 + radius && y < y0 + radius) {
        dx = x0 + radius - x;
        dy = y0 + radius - y;
      } else if (x >= x1 - radius && y < y0 + radius) {
        dx = x - (x1 - radius - 1);
        dy = y0 + radius - y;
      } else if (x < x0 + radius && y >= y1 - radius) {
        dx = x0 + radius - x;
        dy = y - (y1 - radius - 1);
      } else if (x >= x1 - radius && y >= y1 - radius) {
        dx = x - (x1 - radius - 1);
        dy = y - (y1 - radius - 1);
      }
      if (dx * dx + dy * dy <= radius * radius) setPx(c, x, y, r, g, b, a);
    }
  }
}
function fillHeart(c, cx, cy, size, [r, g, b, a]) {
  // Parametric heart curve scaled to "size" radius.
  for (let y = -size; y <= size; y++) {
    for (let x = -size; x <= size; x++) {
      const xn = x / size;
      const yn = -y / size;
      const v = Math.pow(xn * xn + yn * yn - 1, 3) - xn * xn * yn * yn * yn;
      if (v <= 0) setPx(c, Math.round(cx + x), Math.round(cy + y), r, g, b, a);
    }
  }
}
function strokeLine(c, x0, y0, x1, y1, thickness, color) {
  // Thick line via Bresenham + radius brush.
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  const r = Math.max(1, Math.floor(thickness / 2));
  while (true) {
    for (let yy = -r; yy <= r; yy++) {
      for (let xx = -r; xx <= r; xx++) {
        if (xx * xx + yy * yy <= r * r) setPx(c, x + xx, y + yy, color[0], color[1], color[2], color[3]);
      }
    }
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

// --- Scene -----------------------------------------------------------------
function drawIcon(size, { maskable = false } = {}) {
  const c = makeCanvas(size);
  const inset = maskable ? Math.round(size * 0.1) : Math.round(size * 0.03);
  const radius = maskable ? Math.round(size * 0.18) : Math.round(size * 0.18);
  const RED = [225, 29, 72, 255];
  const RED_DARK = [159, 18, 57, 255];
  const WHITE = [255, 255, 255, 255];

  // Background: red rounded square.
  fillRoundedRect(c, inset, inset, size - inset * 2, size - inset * 2, radius, RED);

  // QR finder patterns (top-left, top-right, bottom-left).
  const m = Math.round(size * 0.125); // outer margin from edge
  const fs = Math.round(size * 0.2); // finder size
  const fr = Math.round(fs * 0.2);
  const positions = [
    [inset + m, inset + m],
    [size - inset - m - fs, inset + m],
    [inset + m, size - inset - m - fs],
  ];
  for (const [x, y] of positions) {
    fillRoundedRect(c, x, y, fs, fs, fr, WHITE);
    const inner = Math.round(fs * 0.5);
    const offs = Math.round((fs - inner) / 2);
    fillRoundedRect(c, x + offs, y + offs, inner, inner, Math.round(fr * 0.6), RED_DARK);
  }

  // Center heart.
  const cx = Math.round(size / 2);
  const cy = Math.round(size * 0.56);
  const heartR = Math.round(size * 0.18);
  fillHeart(c, cx, cy, heartR, WHITE);

  // ECG line across heart.
  const t = Math.max(2, Math.round(size * 0.025));
  const y0 = cy + Math.round(heartR * 0.1);
  const points = [
    [cx - heartR * 1.0, y0],
    [cx - heartR * 0.55, y0],
    [cx - heartR * 0.35, y0 - heartR * 0.45],
    [cx - heartR * 0.1, y0 + heartR * 0.6],
    [cx + heartR * 0.15, y0 - heartR * 0.4],
    [cx + heartR * 0.4, y0],
    [cx + heartR * 1.0, y0],
  ].map(([x, y]) => [Math.round(x), Math.round(y)]);
  for (let i = 0; i < points.length - 1; i++) {
    strokeLine(c, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], t, RED);
  }

  return encodePng(size, size, c.data);
}

await mkdir(OUT_DIR, { recursive: true });

const targets = [
  { name: 'icon-192.png', size: 192, maskable: false },
  { name: 'icon-512.png', size: 512, maskable: false },
  { name: 'icon-maskable-512.png', size: 512, maskable: true },
];

for (const t of targets) {
  const buf = drawIcon(t.size, { maskable: t.maskable });
  await writeFile(resolve(OUT_DIR, t.name), buf);
  console.log('wrote', t.name, buf.length, 'bytes');
}
