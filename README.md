# VEPARI AI — Your AI Co-Founder

**VEPARI AI** is a multilingual, compliance-aware Business Operating System platform for Indian entrepreneurs, startups, MSMEs, collectives, and multi-company organizations.

> **Architecture:** **Firebase-Only Spark Architecture** (`@vepari/web` + Firebase Auth + Cloud Firestore + FCM Web + Analytics + Remote Config + App Check + Performance Monitoring).
> Licensing (`Proprietary Source-Available`) and statutory/CA verifications remain pending legal review; no `LICENSE` file is included yet.

## Monorepo Layout (`pnpm` v10 Workspaces)

- `apps/web` — React 19 + Vite 8 + Tailwind CSS v4 + TypeScript `^7.1.2` + Firebase JS Modular SDK (Public Website, 23-Language Heritage UI, and Spark Client Services)
- `apps/mobile` — Reserved for bare React Native Android-first mobile client
- `packages/*` — Pure ESM TypeScript contracts (`i18n-heritage`, `auth-contracts`, `accounting-core`, `statutory-rules`)
- `firestore.rules` & `firestore.indexes.json` — Hardened Cloud Firestore rules (`ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`, `asia-south1`)
- `tests/` — Automated domain service & Firestore security invariant tests (`node --test`)
- `docs/` — Firebase Spark architecture, Firestore data model, cost control, and security documentation

## Quick Start

```bash
corepack enable
corepack pnpm install --frozen-lockfile
corepack pnpm dev        # Launches @vepari/web on port 3000
corepack pnpm build      # Builds packages/* and @vepari/web
corepack pnpm typecheck  # Runs workspace-wide TypeScript checks
corepack pnpm test       # Runs automated accounting, enquiry, CMS, and security rules tests
corepack pnpm lint:rules # Lints firestore.rules via @firebase/eslint-plugin-security-rules
```

See `docs/FIREBASE_ARCHITECTURE.md`, `docs/FIRESTORE_DATA_MODEL.md`, and `docs/FIREBASE_SPARK_LIMITS_AND_COST_CONTROL.md` for architecture, Spark quota design, and security details (`SECURITY.md`).
