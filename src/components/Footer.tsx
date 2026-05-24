import { useTranslation } from 'react-i18next';

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-ink-200/60 dark:border-ink-800 bg-white/60 dark:bg-ink-950/60">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-ink-500">
        <p className="text-center sm:text-left">
          <span className="font-semibold text-ink-700 dark:text-ink-200">{t('app.name')}</span>{' '}
          · <span className="italic">{t('app.slogan')}</span>
        </p>
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <li>
            <a
              href="https://github.com/urrra39/LifeCard-QR"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink-700 dark:hover:text-ink-200"
            >
              {t('footer.openSource')}
            </a>
          </li>
          <li>
            <a
              href="https://github.com/urrra39/LifeCard-QR/blob/main/SECURITY.md"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink-700 dark:hover:text-ink-200"
            >
              {t('footer.security')}
            </a>
          </li>
          <li>
            <a
              href="https://github.com/urrra39/LifeCard-QR#privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink-700 dark:hover:text-ink-200"
            >
              {t('footer.privacy')}
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
