import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { LifeCardLogo } from '@/components/LifeCardLogo';

export default function HomePage() {
  const { t } = useTranslation();
  const features = ['offline', 'encrypted', 'multilang', 'wallet'] as const;

  return (
    <div className="space-y-12 py-4">
      <section className="grid items-center gap-8 md:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5 animate-fade-in-up">
          <span className="chip border border-brand-200 bg-brand-50 text-brand-700">
            ❤ {t('app.slogan')}
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold leading-tight tracking-tight">
            {t('home.headline')}
          </h1>
          <p className="text-base sm:text-lg text-ink-600 dark:text-ink-300 max-w-prose">
            {t('home.subhead')}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/create" className="btn-primary text-base px-5 py-2.5">
              {t('home.ctaCreate')} →
            </Link>
            <a
              href="https://github.com/urrra39/LifeCard-QR/blob/main/SECURITY.md"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
            >
              {t('home.ctaLearn')}
            </a>
          </div>
        </div>
        <div className="relative mx-auto md:ml-auto">
          <div
            className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-brand-200/60 via-transparent to-ink-200/60 blur-2xl dark:from-brand-900/40 dark:to-ink-800/40"
            aria-hidden="true"
          />
          <LifeCardLogo className="h-56 w-56 sm:h-72 sm:w-72 drop-shadow-xl" title={t('app.name')} />
        </div>
      </section>

      <section
        aria-label="Features"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {features.map((id) => (
          <article key={id} className="card p-5 hover:-translate-y-0.5 transition-transform">
            <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-300">
              <FeatureIcon name={id} />
            </div>
            <h2 className="font-semibold mb-1">{t(`home.features.${id}.title`)}</h2>
            <p className="text-sm text-ink-600 dark:text-ink-300">
              {t(`home.features.${id}.body`)}
            </p>
          </article>
        ))}
      </section>

      <section className="card p-6">
        <h2 className="text-xl font-semibold mb-3">How it works</h2>
        <ol className="grid gap-3 sm:grid-cols-3 list-none">
          <li className="rounded-lg bg-ink-50 dark:bg-ink-900 p-4">
            <div className="text-xs font-mono text-brand-600">01</div>
            <h3 className="font-medium mt-1">Fill the form</h3>
            <p className="text-sm text-ink-600 dark:text-ink-300 mt-1">
              Multi-language fields, validated by Zod. Auto-saved as a local draft.
            </p>
          </li>
          <li className="rounded-lg bg-ink-50 dark:bg-ink-900 p-4">
            <div className="text-xs font-mono text-brand-600">02</div>
            <h3 className="font-medium mt-1">Encrypt &amp; encode</h3>
            <p className="text-sm text-ink-600 dark:text-ink-300 mt-1">
              AES-GCM 256 in your browser. The key never leaves your device.
            </p>
          </li>
          <li className="rounded-lg bg-ink-50 dark:bg-ink-900 p-4">
            <div className="text-xs font-mono text-brand-600">03</div>
            <h3 className="font-medium mt-1">Print &amp; carry</h3>
            <p className="text-sm text-ink-600 dark:text-ink-300 mt-1">
              Wallet card PDF + phone wallpaper. Scannable by any responder, online or off.
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}

function FeatureIcon({ name }: { name: 'offline' | 'encrypted' | 'multilang' | 'wallet' }) {
  switch (name) {
    case 'offline':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 12a7 7 0 0 1 14 0" />
          <path d="M9 12a3 3 0 0 1 6 0" />
          <circle cx="12" cy="18" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'encrypted':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="10" width="16" height="10" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      );
    case 'multilang':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 7h7M8 4v3m1 0c-.5 5-3 7-5 8m5-8c.5 3 2 5.5 4 7" />
          <path d="M13 20l3-7 3 7m-5-2h4" />
        </svg>
      );
    case 'wallet':
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M3 10h18M7 15h4" />
        </svg>
      );
  }
}
