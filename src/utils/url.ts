/**
 * URL fragment encoding for LifeCard-QR.
 *
 * Why the fragment? Per RFC 3986 §3.5, the fragment identifier is processed
 * exclusively by the user agent and is **never sent in HTTP requests**.
 * That means the encrypted envelope is invisible to:
 *   - the origin server hosting LifeCard-QR
 *   - any CDN or proxy in between
 *   - server-side analytics, logs, and Referer headers (when properly stripped)
 *
 * The encoding is `#p=<base64url(JSON(envelope))>`. We use a `p=`
 * prefix so the fragment is forward-compatible (we can later add `&debug=1`
 * style flags without breaking older QR codes).
 */
import { base64UrlToBytes, bytesToBase64Url, bytesToString, stringToBytes } from '@/utils/base64';
import { EncryptedEnvelopeSchema } from '@/schemas/medical';
import type { EncryptedEnvelope } from '@/types';

const FRAGMENT_PARAM = 'p';

export interface BuildViewerUrlOptions {
  /** Origin to use; defaults to the running app's origin. */
  origin?: string;
  /** Path on which the viewer is mounted (default `/v`). */
  viewerPath?: string;
}

export function encodeEnvelope(envelope: EncryptedEnvelope): string {
  const json = JSON.stringify(envelope);
  return bytesToBase64Url(stringToBytes(json));
}

export function decodeEnvelope(token: string): EncryptedEnvelope {
  const json = bytesToString(base64UrlToBytes(token));
  const raw = JSON.parse(json);
  return EncryptedEnvelopeSchema.parse(raw);
}

export function buildViewerUrl(
  envelope: EncryptedEnvelope,
  options: BuildViewerUrlOptions = {},
): string {
  const origin =
    options.origin ?? (typeof window !== 'undefined' ? window.location.origin : 'https://localhost');
  const viewerPath = options.viewerPath ?? '/v';
  const token = encodeEnvelope(envelope);
  return `${origin}${viewerPath}#${FRAGMENT_PARAM}=${token}`;
}

/**
 * Parse a URL fragment as written by `buildViewerUrl`. Accepts either the
 * raw fragment (`#p=…`, `p=…`) or a full URL.
 *
 * Returns `null` if no envelope is present so callers can handle the
 * "freshly opened viewer with no link yet" case gracefully.
 */
export function parseFragment(input: string): EncryptedEnvelope | null {
  let hash = input;
  // Accept full URLs.
  try {
    const u = new URL(input);
    hash = u.hash;
  } catch {
    /* not a URL; treat as bare fragment */
  }
  if (!hash) return null;
  const trimmed = hash.replace(/^#/, '');
  if (!trimmed) return null;

  const params = new URLSearchParams(trimmed);
  const token = params.get(FRAGMENT_PARAM);
  if (!token) return null;
  return decodeEnvelope(token);
}
