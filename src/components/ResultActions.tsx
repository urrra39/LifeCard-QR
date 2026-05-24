import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { LangCode, MedicalProfile } from '@/types';
import {
  dataUrlToBlob,
  downloadBlob,
  generatePhoneWallpaper,
  generateQrPngDataUrl,
  generateWalletCardPdf,
} from '@/utils/generator';

interface ResultActionsProps {
  profile: MedicalProfile;
  viewerUrl: string;
  lang: LangCode;
}

function safeFilename(s: string, fallback = 'lifecard'): string {
  const cleaned = s
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s_-]+/gu, '')
    .trim()
    .replace(/\s+/g, '_')
    .toLowerCase();
  return cleaned.length > 0 ? cleaned : fallback;
}

export function ResultActions({ profile, viewerUrl, lang }: ResultActionsProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const stem = safeFilename(profile.fullName);

  const guard = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  const onPdf = () =>
    guard('pdf', async () => {
      const doc = await generateWalletCardPdf(profile, viewerUrl, { lang });
      doc.save(`${stem}-lifecard.pdf`);
    });

  const onWallpaper = () =>
    guard('wallpaper', async () => {
      const blob = await generatePhoneWallpaper(profile, viewerUrl, { lang });
      downloadBlob(blob, `${stem}-wallpaper.png`);
    });

  const onPng = () =>
    guard('png', async () => {
      const dataUrl = await generateQrPngDataUrl(viewerUrl, {
        scale: 16,
        margin: 4,
        errorCorrectionLevel: 'Q',
      });
      downloadBlob(dataUrlToBlob(dataUrl), `${stem}-qr.png`);
    });

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(viewerUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard denied */
    }
  };

  const isBusy = (k: string) => busy === k;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-primary" onClick={onPdf} disabled={isBusy('pdf')}>
        {isBusy('pdf') ? '…' : '📄'} {t('result.downloadPdf')}
      </button>
      <button type="button" className="btn-secondary" onClick={onWallpaper} disabled={isBusy('wallpaper')}>
        {isBusy('wallpaper') ? '…' : '📱'} {t('result.downloadWallpaper')}
      </button>
      <button type="button" className="btn-secondary" onClick={onPng} disabled={isBusy('png')}>
        {isBusy('png') ? '…' : '🖼'} {t('result.downloadPng')}
      </button>
      <button type="button" className="btn-ghost" onClick={onCopy}>
        🔗 {copied ? t('result.copied') : t('result.copyLink')}
      </button>
      <a className="btn-ghost" href={viewerUrl} target="_blank" rel="noopener noreferrer">
        ↗ {t('result.openViewer')}
      </a>
    </div>
  );
}
