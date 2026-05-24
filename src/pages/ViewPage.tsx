import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import { LifeCardLogo } from '@/components/LifeCardLogo';
import { MedicalProfileSchema } from '@/schemas/medical';
import {
  BLOOD_TYPES,
  SUPPORTED_LANGUAGES,
  type LangCode,
  type LocalizedString,
  type MedicalProfile,
} from '@/types';
import {
  DecryptionError,
  PasswordRequiredError,
  decryptProfile,
} from '@/utils/crypto';
import { hasAnyLanguage, pickLocalized } from '@/utils/i18n-helpers';
import { parseFragment } from '@/utils/url';
import type { EncryptedEnvelope } from '@/types';

type State =
  | { kind: 'idle' }
  | { kind: 'missing' }
  | { kind: 'parse-error'; message: string }
  | { kind: 'password-required'; envelope: EncryptedEnvelope }
  | { kind: 'decrypted'; profile: MedicalProfile };

export default function ViewPage() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [pwError, setPwError] = useState<string | null>(null);
  const [readingLang, setReadingLang] = useState<LangCode>(
    (i18n.resolvedLanguage ?? 'en') as LangCode,
  );

  // Try to parse + decrypt on mount and whenever the hash changes.
  useEffect(() => {
    let envelope: EncryptedEnvelope | null;
    try {
      envelope = parseFragment(location.hash);
    } catch (e) {
      setState({
        kind: 'parse-error',
        message: e instanceof Error ? e.message : t('errors.generic'),
      });
      return;
    }
    if (!envelope) {
      setState({ kind: 'missing' });
      return;
    }
    if (envelope.m === 'pbkdf2') {
      setState({ kind: 'password-required', envelope });
      return;
    }
    void (async () => {
      try {
        const profile = await decryptProfile(envelope!);
        const validated = MedicalProfileSchema.parse(profile);
        setState({ kind: 'decrypted', profile: validated });
        if (validated.primaryLanguage) setReadingLang(validated.primaryLanguage);
      } catch (e) {
        setState({
          kind: 'parse-error',
          message: e instanceof Error ? e.message : t('errors.generic'),
        });
      }
    })();
  }, [location.hash, t]);

  const onPasswordSubmit = async (password: string) => {
    if (state.kind !== 'password-required') return;
    setPwError(null);
    try {
      const profile = await decryptProfile(state.envelope, { password });
      const validated = MedicalProfileSchema.parse(profile);
      setState({ kind: 'decrypted', profile: validated });
      if (validated.primaryLanguage) setReadingLang(validated.primaryLanguage);
    } catch (e) {
      if (e instanceof DecryptionError || e instanceof PasswordRequiredError) {
        setPwError(t('view.decryptError'));
      } else {
        setPwError(e instanceof Error ? e.message : t('errors.generic'));
      }
    }
  };

  if (state.kind === 'idle') return null;
  if (state.kind === 'missing') return <ViewerEmpty />;
  if (state.kind === 'parse-error') return <ViewerError message={state.message} />;
  if (state.kind === 'password-required') {
    return <PasswordPrompt error={pwError} onSubmit={onPasswordSubmit} />;
  }
  return (
    <ViewerProfile
      profile={state.profile}
      readingLang={readingLang}
      onChangeReadingLang={setReadingLang}
    />
  );
}

// ---------------------------------------------------------------------------
function ViewerEmpty() {
  const { t } = useTranslation();
  return (
    <div className="card p-8 text-center">
      <LifeCardLogo className="mx-auto h-16 w-16 mb-3" />
      <h1 className="text-xl font-semibold">{t('view.title')}</h1>
      <p className="mt-2 text-ink-500">{t('view.missingPayload')}</p>
    </div>
  );
}

function ViewerError({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <div className="card p-8 text-center">
      <h1 className="text-xl font-semibold text-rose-600">{t('errors.generic')}</h1>
      <p className="mt-2 text-sm text-ink-500 break-all">{message}</p>
      <a className="btn-secondary mt-4" href="/">
        {t('errors.tryAgain')}
      </a>
    </div>
  );
}

