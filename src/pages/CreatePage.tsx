import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MedicalForm, type MedicalFormSubmission } from '@/components/MedicalForm';
import { QRPreview } from '@/components/QRPreview';
import { ResultActions } from '@/components/ResultActions';
import type { LangCode, MedicalProfile } from '@/types';
import { encryptProfile } from '@/utils/crypto';
import { buildViewerUrl } from '@/utils/url';
import { clearDraft } from '@/utils/storage';

interface GeneratedResult {
  profile: MedicalProfile;
  viewerUrl: string;
}

export default function CreatePage() {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GeneratedResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lang = (i18n.resolvedLanguage ?? 'en') as LangCode;

  const handleGenerate = async ({ profile, password }: MedicalFormSubmission) => {
    setBusy(true);
    setError(null);
    try {
      const envelope = await encryptProfile(profile, password ? { password } : undefined);
      const viewerUrl = buildViewerUrl(envelope);
      setResult({ profile, viewerUrl });
      // Successful generation: clear the now-stale draft on demand. Users
      // can still edit and regenerate; the form state lives in component
      // memory until the page unloads.
      clearDraft();
      // Smooth scroll to the result section.
      requestAnimationFrame(() => {
        document.getElementById('lifecard-result')?.scrollIntoView({ behavior: 'smooth' });
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('errors.generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <MedicalForm onSubmit={handleGenerate} submitting={busy} />
        {error && (
          <div className="card p-4 border-rose-300 bg-rose-50 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}
      </div>

      <aside className="md:sticky md:top-20 self-start space-y-4">
        {result ? (
          <section
            id="lifecard-result"
            aria-live="polite"
            className="card p-5 animate-fade-in-up"
          >
            <h2 className="text-lg font-semibold">{t('result.title')}</h2>
            <p className="text-sm text-ink-600 dark:text-ink-300 mb-4">
              {t('result.subtitle')}
            </p>
            <div className="flex items-center justify-center mb-4">
              <QRPreview text={result.viewerUrl} size={280} />
            </div>
            <p className="help text-center mb-3">{t('result.scanHint')}</p>
            <ResultActions profile={result.profile} viewerUrl={result.viewerUrl} lang={lang} />
            <p className="mt-4 rounded-md bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              ⚠ {t('result.warning')}
            </p>
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-ink-500 hover:text-ink-700 dark:hover:text-ink-200">
                {t('form.review.summary')}
              </summary>
              <code className="mt-2 block break-all rounded bg-ink-50 dark:bg-ink-900 p-2 text-[10px] font-mono text-ink-700 dark:text-ink-200">
                {result.viewerUrl}
              </code>
            </details>
          </section>
        ) : (
          <section className="card p-5">
            <h2 className="text-base font-semibold">Live preview</h2>
            <p className="text-sm text-ink-500 mb-4">
              Your QR will appear here once you complete the form.
            </p>
            <div className="flex items-center justify-center">
              <div className="h-56 w-56 rounded-2xl border-2 border-dashed border-ink-300 dark:border-ink-700 bg-ink-50 dark:bg-ink-900 grid place-items-center text-ink-400 text-xs">
                ◻
              </div>
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
