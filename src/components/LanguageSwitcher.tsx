import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES } from '@/types';
import type { LangCode } from '@/types';

const LABEL: Record<LangCode, string> = {
  en: 'EN',
  ru: 'RU',
  uz: 'UZ',
};

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const current = (i18n.resolvedLanguage ?? i18n.language ?? 'en') as LangCode;

  return (
    <div className="relative">
      <label htmlFor="lifecard-lang" className="sr-only">
        {t('nav.language')}
      </label>
      <select
        id="lifecard-lang"
        value={SUPPORTED_LANGUAGES.includes(current) ? current : 'en'}
        onChange={(e) => {
          void i18n.changeLanguage(e.target.value);
        }}
        className="text-sm rounded-md border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 px-2 py-1 hover:bg-ink-50 dark:hover:bg-ink-800 focus:ring-1 focus:ring-brand-500"
        aria-label={t('nav.language')}
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang} value={lang}>
            {LABEL[lang]} · {t(`languages.${lang}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