function PasswordPrompt({
  error,
  onSubmit,
}: {
  error: string | null;
  onSubmit: (pw: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="card max-w-md mx-auto p-6 mt-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await onSubmit(pw);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="text-xl font-semibold">{t('view.title')}</h1>
      <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">{t('view.passwordPrompt')}</p>
      <label htmlFor="vpw" className="label mt-4">
        {t('view.passwordPlaceholder')}
      </label>
      <input
        id="vpw"
        type="password"
        autoFocus
        autoComplete="current-password"
        className={`input ${error ? 'input-error' : ''}`}
        value={pw}
        onChange={(e) => setPw(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      <button type="submit" className="btn-primary mt-4 w-full" disabled={busy || pw.length === 0}>
        {busy ? '…' : t('view.decrypt')}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------
function ViewerProfile({
  profile,
  readingLang,
  onChangeReadingLang,
}: {
  profile: MedicalProfile;
  readingLang: LangCode;
  onChangeReadingLang: (l: LangCode) => void;
}) {
  const { t } = useTranslation();

  const bloodLabel = useMemo(
    () => (profile.bloodType === 'unknown' ? t('blood.unknown') : profile.bloodType),
    [profile.bloodType, t],
  );

  return (
    <article className="space-y-4 animate-fade-in-up">
      {/* Hero card */}
      <header className="card p-6 bg-gradient-to-br from-brand-600 to-brand-800 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-brand-100/80">
              {t('view.title')}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">{profile.fullName}</h1>
            {profile.dateOfBirth && (
              <p className="text-sm text-brand-100/90 mt-1">
                {t('view.fields.born')}: {profile.dateOfBirth}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs text-brand-100/80">{t('view.fields.bloodType')}</p>
            <p className="text-3xl font-extrabold">{bloodLabel}</p>
            <p className="text-xs text-brand-100/80 mt-1">
              {t('view.fields.organDonor')}:{' '}
              <span className="font-medium">
                {profile.organDonor ? t('view.fields.yes') : t('view.fields.no')}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span className="text-xs text-brand-100/80">{t('view.translateTo')}:</span>
          <div className="flex gap-1">
            {SUPPORTED_LANGUAGES.map((lng) => (
              <button
                key={lng}
                type="button"
                onClick={() => onChangeReadingLang(lng)}
                aria-pressed={lng === readingLang}
                className={`text-[11px] uppercase font-semibold rounded px-2 py-0.5 ${
                  lng === readingLang
                    ? 'bg-white text-brand-700'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                {lng}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs italic text-brand-100/80">{t('view.subtitle')}</p>
      </header>

      <Section title={t('view.fields.allergies')} items={profile.allergies} lang={readingLang} highlight />
      <Section title={t('view.fields.conditions')} items={profile.chronicConditions} lang={readingLang} />
      <Section title={t('view.fields.medications')} items={profile.medications} lang={readingLang} />

      {hasAnyLanguage(profile.notes) && (
        <section className="card p-4">
          <h2 className="text-sm font-semibold uppercase text-ink-500 mb-1">
            {t('view.fields.notes')}
          </h2>
          <p className="text-sm whitespace-pre-wrap">{pickLocalized(profile.notes, readingLang)}</p>
        </section>
      )}

      <section className="card p-4">
        <h2 className="text-sm font-semibold uppercase text-ink-500 mb-2">
          {t('view.fields.contacts')}
        </h2>
        <ul className="divide-y divide-ink-200 dark:divide-ink-800">
          {profile.emergencyContacts.map((c, idx) => (
            <li key={idx} className="flex items-center justify-between gap-3 py-2">
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="text-xs text-ink-500">
                  {pickLocalized(c.relationship, readingLang)}
                </div>
              </div>
              <a
                href={`tel:${c.phone}`}
                className="btn-primary text-sm"
                aria-label={`${t('view.callContact')} ${c.name}`}
              >
                📞 {t('view.callContact')}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-center text-[11px] text-ink-400">
        Schema v{profile.schemaVersion} · Updated {new Date(profile.updatedAt).toLocaleString()}
      </p>

      {/* Defensive: ensure all blood types render the same way after schema migrations. */}
      <noscript>{BLOOD_TYPES.join(' ')}</noscript>
    </article>
  );
}

function Section({
  title,
  items,
  lang,
  highlight,
}: {
  title: string;
  items: LocalizedString[];
  lang: LangCode;
  highlight?: boolean;
}) {
  if (!items || items.length === 0) return null;
  return (
    <section className={`card p-4 ${highlight ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/30' : ''}`}>
      <h2 className="text-sm font-semibold uppercase text-ink-500 mb-2">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((it, i) => {
          const text = pickLocalized(it, lang);
          if (!text) return null;
          return (
            <li
              key={i}
              className={`chip ${
                highlight
                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-100'
                  : ''
              }`}
            >
              {text}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
