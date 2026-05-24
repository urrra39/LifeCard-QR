import { useTranslation } from 'react-i18next';

import type { LangCode, LocalizedString } from '@/types';
import { SUPPORTED_LANGUAGES } from '@/types';

interface LocalizedTextInputProps {
  value: LocalizedString;
  onChange: (next: LocalizedString) => void;
  activeLang: LangCode;
  onActiveLangChange: (lang: LangCode) => void;
  placeholder?: string;
  multiline?: boolean;
  ariaLabel?: string;
}

/**
 * A text input bound to a `LocalizedString`. The active language is shared
 * with the parent so the same tab is reused across rows.
 *
 * Each language tab shows a small dot when that language has any content,
 * giving the user instant visual confirmation of which translations exist.
 */
export function LocalizedTextInput({
  value,
  onChange,
  activeLang,
  onActiveLangChange,
  placeholder,
  multiline,
  ariaLabel,
}: LocalizedTextInputProps) {
  const { t } = useTranslation();
  const current = value[activeLang] ?? '';

  const update = (next: string) => {
    onChange({ ...value, [activeLang]: next });
  };

  return (
    <div className="rounded-lg border border-ink-200 dark:border-ink-800 bg-white dark:bg-ink-900 focus-within:border-brand-500 focus-within:ring-1 focus-within:ring-brand-500">
      <div className="flex items-center gap-1 border-b border-ink-100 dark:border-ink-800 px-2 py-1.5">
        {SUPPORTED_LANGUAGES.map((lang) => {
          const filled = (value[lang] ?? '').trim().length > 0;
          const active = lang === activeLang;
          return (
            <button
              key={lang}
              type="button"
              onClick={() => onActiveLangChange(lang)}
              aria-pressed={active}
              title={t(`languages.${lang}`)}
              className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                active
                  ? 'bg-brand-600 text-white'
                  : 'text-ink-500 hover:bg-ink-100 dark:hover:bg-ink-800'
              }`}
            >
              {lang}
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  filled
                    ? active
                      ? 'bg-white'
                      : 'bg-emerald-500'
                    : 'bg-ink-300 dark:bg-ink-700'
                }`}
              />
            </button>
          );
        })}
      </div>
      {multiline ? (
        <textarea
          value={current}
          onChange={(e) => update(e.target.value)}
          rows={3}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="block w-full bg-transparent px-3 py-2 text-sm placeholder:text-ink-400 focus:outline-none"
        />
      ) : (
        <input
          type="text"
          value={current}
          onChange={(e) => update(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="block w-full bg-transparent px-3 py-2 text-sm placeholder:text-ink-400 focus:outline-none"
        />
      )}
    </div>
  );
}
