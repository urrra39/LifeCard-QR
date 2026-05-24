/**
 * Local persistence for the *in-progress draft* of a medical profile.
 *
 * We only ever persist DRAFT data, and only because the form is multi-step:
 * losing 5 minutes of typing because a tab was reloaded would be unacceptable.
 *
 * The persisted blob is the same Zod-validated shape as the one we encrypt;
 * it lives in `localStorage` under a single key. There is **no** sync to any
 * remote backend. Users can wipe the draft from the form's "Reset" action.
 *
 * If you fork LifeCard-QR and store sensitive data here, consider encrypting
 * it with a passphrase too — but the trade-off (extra UX friction) was judged
 * not worth it for in-progress drafts on a device the user already trusts.
 */
import type { MedicalProfile } from '@/types';
import { MEDICAL_PROFILE_SCHEMA_VERSION, SUPPORTED_LANGUAGES } from '@/types';
import { MedicalProfileSchema } from '@/schemas/medical';

const DRAFT_KEY = 'lifecard.draft.v1';

export function emptyProfile(): MedicalProfile {
  return {
    schemaVersion: MEDICAL_PROFILE_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    primaryLanguage: SUPPORTED_LANGUAGES[0],
    fullName: '',
    bloodType: 'unknown',
    organDonor: false,
    chronicConditions: [],
    allergies: [],
    medications: [],
    emergencyContacts: [{ name: '', relationship: { en: '' }, phone: '' }],
  };
}

export function loadDraft(): MedicalProfile | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(DRAFT_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    // Don't strict-validate; partial drafts are normal. Just shape-check.
    if ((parsed as { schemaVersion?: number }).schemaVersion !== MEDICAL_PROFILE_SCHEMA_VERSION) {
      return null;
    }
    return parsed as MedicalProfile;
  } catch {
    return null;
  }
}

export function saveDraft(profile: MedicalProfile): void {
  if (typeof localStorage === 'undefined') return;
  const next: MedicalProfile = { ...profile, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
  } catch {
    // Quota exceeded or storage disabled (private mode). Silently ignore;
    // the form still works, just without auto-save.
  }
}

export function clearDraft(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(DRAFT_KEY);
}

/**
 * Run the strict Zod validator against a profile. Used right before encryption.
 */
export function validateProfile(profile: MedicalProfile): MedicalProfile {
  return MedicalProfileSchema.parse(profile);
}
