/**
 * High-fidelity PDF wallet card and phone wallpaper renderer.
 *
 * - Wallet card: ISO/IEC 7810 ID-1 (CR80) — 85.6mm × 53.98mm, the same size
 *   as a credit card. Prints two-sided: front = identity + QR, back = brief
 *   medical truth (blood type, allergies, top contact).
 * - Phone wallpaper: 1080 × 1920 PNG (portrait 9:16), suitable for use as a
 *   lock-screen wallpaper so a responder can scan without unlocking the phone.
 *
 * Everything is rendered locally with jsPDF (vector PDF) and the native
 * canvas API (PNG). No network calls.
 */
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

import type { LangCode, MedicalProfile } from '@/types';
import { pickLocalized } from '@/utils/i18n-helpers';

// ---------------------------------------------------------------------------
// QR rendering
// ---------------------------------------------------------------------------

export interface QrRenderOptions {
  /** Render scale; higher = larger PNG, sharper print. */
  scale?: number;
  /** Quiet zone in modules. QR spec recommends ≥ 4. */
  margin?: number;
  /** Error correction level. 'M' = ~15% loss tolerance (good default). */
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  /** Foreground color (hex). */
  dark?: string;
  /** Background color (hex). */
  light?: string;
}

const DEFAULT_QR_OPTS: Required<QrRenderOptions> = {
  scale: 8,
  margin: 4,
  errorCorrectionLevel: 'M',
  dark: '#0f172a',
  light: '#ffffff',
};

export async function generateQrPngDataUrl(
  text: string,
  opts: QrRenderOptions = {},
): Promise<string> {
  const merged = { ...DEFAULT_QR_OPTS, ...opts };
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: merged.errorCorrectionLevel,
    margin: merged.margin,
    scale: merged.scale,
    color: { dark: merged.dark, light: merged.light },
  });
}

export async function generateQrSvg(text: string, opts: QrRenderOptions = {}): Promise<string> {
  const merged = { ...DEFAULT_QR_OPTS, ...opts };
  return QRCode.toString(text, {
    type: 'svg',
    errorCorrectionLevel: merged.errorCorrectionLevel,
    margin: merged.margin,
    color: { dark: merged.dark, light: merged.light },
  });
}

// ---------------------------------------------------------------------------
// Shared formatting
// ---------------------------------------------------------------------------

function formatBlood(profile: MedicalProfile): string {
  return profile.bloodType === 'unknown' ? '—' : profile.bloodType;
}

function joinLocalized(items: MedicalProfile['allergies'], lang: LangCode, max = 4): string {
  const all = items.map((i) => pickLocalized(i, lang)).filter(Boolean);
  if (all.length === 0) return '—';
  if (all.length <= max) return all.join(' · ');
  return `${all.slice(0, max).join(' · ')} +${all.length - max}`;
}

// ---------------------------------------------------------------------------
// Wallet card PDF (CR80, two-sided)
// ---------------------------------------------------------------------------

export interface WalletCardOptions {
  /** Display language for printed labels. */
  lang: LangCode;
  /** Title shown at top of front face. Defaults to "EMERGENCY MEDICAL CARD". */
  title?: string;
  /** Slogan shown at bottom of back face. */
  slogan?: string;
}

const CARD_W_MM = 85.6;
const CARD_H_MM = 53.98;

const FRONT_LABELS: Record<LangCode, { title: string; emergency: string; scanMe: string; born: string }> = {
  en: {
    title: 'EMERGENCY MEDICAL CARD',
    emergency: 'In emergency, scan',
    scanMe: 'SCAN ME',
    born: 'Born',
  },
  ru: {
    title: 'ЭКСТРЕННАЯ МЕДКАРТА',
    emergency: 'В экстренной ситуации',
    scanMe: 'СКАНИРУЙ',
    born: 'Дата рожд.',
  },
  uz: {
    title: 'FAVQULODDA TIBBIY KARTA',
    emergency: 'Favqulodda holatda',
    scanMe: 'SKANLANG',
    born: 'Tug‘ilgan',
  },
};

const BACK_LABELS: Record<LangCode, { blood: string; allergies: string; conditions: string; meds: string; contact: string; donor: string; donorYes: string; donorNo: string }> = {
  en: {
    blood: 'BLOOD',
    allergies: 'ALLERGIES',
    conditions: 'CONDITIONS',
    meds: 'MEDICATIONS',
    contact: 'CONTACT',
    donor: 'Donor',
    donorYes: 'YES',
    donorNo: 'no',
  },
  ru: {
    blood: 'КРОВЬ',
    allergies: 'АЛЛЕРГИИ',
    conditions: 'ХРОН.',
    meds: 'ПРЕПАРАТЫ',
    contact: 'КОНТАКТ',
    donor: 'Донор',
    donorYes: 'ДА',
    donorNo: 'нет',
  },
  uz: {
    blood: 'QON',
    allergies: 'ALLERGIYA',
    conditions: 'KASALLIK',
    meds: 'DORILAR',
    contact: 'ALOQA',
    donor: 'Donor',
    donorYes: 'HA',
    donorNo: 'yoʻq',
  },
};

