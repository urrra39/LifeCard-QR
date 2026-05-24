/**
 * Client-side cryptography for LifeCard-QR.
 *
 * Threat model summary (full version in SECURITY.md):
 *  - All medical data is encrypted with AES-GCM 256 in the browser using the
 *    native Web Crypto API. Plaintext NEVER leaves the device.
 *  - The encrypted envelope is encoded into the URL fragment (`#…`) of the
 *    QR code; URL fragments are NOT sent to servers, so even our own origin
 *    cannot read it.
 *  - Two key delivery modes are supported:
 *      "raw"     — random 256-bit key embedded in the QR fragment itself.
 *                  Whoever scans the QR can decrypt. Maximum convenience.
 *      "pbkdf2"  — only a PBKDF2 salt is in the QR; the responder has to
 *                  enter the password the patient agreed on. Higher security,
 *                  lower usability.
 *
 * Algorithms:
 *   AES-GCM, 256-bit key, 96-bit IV (random per encryption). 128-bit auth tag
 *   (the default for AES-GCM in WebCrypto). PBKDF2-HMAC-SHA-256 with
 *   ≥ 600,000 iterations (OWASP 2023 recommendation) for password derivation.
 */

import {
  base64UrlToBytes,
  bytesToBase64Url,
  bytesToString,
  stringToBytes,
} from '@/utils/base64';
import type { EncryptedEnvelope, MedicalProfile } from '@/types';

/** OWASP-recommended minimum for PBKDF2-HMAC-SHA-256 (2023). */
export const PBKDF2_DEFAULT_ITERATIONS = 600_000;
/** AES-GCM standard recommends a 96-bit (12-byte) IV. */
const IV_BYTES = 12;
/** PBKDF2 salt length. 16 bytes is plenty for non-rainbow-table attacks. */
const SALT_BYTES = 16;

function getCrypto(): Crypto {
  // `globalThis.crypto.subtle` is available in all modern browsers and
  // in Node.js 19+. Throw a clear error if missing instead of letting
  // a confusing `undefined` propagate.
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto API is not available in this environment.');
  }
  return c;
}

function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  getCrypto().getRandomValues(out);
  return out;
}

/**
 * TS 5.7+ tightened `Uint8Array` to be generic over its backing buffer.
 * Web Crypto's `BufferSource` requires `ArrayBufferView<ArrayBuffer>`, but
 * `new Uint8Array(arrayBufferLike)` widens to `Uint8Array<ArrayBufferLike>`.
 * This helper centralizes the cast — runtime is identical, types are appeased.
 */
function bs(u: Uint8Array): BufferSource {
  return u as unknown as BufferSource;
}

// ---------------------------------------------------------------------------
// Key generation / derivation
// ---------------------------------------------------------------------------

/** Generate a fresh, random 256-bit AES-GCM key (extractable). */
export async function generateAesKey(): Promise<CryptoKey> {
  return getCrypto().subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
}

export async function exportRawKey(key: CryptoKey): Promise<Uint8Array> {
  const buf = await getCrypto().subtle.exportKey('raw', key);
  return new Uint8Array(buf);
}

export async function importRawKey(raw: Uint8Array): Promise<CryptoKey> {
  return getCrypto().subtle.importKey(
    'raw',
    bs(raw),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function deriveKeyFromPassword(
  password: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_DEFAULT_ITERATIONS,
): Promise<CryptoKey> {
  if (password.length === 0) throw new Error('Password must not be empty.');
  const baseKey = await getCrypto().subtle.importKey(
    'raw',
    bs(stringToBytes(password.normalize('NFKC'))),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );
  return getCrypto().subtle.deriveKey(
    { name: 'PBKDF2', salt: bs(salt), iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

// ---------------------------------------------------------------------------
// Low-level encrypt / decrypt
// ---------------------------------------------------------------------------

export interface CipherBlob {
  iv: Uint8Array;
  ciphertext: Uint8Array;
}

export async function encryptBytes(plaintext: Uint8Array, key: CryptoKey): Promise<CipherBlob> {
  const iv = randomBytes(IV_BYTES);
  const ct = await getCrypto().subtle.encrypt(
    { name: 'AES-GCM', iv: bs(iv) },
    key,
    bs(plaintext),
  );
  return { iv, ciphertext: new Uint8Array(ct) };
}

export async function decryptBytes(blob: CipherBlob, key: CryptoKey): Promise<Uint8Array> {
  const pt = await getCrypto().subtle.decrypt(
    { name: 'AES-GCM', iv: bs(blob.iv) },
    key,
    bs(blob.ciphertext),
  );
  return new Uint8Array(pt);
}

// ---------------------------------------------------------------------------
// High-level profile encryption (envelope)
// ---------------------------------------------------------------------------

export interface EncryptOptions {
  /** If provided, a PBKDF2 envelope is produced and the password is required to decrypt. */
  password?: string;
  /** PBKDF2 iterations override (default = OWASP minimum). */
  iterations?: number;
}

/**
 * Serialize and encrypt a `MedicalProfile`. Returns both the wire envelope
 * (safe to embed in a URL fragment) and a `decryptUrl` helper hint.
 */
export async function encryptProfile(
  profile: MedicalProfile,
  options: EncryptOptions = {},
): Promise<EncryptedEnvelope> {
  const json = JSON.stringify(profile);
  const plaintext = stringToBytes(json);

  if (options.password && options.password.length > 0) {
    const salt = randomBytes(SALT_BYTES);
    const iterations = options.iterations ?? PBKDF2_DEFAULT_ITERATIONS;
    const key = await deriveKeyFromPassword(options.password, salt, iterations);
    const { iv, ciphertext } = await encryptBytes(plaintext, key);
    return {
      v: 1,
      m: 'pbkdf2',
      ct: bytesToBase64Url(ciphertext),
      iv: bytesToBase64Url(iv),
      k: bytesToBase64Url(salt),
      it: iterations,
    };
  }

  const key = await generateAesKey();
  const raw = await exportRawKey(key);
  const { iv, ciphertext } = await encryptBytes(plaintext, key);
  return {
    v: 1,
    m: 'raw',
    ct: bytesToBase64Url(ciphertext),
    iv: bytesToBase64Url(iv),
    k: bytesToBase64Url(raw),
  };
}

export interface DecryptOptions {
  /** Required when envelope.m === 'pbkdf2'. Ignored otherwise. */
  password?: string;
}

export async function decryptProfile(
  envelope: EncryptedEnvelope,
  options: DecryptOptions = {},
): Promise<MedicalProfile> {
  const iv = base64UrlToBytes(envelope.iv);
  const ciphertext = base64UrlToBytes(envelope.ct);
  let key: CryptoKey;

  if (envelope.m === 'pbkdf2') {
    if (!options.password) {
      throw new PasswordRequiredError('Password required to decrypt this LifeCard.');
    }
    const salt = base64UrlToBytes(envelope.k);
    key = await deriveKeyFromPassword(options.password, salt, envelope.it ?? PBKDF2_DEFAULT_ITERATIONS);
  } else {
    key = await importRawKey(base64UrlToBytes(envelope.k));
  }

  let plaintext: Uint8Array;
  try {
    plaintext = await decryptBytes({ iv, ciphertext }, key);
  } catch {
    throw new DecryptionError('Authentication failed: wrong key or tampered ciphertext.');
  }

  const json = bytesToString(plaintext);
  const parsed = JSON.parse(json) as MedicalProfile;
  return parsed;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class PasswordRequiredError extends Error {
  override name = 'PasswordRequiredError';
}
export class DecryptionError extends Error {
  override name = 'DecryptionError';
}
