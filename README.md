<div align="center">

<img src="public/favicon.svg" alt="LifeCard-QR" width="120" height="120" />

# LifeCard-QR

### *One scan can save time. Time can save life.*

**Offline-first, client-side AES-GCM encrypted emergency medical QR cards.**
Your medical truth — blood type, allergies, conditions, meds, contacts — sealed
in a QR code your browser encrypts. Readable in seconds by any first responder,
in any of three languages, with **zero servers** in the loop.

[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg?style=flat-square)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-e11d48.svg?style=flat-square)](CONTRIBUTING.md)
[![PWA](https://img.shields.io/badge/PWA-installable-2563eb.svg?style=flat-square)](#)
[![No AI](https://img.shields.io/badge/No%20AI-pure%20cryptography-0f172a.svg?style=flat-square)](#)
[![Web Crypto](https://img.shields.io/badge/AES--GCM-256--bit-9f1239.svg?style=flat-square)](SECURITY.md)
[![Languages](https://img.shields.io/badge/i18n-EN%20%C2%B7%20RU%20%C2%B7%20UZ-475569.svg?style=flat-square)](src/i18n/locales)

</div>

---

## Table of Contents

- [Mission](#mission)
- [Why LifeCard-QR](#why-lifecard-qr)
- [Architecture Blueprint](#architecture-blueprint)
- [Security Model](#security-model)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Mission

Every year, paramedics make life-altering decisions for unconscious patients
**within 60 seconds** of arrival. Allergic to penicillin? On blood thinners?
A diabetic? A donor? **They don't know.** Wallet cards fade. Bracelets get lost.
Apps require unlock codes responders don't have.

**LifeCard-QR** removes the bottleneck. A printable, scannable QR — encrypted
in the browser with **AES-GCM 256** via the native Web Crypto API — carries a
trilingual medical profile that any responder can read **offline**, in
**seconds**, on **any** smartphone camera, **without an account**.

> **Zero AI. Zero cloud. Zero telemetry.** Pure traditional software engineering
> in the service of human life.

---

## Why LifeCard-QR

| Pain                                              | LifeCard-QR Solution                                                                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Wallet cards are static and language-locked       | Trilingual fields (EN / RU / UZ) baked into a single payload — responders read in their native language.                              |
| Phone medical IDs require unlocking the phone     | A QR code on the **lock-screen wallpaper** + a printed wallet card — both work offline with no PIN.                                   |
| Cloud-hosted profiles leak in breaches            | The encryption key never reaches a server. The payload lives in the URL fragment (`#…`), which browsers do **not** transmit.          |
| First responders are offline in basements/tunnels | The viewer is a PWA cached on first visit. After that, scanning works fully offline.                                                  |
| Setup forms force responders to install apps      | Standard `iOS / Android` camera apps already scan the QR. The link opens any modern browser. No install, no account, no consent flow. |

---

## Architecture Blueprint

```text
┌────────────────────┐      ┌────────────────────────────────┐      ┌──────────────────────┐
│    Patient Device  │      │   LifeCard-QR PWA (Browser)    │      │   Responder Device   │
│  (writes profile)  │      │                                │      │  (reads profile)     │
│                    │      │  ┌────────────────────────┐    │      │                      │
│   Multi-step Form  │ ───▶ │  │ Zod schema validation  │    │      │   Camera scans QR    │
│  (Zod-validated)   │      │  └──────────┬─────────────┘    │      │           │          │
│                    │      │             ▼                  │      │           ▼          │
│                    │      │  ┌────────────────────────┐    │      │  /v#p=<base64url(    │
│                    │      │  │  Web Crypto AES-GCM 256│    │ ───▶ │     JSON(envelope))> │
│                    │      │  │  (random IV per blob)  │    │      │                      │
│                    │      │  └──────────┬─────────────┘    │      │  Service worker      │
│                    │      │             ▼                  │      │  serves cached PWA   │
│                    │      │  ┌────────────────────────┐    │      │  fully offline       │
│                    │      │  │  base64url(envelope)   │    │      │           │          │
│                    │      │  └──────────┬─────────────┘    │      │           ▼          │
│                    │      │             ▼                  │      │  Web Crypto decrypts │
│                    │      │     URL fragment (#…)          │      │  with key from       │
│                    │      │             ▼                  │      │  fragment / password │
│                    │      │  jsPDF wallet card + canvas    │      │           │          │
│                    │      │  phone wallpaper PNG + PNG QR  │      │           ▼          │
│                    │      └────────────────────────────────┘      │  Renders profile,    │
│                    │                                              │  highlights allergies│
└────────────────────┘                                              └──────────────────────┘
```

### Layer breakdown

- **Form layer** — `src/components/MedicalForm.tsx` (4-step wizard, multi-language inputs, draft auto-save).
- **Validation** — `src/schemas/medical.ts` (Zod, strict objects, E.164 phones, ISO dates, PBKDF2 ≥ 600 k).
- **Crypto** — `src/utils/crypto.ts` (Web Crypto API, AES-GCM 256, 96-bit IV, two key delivery modes).
- **Encoding** — `src/utils/url.ts` (base64url JSON envelope, URL-fragment-only).
- **Output** — `src/utils/generator.ts` (jsPDF CR80 wallet card, 1080×1920 PNG wallpaper, scalable PNG/SVG QR).
- **Offline shell** — `vite-plugin-pwa` (precaches the entire viewer, registers `autoUpdate` SW).
- **i18n** — `i18next` + `react-i18next` with localized field-level data (`LocalizedString`).

---

## Security Model

> **Threat-model TL;DR**: encrypt on the patient device, leave nothing on the
> server, and put the key where the network can't reach. Full write-up lives in
> [SECURITY.md](SECURITY.md).

### Cryptographic primitives

| Primitive                          | Why                                                                                                |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- |
| **AES-GCM 256**                    | Authenticated encryption. Both confidentiality (256-bit key) and integrity (128-bit GMAC tag).     |
| **96-bit IV**                      | NIST-recommended default for AES-GCM. Generated fresh per encryption via `crypto.getRandomValues`. |
| **PBKDF2-HMAC-SHA-256, ≥ 600 000** | OWASP 2023 minimum. Used only when the user opts into password-protected mode.                    |
| **base64url**                      | URL-safe encoding for the envelope; no `+`, `/`, `=` to break QR codes.                            |
| **URL fragment delivery**          | RFC 3986 §3.5: fragments are **not transmitted** to servers. The encrypted blob never leaves you.  |

### Threat matrix

| Threat                                            | Mitigation                                                                                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Server compromise leaks profile                   | Server never sees plaintext **or** ciphertext (fragment is not transmitted). Static hosting only — no DB.                                 |
| MITM on the LifeCard-QR origin                    | Strict CSP (`default-src 'self'`), HSTS-by-host, SRI-able assets, no third-party scripts. Force HTTPS in deployment.                      |
| QR code physically photographed by attacker       | Optional `pbkdf2` mode: the QR contains only a salt; decryption requires the user's chosen password.                                      |
| Tampered ciphertext forged into a QR              | AES-GCM auth tag fails closed → `DecryptionError` thrown. Zod re-validates the plaintext shape.                                           |
| XSS injecting hostile JS to exfiltrate plaintext  | CSP blocks third-party scripts and inline `<script>`. React escapes by default; i18next is configured `escapeValue: false` only for JSX.  |
| Service worker hijack / cache poisoning           | `vite-plugin-pwa` autoUpdate, single-origin scope, integrity-checked precache. Drift triggers refresh on next nav.                        |
| Local-device theft after profile creation         | Drafts in `localStorage` are unencrypted (intentional UX trade-off). Use `pbkdf2` mode for printed QR; optionally clear draft on success. |
| Quantum future                                    | AES-256 has ≥ 128-bit post-quantum security against Grover's algorithm. Schema versioned for forward migrations.                          |

---

## Quick Start

### Prerequisites

- **Node.js 18.18+** (20 LTS or 22 LTS recommended). `.nvmrc` ships with `22`.
- A modern browser with the **Web Crypto API** (Chrome / Edge / Firefox / Safari ≥ 14).

### Install & run

```bash
git clone https://github.com/urrra39/LifeCard-QR.git
cd LifeCard-QR
npm install
npm run dev          # http://localhost:5173
```

### Production build

```bash
npm run build        # outputs ./dist with precompiled SW + manifest
npm run preview      # http://localhost:4173 to verify
```

### Deploy

LifeCard-QR is fully static. Drop `dist/` on:

- **Cloudflare Pages**, **GitHub Pages**, **Netlify**, **Vercel** (build cmd `npm run build`, output `dist`)
- An nginx / Caddy / S3+CloudFront origin with `Cache-Control: max-age=31536000, immutable` for hashed assets and `max-age=0` for `index.html` and the service worker.

> **Privacy posture for hosts**: the app makes zero outbound requests at runtime
> outside its own origin. You can publish it on a domain with a strict CSP and
> `Permissions-Policy: interest-cohort=()` and forget it ever existed.

### Other scripts

| Script               | Purpose                                                  |
| -------------------- | -------------------------------------------------------- |
| `npm run dev`        | Vite dev server with HMR.                                |
| `npm run build`      | Type-check the project, then build production bundles.   |
| `npm run preview`    | Serve the production build locally.                      |
| `npm run lint`       | ESLint with `--max-warnings 0`.                          |
| `npm run typecheck`  | `tsc -b --noEmit`.                                       |
| `npm run format`     | Prettier write across `src/`.                            |
| `npm run icons`      | Regenerate PWA PNG icons from the in-repo SVG.           |

---

## Project Structure

```
LifeCard-QR/
├── public/
│   ├── favicon.svg             # vector logo (heart + QR finder corners + ECG)
│   ├── manifest.webmanifest    # PWA manifest (also generated by vite-plugin-pwa)
│   ├── robots.txt
│   └── icons/                  # PNG icons (generated; see scripts/generate-icons.mjs)
├── scripts/
│   └── generate-icons.mjs      # zero-dep PNG generator using node:zlib
├── src/
│   ├── App.tsx                 # router shell + lazy routes
│   ├── main.tsx                # entry point + SW registration
│   ├── index.css               # Tailwind layers + design tokens
│   ├── components/
│   │   ├── Footer.tsx
│   │   ├── Header.tsx
│   │   ├── LanguageSwitcher.tsx
│   │   ├── LifeCardLogo.tsx
│   │   ├── LocalizedTextInput.tsx
│   │   ├── MedicalForm.tsx     # ★ centerpiece — 4-step Zod-validated wizard
│   │   ├── QRPreview.tsx
│   │   ├── ResultActions.tsx
│   │   └── StepIndicator.tsx
│   ├── hooks/
│   │   └── useMedicalProfile.ts # draft state + 300 ms debounced autosave
│   ├── i18n/
│   │   ├── index.ts            # i18next + LanguageDetector setup
│   │   └── locales/{en,ru,uz}.json
│   ├── pages/
│   │   ├── CreatePage.tsx      # form + live preview + downloads
│   │   ├── HomePage.tsx        # marketing/landing
│   │   ├── NotFoundPage.tsx
│   │   └── ViewPage.tsx        # decrypts URL fragment & renders profile
│   ├── pwa/registerSW.ts
│   ├── schemas/medical.ts      # Zod schemas (also exported for tests)
│   ├── types/index.ts
│   └── utils/
│       ├── base64.ts           # base64url helpers
│       ├── crypto.ts           # ★ Web Crypto AES-GCM 256 + PBKDF2
│       ├── generator.ts        # ★ jsPDF wallet card + canvas wallpaper + QR
│       ├── i18n-helpers.ts     # pickLocalized, hasAnyLanguage
│       ├── storage.ts          # localStorage draft persistence
│       └── url.ts              # URL-fragment envelope codec
├── index.html                  # CSP, OG tags, manifest link
├── vite.config.ts              # vite-plugin-pwa + manualChunks
├── tailwind.config.js
├── tsconfig*.json
├── package.json
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
└── LICENSE
```

---

## Roadmap

- [ ] WebAuthn-gated decryption (passkey instead of typed password).
- [ ] NFC tag emission for wearables (Bluetooth-capable phones already write).
- [ ] More languages (Kazakh, Tajik, Turkish, Arabic — RTL support).
- [ ] Verifiable Credentials profile so hospitals can cross-sign.
- [ ] Compressed envelope (deflate-raw + base64url) for richer profiles.
- [ ] First-responder PDF "cheat-sheet" generator (printable A4 reference card).

Open an issue or PR to claim any of the above.

---

## Contributing

We follow a friendly, RFC-style approach: open an issue describing the change,
get a 👍 from a maintainer, then send a focused PR. See
[**CONTRIBUTING.md**](CONTRIBUTING.md) for the full workflow, code style,
commit conventions, and review checklist. By participating you agree to the
[**Code of Conduct**](CODE_OF_CONDUCT.md).

Quick links for new contributors:

- **Good first issues**: search [`label:"good first issue"`](https://github.com/urrra39/LifeCard-QR/labels/good%20first%20issue).
- **Translations**: drop a new file in [`src/i18n/locales/`](src/i18n/locales) — see existing files for the schema.
- **Security finding?** Don't open a public issue — see [SECURITY.md](SECURITY.md) for private disclosure.

---

## License

[MIT](LICENSE) © 2026 LifeCard-QR contributors.

> *LifeCard-QR is provided AS IS, with NO WARRANTY. It is not a medical device
> and is not certified by any regulatory body. Always carry official medical
> documentation in addition to this card. Information accuracy is the sole
> responsibility of the patient who creates the profile.*
