/**
 * Core domain types for LifeCard-QR.
 *
 * The shape here is the single source of truth that gets:
 *  - validated by Zod (`src/schemas/medical.ts`)
 *  - encrypted via AES-GCM 256 (`src/utils/crypto.ts`)
 *  - rendered into a jsPDF wallet card / wallpaper (`src/utils/generator.ts`)
 *  - encoded into a self-contained QR URL fragment (`src/utils/url.ts`)
 *
 * IMPORTANT: every change to this shape MUST bump `MEDICAL_PROFILE_SCHEMA_VERSION`
 * and provide a forward-compatible migration in `src/utils/storage.ts` so that
 * older QR codes printed on plastic cards keep decoding.
 */

export const MEDICAL_PROFILE_SCHEMA_VERSION = 1 as const;

export const SUPPORTED_LANGUAGES = ['en', 'ru', 'uz'] as const;
export type LangCode = (typeof SUPPORTED_LANGUAGES)[number];

/**
 * A short text localized into one or more of the supported languages.
 * At least one language MUST be present (enforced at the Zod layer).
 */
export type LocalizedString = Partial<Record<LangCode, string>>;

export const BLOOD_TYPES = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
  'unknown',
] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

export interface EmergencyContact {
  /** Display name (single-language; names rarely need translation). */
  name: string;
  /** Relationship to the patient, localized. e.g. {en: "spouse", ru: "супруг"} */
  relationship: LocalizedString;
  /** Phone number in E.164 (`+<country><number>`). */
  phone: string;
}

export interface MedicalProfile {
  schemaVersion: typeof MEDICAL_PROFILE_SCHEMA_VERSION;
  /** ISO timestamp of last edit (UTC). */
  updatedAt: string;
  /**
   * The language the patient prefers to be addressed in. Used as the
   * fallback display language on the public viewer and PDF.
   */
  primaryLanguage: LangCode;

  fullName: string;
  /** ISO date `YYYY-MM-DD`. Optional for privacy. */
  dateOfBirth?: string;
  bloodType: BloodType;
  organDonor: boolean;

  /** Doctor-confirmed conditions, localized. */
  chronicConditions: LocalizedString[];
  /** Known allergies (drug, food, environmental). */
  allergies: LocalizedString[];
  /** Current medications and dosages. */
  medications: LocalizedString[];

  /** 1..3 emergency contacts, in priority order. */
  emergencyContacts: EmergencyContact[];

  /** Free-form notes for first responders (e.g. "wears insulin pump"). */
  notes?: LocalizedString;
}

/**
 * Wire format for the encrypted QR payload. Stored entirely in a URL fragment
 * (`#...`) so it is NEVER transmitted to the origin server.
 */
export interface EncryptedEnvelope {
  /** Envelope format version. */
  v: 1;
  /** AES-GCM ciphertext, base64url. */
  ct: string;
  /** 96-bit IV, base64url. */
  iv: string;
  /**
   * Either the raw 256-bit AES key (base64url), or a PBKDF2 salt (base64url)
   * if `mode === 'pbkdf2'`. The viewer uses `mode` to decide.
   */
  k: string;
  /** Key delivery mode. */
  m: 'raw' | 'pbkdf2';
  /** PBKDF2 iteration count when m === 'pbkdf2'. */
  it?: number;
}
