/**
 * Helpers for the `LocalizedString` shape. Kept out of `types/` so that
 * the type module stays purely declarative.
 */
import type { LangCode, LocalizedString } from '@/types';
import { SUPPORTED_LANGUAGES } from '@/types';

/**
 * Pick the best string from a localized field, preferring the requested
 * language and falling back through the supported list.
 */
export function pickLocalized(
  value: LocalizedString | undefined,
  preferred: LangCode,
): string {
  if (!value) return '';
  const direct = value[preferred];
  if (direct && direct.trim().length > 0) return direct;
  for (const lang of SUPPORTED_LANGUAGES) {
    const v = value[lang];
    if (v && v.trim().length > 0) return v;
  }
  return '';
}

/**
 * Returns true when at least one language slot of the given LocalizedString
 * has a non-empty value.
 */
export function hasAnyLanguage(value: LocalizedString | undefined): boolean {
  if (!value) return false;
  return SUPPORTED_LANGUAGES.some((l) => (value[l] ?? '').trim().length > 0);
}
