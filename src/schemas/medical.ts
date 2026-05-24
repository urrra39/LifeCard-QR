/**
 * Zod schemas for the medical profile. These are enforced at every boundary:
 *
 *  - `MedicalProfileSchema.parse()` before encryption (CreatePage)
 *  - `MedicalProfileSchema.parse()` after decryption (ViewPage)
 *
 * Any data that survives this gate is guaranteed to be well-typed at runtime.
 *
 * The schema is intentionally strict (`.strict()` on objects) so unexpected
 * fields are rejected — this is a defense-in-depth measure against tampered
 * QR payloads.
 */
import { z } from 'zod';

import {
  BLOOD_TYPES,
  MEDICAL_PROFILE_SCHEMA_VERSION,
  SUPPORTED_LANGUAGES,
} from '@/types';

const trimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `Must be at most ${max} characters` });

export const LangCodeSchema = z.enum(SUPPORTED_LANGUAGES);

/**
 * A localized string with at least one non-empty language entry.
 */
export const LocalizedStringSchema = z
  .object({
    en: trimmedString(140).optional(),
    ru: trimmedString(140).optional(),
    uz: trimmedString(140).optional(),
  })
  .strict()
  .refine(
    (v) => SUPPORTED_LANGUAGES.some((l) => (v[l] ?? '').length > 0),
    { message: 'At least one language must be filled in.' },
  );

export const BloodTypeSchema = z.enum(BLOOD_TYPES);

/**
 * E.164 phone number: `+` followed by 7..15 digits.
 * Examples: +998901234567, +14155552671.
 */
const PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, {
    message: 'Phone must be in E.164 format, e.g. +998901234567',
  });

export const EmergencyContactSchema = z
  .object({
    name: trimmedString(80).min(1, 'Name is required'),
    relationship: LocalizedStringSchema,
    phone: PhoneSchema,
  })
  .strict();

const IsoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Date must be ISO format YYYY-MM-DD',
  })
  .refine(
    (v) => {
      const d = new Date(`${v}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return false;
      // Reject obviously bogus dates (before 1900 or in the future).
      const year = d.getUTCFullYear();
      const now = new Date();
      return year >= 1900 && d.getTime() <= now.getTime();
    },
    { message: 'Date of birth must be a real date in the past.' },
  )
  .optional();

export const MedicalProfileSchema = z
  .object({
    schemaVersion: z.literal(MEDICAL_PROFILE_SCHEMA_VERSION),
    updatedAt: z.string().datetime({ offset: true }),
    primaryLanguage: LangCodeSchema,

    fullName: trimmedString(120).min(1, 'Full name is required'),
    dateOfBirth: IsoDateSchema,
    bloodType: BloodTypeSchema,
    organDonor: z.boolean(),

    chronicConditions: z.array(LocalizedStringSchema).max(20),
    allergies: z.array(LocalizedStringSchema).max(20),
    medications: z.array(LocalizedStringSchema).max(20),

    emergencyContacts: z
      .array(EmergencyContactSchema)
      .min(1, 'At least one emergency contact is required.')
      .max(3, 'A LifeCard supports at most 3 emergency contacts.'),

    notes: LocalizedStringSchema.optional(),
  })
  .strict();

export type MedicalProfileInput = z.input<typeof MedicalProfileSchema>;
export type MedicalProfileOutput = z.output<typeof MedicalProfileSchema>;

/**
 * Zod schema for the encrypted-envelope JSON that lives in the URL fragment.
 * Validating this BEFORE attempting any cryptographic operation prevents
 * malformed input from reaching the Web Crypto API.
 */
export const EncryptedEnvelopeSchema = z
  .object({
    v: z.literal(1),
    ct: z.string().min(1),
    iv: z.string().min(1),
    k: z.string().min(1),
    m: z.enum(['raw', 'pbkdf2']),
    it: z.number().int().positive().optional(),
  })
  .strict()
  .refine((env) => env.m === 'raw' || (env.it ?? 0) >= 100_000, {
    message: 'PBKDF2 iteration count must be at least 100,000',
  });