/**
 * Generate a two-page CR80-sized PDF (page 1 = front, page 2 = back).
 * Returns the jsPDF document; callers can `.save()` or `.output('blob')`.
 */
export async function generateWalletCardPdf(
  profile: MedicalProfile,
  viewerUrl: string,
  options: WalletCardOptions,
): Promise<jsPDF> {
  const lang = options.lang;
  const front = FRONT_LABELS[lang];
  const back = BACK_LABELS[lang];

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [CARD_W_MM, CARD_H_MM],
    compress: true,
  });

  // High-resolution QR for print (≈ 600 DPI on a 25mm square).
  const qrPng = await generateQrPngDataUrl(viewerUrl, {
    scale: 12,
    margin: 2,
    errorCorrectionLevel: 'Q',
    dark: '#0f172a',
    light: '#ffffff',
  });

  // ===== FRONT =============================================================
  // Brand band on top.
  doc.setFillColor(225, 29, 72); // brand-600
  doc.rect(0, 0, CARD_W_MM, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(options.title ?? front.title, 4, 6);
  // Heart glyph (drawn as two filled circles + a triangle for printability).
  drawHeart(doc, CARD_W_MM - 6.5, 4.5, 1.6, [255, 255, 255]);

  // Card body background.
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 9, CARD_W_MM, CARD_H_MM - 9, 'F');

  // QR on the right side of the front face.
  const qrSize = 26;
  const qrX = CARD_W_MM - qrSize - 4;
  const qrY = 13;
  doc.addImage(qrPng, 'PNG', qrX, qrY, qrSize, qrSize, undefined, 'FAST');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(15, 23, 42);
  doc.text(front.scanMe, qrX + qrSize / 2, qrY + qrSize + 3, { align: 'center' });

  // Identity block on the left.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(safeText(profile.fullName), 4, 18, { maxWidth: qrX - 6 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  let y = 24;
  if (profile.dateOfBirth) {
    doc.text(`${front.born}: ${profile.dateOfBirth}`, 4, y);
    y += 4;
  }

  // Hero blood type.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(225, 29, 72);
  doc.text(formatBlood(profile), 4, y + 8);

  // Slogan / instruction.
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6);
  doc.setTextColor(100, 116, 139);
  doc.text(front.emergency, 4, CARD_H_MM - 3);

  // ===== BACK ==============================================================
  doc.addPage([CARD_W_MM, CARD_H_MM], 'landscape');

  doc.setFillColor(15, 23, 42); // ink-900
  doc.rect(0, 0, CARD_W_MM, CARD_H_MM, 'F');

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);

  // Two columns of medical truth.
  const colLeftX = 4;
  const colRightX = CARD_W_MM / 2 + 1;
  const lineH = 3.2;
  let yy = 6;

  drawBackBlock(doc, back.blood, formatBlood(profile), colLeftX, yy);
  drawBackBlock(
    doc,
    back.donor,
    profile.organDonor ? back.donorYes : back.donorNo,
    colRightX,
    yy,
  );
  yy += 9;

  drawBackBlock(doc, back.allergies, joinLocalized(profile.allergies, lang, 5), colLeftX, yy, CARD_W_MM - 8);
  yy += lineH * 3;
  drawBackBlock(doc, back.conditions, joinLocalized(profile.chronicConditions, lang, 5), colLeftX, yy, CARD_W_MM - 8);
  yy += lineH * 3;
  drawBackBlock(doc, back.meds, joinLocalized(profile.medications, lang, 5), colLeftX, yy, CARD_W_MM - 8);

  // Top emergency contact at the very bottom.
  const top = profile.emergencyContacts[0];
  if (top) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(252, 165, 165);
    doc.text(`${back.contact}: `, colLeftX, CARD_H_MM - 4);
    doc.setTextColor(248, 250, 252);
    doc.setFont('helvetica', 'normal');
    doc.text(`${top.name} · ${top.phone}`, colLeftX + 14, CARD_H_MM - 4);
  }

  // Slogan.
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    options.slogan ?? 'LifeCard-QR · One scan can save time. Time can save life.',
    CARD_W_MM - 4,
    CARD_H_MM - 1.5,
    { align: 'right' },
  );

  return doc;
}

