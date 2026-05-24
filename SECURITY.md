# Security Policy

> **TL;DR**: encrypt on the patient device with AES-GCM 256; never let the key
> reach a server; render the result locally in the URL fragment. The server's
> only job is to ship a static, audited PWA shell.

This document is the canonical source of truth for the LifeCard-QR security
model. The README links here from its [Security Model](README.md#security-model)
section.

---

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security findings.**

Email a detailed report to **security@lifecard-qr.invalid** (replace with the
maintainer's preferred address before deploying your fork) with:

1. A clear description of the vulnerability and its impact.
2. Step-by-step reproduction (a minimal HTML payload, a curl command, …).
3. Affected commit / version (`git rev-parse HEAD`).
4. Optional PoC code or screenshots.
5. Whether you'd like public credit and your preferred handle.

You will receive an acknowledgement within **72 hours**. Triage and patching
typically completes within **14 days** for high-severity issues. We follow
[coordinated disclosure](https://www.first.org/global/sigs/vrdx/multiparty/cvd/)
and will request your sign-off before publishing a fix and CVE.

If you do not receive a reply within 72 hours, please open a *minimal* GitHub
issue ("security report — please contact me") with no technical details. We
will reach out privately.

---

## Threat Model

### Assets to protect

| ID  | Asset                                          | Confidentiality | Integrity | Availability |
| --- | ---------------------------------------------- | --------------- | --------- | ------------ |
| A1  | Plaintext medical profile (in browser memory)  | **HIGH**        | HIGH      | LOW          |
| A2  | Encrypted envelope (in QR / URL fragment)      | MEDIUM          | **HIGH**  | LOW          |
| A3  | AES-GCM key (random or PBKDF2-derived)         | **HIGH**        | HIGH      | LOW          |
| A4  | LifeCard-QR app shell (HTML/JS/CSS/SW)         | LOW             | **HIGH**  | MEDIUM       |
| A5  | Local draft in `localStorage`                  | MEDIUM          | LOW       | LOW          |

### Adversaries

| ID  | Actor                                | Capability                                   |
| --- | ------------------------------------ | -------------------------------------------- |
| T1  | Network attacker (passive / on-path) | Read & modify HTTP traffic                   |
| T2  | Hosting provider                     | Read all server-stored bytes                 |
| T3  | Origin compromise (XSS, deps)        | Execute JS in the LifeCard-QR origin context |
| T4  | Physical attacker / shoulder-surfer  | Photograph a printed QR or screen            |
| T5  | Lost / stolen device                 | Read localStorage, browser state             |
| T6  | Forensic adversary                   | Disk imaging post hoc                        |

### Threat matrix

| Threat              | Asset    | Likelihood | Impact | Mitigation                                                                                                                                                                                           |
| ------------------- | -------- | ---------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TLS strip / MITM    | A4       | LOW        | HIGH   | Static origin served over HTTPS with HSTS. Strict CSP. SW pins precached hashes. Users should bookmark the canonical origin.                                                                         |
| Server log leak     | A1, A2   | LOW        | HIGH   | Encrypted blob lives in URL fragment (RFC 3986 §3.5 — never sent to server). No plaintext or ciphertext appears in access logs.                                                                      |
| Cloud DB breach     | A1       | NONE       | HIGH   | There is no database. By design, the app has no backend.                                                                                                                                             |
| Ciphertext forgery  | A2       | LOW        | HIGH   | AES-GCM authentication tag fails closed; Zod re-validates plaintext shape; rejects unknown fields with `.strict()`.                                                                                  |
| Key recovery        | A3       | NEGLIGIBLE | HIGH   | 256-bit random key from `crypto.getRandomValues` (CSPRNG). PBKDF2-HMAC-SHA-256 with ≥ 600 000 iterations when password mode is on.                                                                  |
| XSS exfil           | A1, A3   | LOW        | HIGH   | CSP `default-src 'self'`. React auto-escapes by default. Zero third-party scripts/CDNs. i18next escaping disabled only because React is the renderer.                                                |
| SW takeover         | A4       | LOW        | HIGH   | Vite-PWA autoUpdate, single-origin SW scope, no `importScripts` from untrusted origins. Reload picks up the next clean SW automatically.                                                             |
| QR photo theft      | A1       | MEDIUM     | HIGH   | Default raw mode is convenience-first (anyone with the QR decrypts). For high-risk users, enable PBKDF2 password mode — the QR then carries only a salt.                                             |
| Lost device         | A5       | MEDIUM     | MEDIUM | Drafts are unencrypted in `localStorage` by design (recoverable form). Cleared automatically on successful generation. Users who require zero residue should use a private/incognito window.        |
| Forensic adversary  | A1, A5   | LOW        | HIGH   | Plaintext exists only in JS heap during form usage; encrypted state at rest is the envelope. Recommend OS-level disk encryption.                                                                     |
| Quantum future      | A3       | LOW        | MEDIUM | AES-256 retains ~128-bit post-quantum margin under Grover's algorithm. Envelope `v` field allows future PQC migration.                                                                                |

---

## Cryptographic Specification

### Algorithm choices

```
Encryption:    AES-GCM 256-bit
IV:            96-bit (NIST SP 800-38D recommended), random per encryption
Auth tag:      128-bit (Web Crypto default)
Random source: crypto.getRandomValues  (CSPRNG)
KDF:           PBKDF2-HMAC-SHA-256, ≥ 600 000 iterations (OWASP 2023)
Salt:          128-bit, random per envelope
Encoding:      base64url for ciphertext / IV / key / salt
Transport:     URL fragment (#p=<base64url(JSON-envelope)>)
```

### Envelope on the wire

```jsonc
{
  "v":  1,                        // envelope schema version
  "m":  "raw" | "pbkdf2",         // key delivery mode
  "ct": "<base64url-ciphertext>", // AES-GCM output
  "iv": "<base64url-12-bytes>",   // random per-encryption IV
  "k":  "<base64url-32B-key | 16B-salt>",
  "it": 600000                    // present iff m === "pbkdf2"
}
```

### Why URL fragments?

Per [RFC 3986 §3.5](https://datatracker.ietf.org/doc/html/rfc3986#section-3.5),
the **fragment identifier** is processed exclusively by the user agent. It is
**never** included in HTTP requests, **never** logged by web servers,
**never** stored in CDN access logs, **never** included in HTTP `Referer`
headers (when properly configured), and **never** synced by browser history
to vendor clouds for non-syncing profiles.

The result: even though LifeCard-QR is hosted on a public origin, the origin
operator has no way to read your encrypted profile.

---

## Hardening Recommendations for Operators

If you self-host a LifeCard-QR fork, configure your reverse proxy with:

```
Strict-Transport-Security:    max-age=63072000; includeSubDomains; preload
Content-Security-Policy:      default-src 'self';
                              img-src 'self' data: blob:;
                              style-src 'self' 'unsafe-inline';
                              script-src 'self';
                              connect-src 'self';
                              manifest-src 'self';
                              worker-src 'self' blob:;
                              frame-ancestors 'none';
                              base-uri 'self';
                              form-action 'self'
X-Content-Type-Options:       nosniff
X-Frame-Options:              DENY
Referrer-Policy:              no-referrer
Permissions-Policy:           camera=(), microphone=(), geolocation=(),
                              interest-cohort=()
Cross-Origin-Opener-Policy:   same-origin
Cross-Origin-Resource-Policy: same-origin
```

The shipped `index.html` already includes the CSP `meta http-equiv` line; the
header form is preferred for proxies that can set it.

---

## Out of Scope

- **Endpoint compromise** of the patient's device prior to profile creation.
- **Coercion** ("$5 wrench attack") of either the patient or responder.
- **Forged QR codes** (a malicious actor pasting a different sticker over the
  patient's card). Mitigated by AES-GCM authenticity but not prevented.
- **Off-screen recording** (over-the-shoulder photography of the unlocked viewer).
