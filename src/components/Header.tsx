import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LifeCardLogo } from '@/components/LifeCardLogo';

export function Header() {
  const { t } = useTranslation();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
      isActive
        ? 'bg-brand-600 text-white'
        : 'text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-ink-800'
    }`;

  return (
    <header className="sticky top-0 z-30 backdrop-blur bg-white/80 dark:bg-ink-950/80 border-b border-ink-200/60 dark:border-ink-800">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2 group" aria-label={t('app.name')}>
            <LifeCardLogo className="h-8 w-8" />
            <div className="leading-tight">
              <div className="font-semibold text-ink-900 dark:text-ink-50">{t('app.name')}</div>
              <div className="text-[10px] uppercase tracking-wider text-ink-500 hidden sm:block">
                {t('app.slogan')}
              </div>
            </div>
          </Link>

          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={linkClass}>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/create" className={linkClass}>
              {t('nav.create')}
            </NavLink>
            <a
              href="https://github.com/urrra39/LifeCard-QR"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-md text-sm font-medium text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-ink-800"
            >
              {t('nav.github')}
            </a>
            <LanguageSwitcher />
          </nav>
        </div>
      </div>
    </header>
  );
}