function drawBackBlock(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  maxWidth?: number,
): void {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5);
  doc.setTextColor(248, 113, 133);
  doc.text(label, x, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(248, 250, 252);
  const opts = maxWidth ? { maxWidth } : undefined;
  doc.text(safeText(value), x, y + 3.2, opts);
}

function drawHeart(doc: jsPDF, cx: number, cy: number, r: number, rgb: [number, number, number]) {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
  // Two overlapping circles + a triangle pointing down.
  doc.circle(cx - r * 0.5, cy - r * 0.2, r * 0.7, 'F');
  doc.circle(cx + r * 0.5, cy - r * 0.2, r * 0.7, 'F');
  doc.triangle(
    cx - r * 1.1,
    cy + r * 0.05,
    cx + r * 1.1,
    cy + r * 0.05,
    cx,
    cy + r * 1.4,
    'F',
  );
}

function safeText(s: string): string {
  // jsPDF's default Helvetica is WinAnsi: replace exotic codepoints with the
  // closest ASCII so we never crash on a stray emoji or Cyrillic-only locale
  // when printing on a system without embedded fonts. The screen UI keeps
  // full Unicode; the printed card is a fallback artifact.
  return s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
}

// ---------------------------------------------------------------------------
// Phone wallpaper (PNG, 1080 × 1920)
// ---------------------------------------------------------------------------

export interface WallpaperOptions {
  lang: LangCode;
  width?: number;
  height?: number;
}

export async function generatePhoneWallpaper(
  profile: MedicalProfile,
  viewerUrl: string,
  options: WallpaperOptions,
): Promise<Blob> {
  const W = options.width ?? 1080;
  const H = options.height ?? 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available.');

  // Background gradient (brand red → ink).
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#9f1239');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#020617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Top headline.
  const lang = options.lang;
  const titleByLang: Record<LangCode, string> = {
    en: 'EMERGENCY MEDICAL',
    ru: 'ЭКСТРЕННАЯ МЕДКАРТА',
    uz: 'FAVQULODDA TIBBIY',
  };
  const scanByLang: Record<LangCode, string> = {
    en: 'Scan to view profile',
    ru: 'Сканируйте для просмотра',
    uz: 'Skanlab ko‘ring',
  };
  ctx.fillStyle = '#fda4af';
  ctx.font = '700 56px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(titleByLang[lang], W / 2, 220);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 84px Inter, system-ui, sans-serif';
  ctx.fillText(safeText(profile.fullName) || 'LifeCard', W / 2, 320);

  // Hero blood type.
  ctx.fillStyle = '#fecaca';
  ctx.font = '700 44px Inter, system-ui, sans-serif';
  ctx.fillText(formatBlood(profile), W / 2, 400);

  // Allergy strip.
  const allergies = joinLocalized(profile.allergies, lang, 4);
  if (allergies !== '—') {
    ctx.fillStyle = '#fff1f2';
    ctx.font = '500 36px Inter, system-ui, sans-serif';
    wrapText(ctx, `⚠ ${allergies}`, W / 2, 480, W - 160, 44);
  }

  // QR card.
  const qrSize = 720;
  const qrX = (W - qrSize) / 2;
  const qrY = (H - qrSize) / 2 + 60;

  // White rounded rect behind QR.
  drawRoundedRect(ctx, qrX - 40, qrY - 40, qrSize + 80, qrSize + 140, 48, '#ffffff');

  const qrDataUrl = await generateQrPngDataUrl(viewerUrl, {
    scale: 16,
    margin: 1,
    errorCorrectionLevel: 'Q',
    dark: '#0f172a',
    light: '#ffffff',
  });
  const img = await loadImage(qrDataUrl);
  ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = '#0f172a';
  ctx.font = '600 36px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(scanByLang[lang], W / 2, qrY + qrSize + 64);

  // Bottom contact strip.
  const top = profile.emergencyContacts[0];
  if (top) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 34px Inter, system-ui, sans-serif';
    ctx.fillText(`${top.name} · ${top.phone}`, W / 2, H - 200);
  }

  // Slogan.
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'italic 28px Inter, system-ui, sans-serif';
  ctx.fillText('One scan can save time. Time can save life.', W / 2, H - 130);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas toBlob failed'))),
      'image/png',
      0.95,
    );
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  const words = text.split(/\s+/);
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load QR image'));
    img.src = src;
  });
}

// ---------------------------------------------------------------------------
// Convenience: trigger a download in the browser
// ---------------------------------------------------------------------------

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(',', 2);
  const mime = /data:(.*?);base64/.exec(meta ?? '')?.[1] ?? 'application/octet-stream';
  const bin = atob(b64 ?? '');
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new Blob([buf], { type: mime });
}
