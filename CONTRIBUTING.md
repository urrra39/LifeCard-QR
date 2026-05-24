# Contributing to LifeCard-QR

> *One scan can save time. Time can save life.* Thanks for helping us ship that
> promise to more people.

This guide covers how to file issues, propose changes, run the project, and
get your PR merged. By participating, you agree to abide by the
[Code of Conduct](CODE_OF_CONDUCT.md).

---

## Ways to Contribute

| Path                     | What it looks like                                                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| 🐛 **Bug reports**       | Open an issue with the **Bug** template. Include browser, version, and a minimal reproduction (a Codesandbox or paste-able steps). |
| 💡 **Feature requests**  | Open an issue with the **Feature** template. Describe the user need first, the technical solution second.                           |
| 🌐 **Translations**      | Add or improve a `src/i18n/locales/<lang>.json` file. Native-speaker review is always welcome — open a draft PR early.              |
| 🔐 **Security review**   | Read [SECURITY.md](SECURITY.md) and reach out **privately**.                                                                        |
| 📝 **Docs**              | Improvements to README, threat model, code comments, or in-app copy.                                                                |
| 🧪 **Tests**             | Unit tests for `utils/crypto.ts`, `utils/url.ts`, and the Zod schemas are first-class contributions.                                |
| 🎨 **Design**            | Better wallet card layouts, accessible color tweaks, illustrations.                                                                 |
| ⚙️ **Refactors**         | Always paired with a clear "before / after" rationale and no behavior change.                                                       |

---

## Local Development

```bash
git clone https://github.com/urrra39/LifeCard-QR.git
cd LifeCard-QR
nvm use                # or `volta run` — picks up .nvmrc (Node 22)
npm install
npm run dev            # http://localhost:5173
```

Useful commands:

```bash
npm run typecheck      # tsc -b --noEmit
npm run lint           # eslint, must pass with --max-warnings 0
npm run format         # prettier --write
npm run build          # production build
npm run preview        # local production preview
npm run icons          # regenerate PWA icons from public/favicon.svg
```

### Browsers we test

- Chromium 120+, Firefox 120+, Safari 16.4+, iOS Safari 16.4+, Android Chrome 120+.

---

## Pull Request Workflow

1. **Open an issue first** for anything non-trivial. We don't merge surprise
   PRs that re-architect the project. (Typo fixes, copy edits, and obvious
   bugs are exempt — just open the PR.)
2. **Fork and branch** from `main`. Use a descriptive branch name:
   `fix/qr-pdf-margin-rounding` or `feat/i18n-kk`.
3. **Keep PRs focused**. One logical change per PR. If you find yourself
   writing "Also: …" in the description, split the PR.
4. **Pass CI**. The PR must pass `lint`, `typecheck`, and `build`.
5. **Update docs** when you change user-facing behavior. README, in-app
   copy (i18n files), and CHANGELOG (when present) must stay in sync.
6. **Self-review** the diff before requesting review. The smaller the surprise
   surface, the faster the review.
7. **Sign-off your commits** (Developer Certificate of Origin):
   `git commit -s -m "feat: …"`.

### Commit message convention

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>[optional scope]: <description>

[optional body]
[optional footer]
```

Common types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`,
`perf`, `build`, `ci`.

Examples:

```
feat(crypto): support PBKDF2 600k OWASP iterations
fix(generator): round CR80 card width to avoid jspdf truncation
docs(security): expand threat matrix for forensic adversary
i18n(uz): improve emergency contact phrasing
```

### Review checklist (what maintainers look for)

- [ ] Behavior is described in the PR body, including affected routes and components.
- [ ] No new dependencies without a one-paragraph justification.
- [ ] No regressions in `tsc -b` or `eslint`.
- [ ] No third-party scripts, fonts, analytics, or telemetry.
- [ ] No outbound network calls at runtime (we are an offline-first PWA).
- [ ] No regressions to the security posture; if relevant, an updated row in
      `SECURITY.md`'s threat matrix.
- [ ] Internationalized: every new user-facing string lives in `src/i18n/locales/*.json`.
- [ ] Accessible: color contrast, keyboard reachability, `aria-*`, `:focus-visible`.

---

## Coding Style

- **Language**: TypeScript with `strict: true`. No `any`. No non-null assertions
  unless commented (`// eslint-disable-next-line ... -- reason`).
- **Modules**: ES modules; absolute imports via the `@/` alias.
- **React**: function components only. Hooks for state. No class components.
- **CSS**: Tailwind utility classes; reserve `@layer components` for genuinely
  reusable shapes (`.card`, `.btn-primary`, `.input`).
- **Naming**: `PascalCase` components, `camelCase` functions/vars,
  `SCREAMING_SNAKE_CASE` constants, `kebab-case` files for non-components.
- **Errors**: throw typed errors (`PasswordRequiredError`, `DecryptionError`);
  never `throw 'string'`.
- **Boundaries**: every external input (URL fragment, JSON.parse output,
  user form) must pass through Zod before hitting domain code.

---

## Translations

To add a new language:

1. Copy `src/i18n/locales/en.json` to `src/i18n/locales/<lang>.json`.
2. Translate every leaf string — keep the JSON structure identical.
3. Add the new code to `SUPPORTED_LANGUAGES` in `src/types/index.ts` and the
   `LocalizedString` shape if it needs first-class data support.
4. Add a label in the `languages.<lang>` keys in every existing locale file.
5. Open a PR titled `i18n(<lang>): initial translation`.

> Tip: ask a native speaker to review medical terminology specifically.
> Errors in allergy or medication wording can be life-threatening.

---

## License & DCO

By submitting a contribution you agree to:

- License your work under the project's [MIT License](LICENSE).
- The [Developer Certificate of Origin](https://developercertificate.org/) — i.e.
  you wrote the code or have the right to submit it.

Sign each commit with `-s`:

```
git commit -s -m "feat(view): allow switching reading language"
```

---

Thank you for caring enough to make medical care faster, safer, and more
human. Welcome aboard. ❤
