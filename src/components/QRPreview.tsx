import { useEffect, useRef, useState } from 'react';

import { generateQrPngDataUrl } from '@/utils/generator';

interface QRPreviewProps {
  text: string;
  className?: string;
  alt?: string;
  size?: number;
}

/**
 * Async QR renderer with a graceful skeleton + error state.
 * Re-renders only when `text` actually changes.
 */
export function QRPreview({ text, className, alt = 'QR code', size = 320 }: QRPreviewProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const id = ++reqIdRef.current;
    setErr(null);
    setSrc(null);
    if (!text) return;
    generateQrPngDataUrl(text, { scale: 8, margin: 2, errorCorrectionLevel: 'Q' })
      .then((dataUrl) => {
        if (reqIdRef.current === id) setSrc(dataUrl);
      })
      .catch((e: unknown) => {
        if (reqIdRef.current === id) setErr(e instanceof Error ? e.message : 'QR error');
      });
  }, [text]);

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-2xl bg-white p-4 shadow-card ring-1 ring-ink-200 ${
        className ?? ''
      }`}
      style={{ width: size, height: size }}
    >
      {err ? (
        <span className="text-xs text-rose-600">{err}</span>
      ) : src ? (
        <img src={src} alt={alt} width={size - 32} height={size - 32} className="select-none" />
      ) : (
        <div className="h-full w-full animate-pulse rounded-lg bg-ink-100" aria-busy="true" />
      )}
    </div>
  );
}
