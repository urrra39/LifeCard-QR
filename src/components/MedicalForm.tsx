import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LocalizedTextInput } from '@/components/LocalizedTextInput';
import { StepIndicator } from '@/components/StepIndicator';
import { useMedicalProfile } from '@/hooks/useMedicalProfile';
import {
  EmergencyContactSchema,
  LocalizedStringSchema,
  MedicalProfileSchema,
} from '@/schemas/medical';
import {
  BLOOD_TYPES,
  SUPPORTED_LANGUAGES,
  type BloodType,
  type EmergencyContact,
  type LangCode,
  type LocalizedString,
  type MedicalProfile,
} from '@/types';

export interface MedicalFormSubmission {
  profile: MedicalProfile;
  password?: string;
}

interface MedicalFormProps {
  onSubmit: (data: MedicalFormSubmission) => void | Promise<void>;
  submitting?: boolean;
}

type FieldErrors = Record<string, string | undefined>;

const MIN_PASSWORD_LENGTH = 8;

const STEP_IDS = ['identity', 'medical', 'contacts', 'review'] as const;
type StepId = (typeof STEP_IDS)[number];

export function MedicalForm({ onSubmit, submitting = false }: MedicalFormProps) {
  const { t } = useTranslation();
  const { profile, update, reset } = useMedicalProfile();
  const [stepIdx, setStepIdx] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [activeLang, setActiveLang] = useState<LangCode>(profile.primaryLanguage);
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [globalError, setGlobalError] = useState<string | null>(null);

  const steps = useMemo(
    () =>
      STEP_IDS.map((id) => ({
        id,
        label: t(`form.steps.${id}` as const),
      })),
    [t],
  );

  // ---------------------------------------------------------------- helpers
  const validateStep = useCallback(
    (idx: number): { ok: boolean; errors: FieldErrors } => {
      const e: FieldErrors = {};
      const id: StepId = STEP_IDS[idx]!;
      if (id === 'identity') {
        if (!profile.fullName.trim()) e.fullName = 'required';
        if (profile.dateOfBirth) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.dateOfBirth)) e.dateOfBirth = 'invalid';
        }
      }
      if (id === 'medical') {
        // Each free-text list item must have at least one language filled.
        (['chronicConditions', 'allergies', 'medications'] as const).forEach((list) => {
          profile[list].forEach((item, i) => {
            const r = LocalizedStringSchema.safeParse(item);
            if (!r.success) e[`${list}.${i}`] = r.error.errors[0]?.message ?? 'invalid';
          });
        });
        if (profile.notes) {
          const r = LocalizedStringSchema.safeParse(profile.notes);
          if (!r.success) e.notes = r.error.errors[0]?.message ?? 'invalid';
        }
      }
      if (id === 'contacts') {
        if (profile.emergencyContacts.length === 0) e.emergencyContacts = 'required';
        profile.emergencyContacts.forEach((c, i) => {
          const r = EmergencyContactSchema.safeParse(c);
          if (!r.success) {
            r.error.errors.forEach((zerr) => {
              const path = zerr.path.join('.');
              e[`contact.${i}.${path}`] = zerr.message;
            });
          }
        });
      }
      if (id === 'review') {
        if (password) {
          if (password.length < MIN_PASSWORD_LENGTH)
            e.password = t('form.errors.passwordTooShort');
          if (password !== passwordConfirm) e.passwordConfirm = t('form.errors.passwordMismatch');
        }
      }
      return { ok: Object.keys(e).length === 0, errors: e };
    },
    [password, passwordConfirm, profile, t],
  );

  const goNext = () => {
    const { ok, errors: e } = validateStep(stepIdx);
    setErrors(e);
    if (!ok) {
      setGlobalError(t('form.errors.fixErrors'));
      return;
    }
    setGlobalError(null);
    setStepIdx((s) => Math.min(s + 1, STEP_IDS.length - 1));
  };
  const goBack = () => {
    setGlobalError(null);
    setErrors({});
    setStepIdx((s) => Math.max(s - 1, 0));
  };

  const handleSubmit = async () => {
    // Validate every step end-to-end.
    for (let i = 0; i < STEP_IDS.length; i++) {
      const r = validateStep(i);
      if (!r.ok) {
        setStepIdx(i);
        setErrors(r.errors);
        setGlobalError(t('form.errors.fixErrors'));
        return;
      }
    }
    // Final strict validation via Zod.
    const final: MedicalProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
    };
    const parsed = MedicalProfileSchema.safeParse(final);
    if (!parsed.success) {
      setGlobalError(parsed.error.errors[0]?.message ?? t('form.errors.fixErrors'));
      return;
    }
    setGlobalError(null);
    await onSubmit({
      profile: parsed.data,
      password: password.length > 0 ? password : undefined,
    });
  };

  // ---------------------------------------------------------------- render
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (stepIdx < STEP_IDS.length - 1) goNext();
        else void handleSubmit();
      }}
      className="card p-5 sm:p-7 animate-fade-in-up"
      noValidate
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{t('form.title')}</h2>
        <span className="text-xs text-ink-500">
          {t('form.stepOf', { current: stepIdx + 1, total: STEP_IDS.length })}
        </span>
      </div>

      <StepIndicator steps={steps} current={stepIdx} onJump={setStepIdx} />

      {STEP_IDS[stepIdx] === 'identity' && (
        <IdentityStep
          profile={profile}
          update={update}
          errors={errors}
        />
      )}
      {STEP_IDS[stepIdx] === 'medical' && (
        <MedicalStep
          profile={profile}
          update={update}
          activeLang={activeLang}
          setActiveLang={setActiveLang}
          errors={errors}
        />
      )}
      {STEP_IDS[stepIdx] === 'contacts' && (
        <ContactsStep
          profile={profile}
          update={update}
          activeLang={activeLang}
          setActiveLang={setActiveLang}
          errors={errors}
        />
      )}
      {STEP_IDS[stepIdx] === 'review' && (
        <ReviewStep
          password={password}
          setPassword={setPassword}
          passwordConfirm={passwordConfirm}
          setPasswordConfirm={setPasswordConfirm}
          errors={errors}
        />
      )}

      {globalError && (
        <p className="mt-4 rounded-md bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
          {globalError}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            if (confirm('Reset the form and clear the local draft?')) reset();
          }}
        >
          ⟲ Reset
        </button>
        <div className="flex items-center gap-2">
          {stepIdx > 0 && (
            <button type="button" className="btn-secondary" onClick={goBack}>
              ← {t('form.actions.back')}
            </button>
          )}
          {stepIdx < STEP_IDS.length - 1 ? (
            <button type="submit" className="btn-primary">
              {t('form.actions.next')} →
            </button>
          ) : (
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? '…' : t('form.actions.save')}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

// =====================================================================
// Step 1 — Identity
// =====================================================================
interface IdentityStepProps {
  profile: MedicalProfile;
  update: (u: (p: MedicalProfile) => MedicalProfile) => void;
  errors: FieldErrors;
}

function IdentityStep({ profile, update, errors }: IdentityStepProps) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="fullName" className="label">
          {t('form.fields.fullName')} <span className="text-rose-500">*</span>
        </label>
        <input
          id="fullName"
          type="text"
          value={profile.fullName}
          onChange={(e) => update((p) => ({ ...p, fullName: e.target.value }))}
          placeholder={t('form.fields.fullNamePlaceholder')}
          className={`input ${errors.fullName ? 'input-error' : ''}`}
          autoComplete="name"
          required
        />
        {errors.fullName && <p className="error">{t('form.fields.fullName')}</p>}
      </div>

      <div>
        <label htmlFor="dob" className="label">
          {t('form.fields.dateOfBirth')}
        </label>
        <input
          id="dob"
          type="date"
          value={profile.dateOfBirth ?? ''}
          onChange={(e) =>
            update((p) => ({
              ...p,
              dateOfBirth: e.target.value || undefined,
            }))
          }
          className={`input ${errors.dateOfBirth ? 'input-error' : ''}`}
          max={new Date().toISOString().slice(0, 10)}
        />
        <p className="help">{t('form.fields.dateOfBirthHelp')}</p>
      </div>

      <div>
        <label htmlFor="lang" className="label">
          {t('form.fields.primaryLanguage')}
        </label>
        <select
          id="lang"
          value={profile.primaryLanguage}
          onChange={(e) =>
            update((p) => ({ ...p, primaryLanguage: e.target.value as LangCode }))
          }
          className="input"
        >
          {SUPPORTED_LANGUAGES.map((lng) => (
            <option key={lng} value={lng}>
              {t(`languages.${lng}`)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="blood" className="label">
          {t('form.fields.bloodType')}
        </label>
        <select
          id="blood"
          value={profile.bloodType}
          onChange={(e) => update((p) => ({ ...p, bloodType: e.target.value as BloodType }))}
          className="input"
        >
          {BLOOD_TYPES.map((b) => (
            <option key={b} value={b}>
              {b === 'unknown' ? t('blood.unknown') : b}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={profile.organDonor}
            onChange={(e) => update((p) => ({ ...p, organDonor: e.target.checked }))}
            className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
          />
          <span>{t('form.fields.organDonor')}</span>
        </label>
      </div>
    </div>
  );
}

// =====================================================================
// Step 2 — Medical
// =====================================================================
interface MedicalStepProps {
  profile: MedicalProfile;
  update: (u: (p: MedicalProfile) => MedicalProfile) => void;
  activeLang: LangCode;
  setActiveLang: (l: LangCode) => void;
  errors: FieldErrors;
}

function MedicalStep({ profile, update, activeLang, setActiveLang, errors }: MedicalStepProps) {
  const { t } = useTranslation();

  const renderList = (
    field: 'chronicConditions' | 'allergies' | 'medications',
    label: string,
    help: string,
    placeholder?: string,
  ) => {
    const items = profile[field];
    return (
      <fieldset className="rounded-xl border border-ink-200 dark:border-ink-800 p-4">
        <legend className="px-1 text-sm font-semibold">{label}</legend>
        <p className="help mb-2">{help}</p>
        <div className="space-y-2">
          {items.length === 0 && (
            <p className="text-xs italic text-ink-500">— {t('form.fields.addItem')} —</p>
          )}
          {items.map((item, idx) => (
            <div key={`${field}-${idx}`} className="flex items-start gap-2">
              <div className="flex-1">
                <LocalizedTextInput
                  value={item}
                  onChange={(next) =>
                    update((p) => {
                      const arr = [...p[field]];
                      arr[idx] = next;
                      return { ...p, [field]: arr };
                    })
                  }
                  activeLang={activeLang}
                  onActiveLangChange={setActiveLang}
                  placeholder={placeholder}
                  ariaLabel={`${label} #${idx + 1}`}
                />
                {errors[`${field}.${idx}`] && (
                  <p className="error">{errors[`${field}.${idx}`]}</p>
                )}
              </div>
              <button
                type="button"
                className="btn-ghost shrink-0"
                onClick={() =>
                  update((p) => ({
                    ...p,
                    [field]: p[field].filter((_, i) => i !== idx),
                  }))
                }
                aria-label={t('form.fields.removeItem')}
                title={t('form.fields.removeItem')}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn-secondary mt-3"
          onClick={() =>
            update((p) => ({
              ...p,
              [field]: [...p[field], { [activeLang]: '' } as LocalizedString],
            }))
          }
          disabled={items.length >= 20}
        >
          + {t('form.fields.addItem')}
        </button>
      </fieldset>
    );
  };

  return (
    <div className="space-y-5">
      <p className="rounded-md bg-ink-50 dark:bg-ink-900 px-3 py-2 text-xs text-ink-600 dark:text-ink-300">
        {t('form.languageNote')}
      </p>

      {renderList(
        'chronicConditions',
        t('form.fields.chronicConditions'),
        t('form.fields.chronicConditionsHelp'),
      )}
      {renderList('allergies', t('form.fields.allergies'), t('form.fields.allergiesHelp'))}
      {renderList(
        'medications',
        t('form.fields.medications'),
        t('form.fields.medicationsHelp'),
      )}

      <fieldset className="rounded-xl border border-ink-200 dark:border-ink-800 p-4">
        <legend className="px-1 text-sm font-semibold">{t('form.fields.notes')}</legend>
        <p className="help mb-2">{t('form.fields.notesHelp')}</p>
        <LocalizedTextInput
          value={profile.notes ?? {}}
          onChange={(next) =>
            update((p) => ({
              ...p,
              notes: Object.values(next).some((v) => (v ?? '').length > 0) ? next : undefined,
            }))
          }
          activeLang={activeLang}
          onActiveLangChange={setActiveLang}
          multiline
          ariaLabel={t('form.fields.notes')}
        />
        {errors.notes && <p className="error">{errors.notes}</p>}
      </fieldset>
    </div>
  );
}

// =====================================================================
// Step 3 — Contacts
// =====================================================================
interface ContactsStepProps {
  profile: MedicalProfile;
  update: (u: (p: MedicalProfile) => MedicalProfile) => void;
  activeLang: LangCode;
  setActiveLang: (l: LangCode) => void;
  errors: FieldErrors;
}

function ContactsStep({ profile, update, activeLang, setActiveLang, errors }: ContactsStepProps) {
  const { t } = useTranslation();

  const updateContact = (idx: number, patch: Partial<EmergencyContact>) =>
    update((p) => {
      const next = [...p.emergencyContacts];
      next[idx] = { ...next[idx]!, ...patch };
      return { ...p, emergencyContacts: next };
    });

  return (
    <div className="space-y-4">
      {profile.emergencyContacts.map((c, idx) => (
        <fieldset
          key={idx}
          className="rounded-xl border border-ink-200 dark:border-ink-800 p-4"
        >
          <legend className="px-1 text-sm font-semibold">
            {t('form.fields.emergencyContact', { n: idx + 1 })}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor={`c-name-${idx}`}>
                {t('form.fields.name')}
              </label>
              <input
                id={`c-name-${idx}`}
                className={`input ${errors[`contact.${idx}.name`] ? 'input-error' : ''}`}
                value={c.name}
                onChange={(e) => updateContact(idx, { name: e.target.value })}
                autoComplete="off"
              />
              {errors[`contact.${idx}.name`] && (
                <p className="error">{errors[`contact.${idx}.name`]}</p>
              )}
            </div>
            <div>
              <label className="label" htmlFor={`c-phone-${idx}`}>
                {t('form.fields.phone')}
              </label>
              <input
                id={`c-phone-${idx}`}
                className={`input ${errors[`contact.${idx}.phone`] ? 'input-error' : ''}`}
                value={c.phone}
                onChange={(e) => updateContact(idx, { phone: e.target.value })}
                placeholder={t('form.fields.phonePlaceholder')}
                inputMode="tel"
                autoComplete="tel"
              />
              {errors[`contact.${idx}.phone`] && (
                <p className="error">{errors[`contact.${idx}.phone`]}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="label">{t('form.fields.relationship')}</label>
              <LocalizedTextInput
                value={c.relationship}
                onChange={(next) => updateContact(idx, { relationship: next })}
                activeLang={activeLang}
                onActiveLangChange={setActiveLang}
                placeholder={t('form.fields.relationshipPlaceholder')}
                ariaLabel={t('form.fields.relationship')}
              />
              {errors[`contact.${idx}.relationship`] && (
                <p className="error">{errors[`contact.${idx}.relationship`]}</p>
              )}
            </div>
          </div>
          {profile.emergencyContacts.length > 1 && (
            <button
              type="button"
              className="btn-ghost mt-3 text-rose-600"
              onClick={() =>
                update((p) => ({
                  ...p,
                  emergencyContacts: p.emergencyContacts.filter((_, i) => i !== idx),
                }))
              }
            >
              {t('form.fields.removeItem')}
            </button>
          )}
        </fieldset>
      ))}
      {profile.emergencyContacts.length < 3 && (
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            update((p) => ({
              ...p,
              emergencyContacts: [
                ...p.emergencyContacts,
                { name: '', relationship: { en: '' }, phone: '' },
              ],
            }))
          }
        >
          + {t('form.fields.addContact')}
        </button>
      )}
    </div>
  );
}

// =====================================================================
// Step 4 — Review
// =====================================================================
interface ReviewStepProps {
  password: string;
  setPassword: (s: string) => void;
  passwordConfirm: string;
  setPasswordConfirm: (s: string) => void;
  errors: FieldErrors;
}

function ReviewStep({
  password,
  setPassword,
  passwordConfirm,
  setPasswordConfirm,
  errors,
}: ReviewStepProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <fieldset className="rounded-xl border border-ink-200 dark:border-ink-800 p-4">
        <legend className="px-1 text-sm font-semibold">
          {t('form.review.passwordTitle')}
        </legend>
        <p className="help mb-3">{t('form.review.passwordHelp')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pw" className="label">
              {t('form.review.password')}
            </label>
            <input
              id="pw"
              type="password"
              className={`input ${errors.password ? 'input-error' : ''}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
            />
            {errors.password && <p className="error">{errors.password}</p>}
          </div>
          <div>
            <label htmlFor="pw2" className="label">
              {t('form.review.confirmPassword')}
            </label>
            <input
              id="pw2"
              type="password"
              className={`input ${errors.passwordConfirm ? 'input-error' : ''}`}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              autoComplete="new-password"
            />
            {errors.passwordConfirm && (
              <p className="error">{errors.passwordConfirm}</p>
            )}
          </div>
        </div>
      </fieldset>

      <p className="text-xs text-ink-500">
        {t('form.review.summaryHelp')}
      </p>
    </div>
  );
}
