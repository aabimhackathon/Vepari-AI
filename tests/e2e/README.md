# Deterministic Verification & Security Suites

Automated unit, domain, and Firestore security-rule invariant suites (`tests/services.test.mjs` and `tests/firestore-rules.test.mjs`) run via:

```bash
corepack pnpm test
```

`firestore.rules` static security linting runs via `@firebase/eslint-plugin-security-rules` (`corepack pnpm run lint:rules`).
Live Firebase Emulator Suite execution requires Java + Firebase CLI installed locally (documented in `docs/FIREBASE_TESTING_GUIDE.md`).
