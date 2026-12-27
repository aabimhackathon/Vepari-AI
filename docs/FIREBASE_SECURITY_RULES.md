# VEPARI AI — Firestore Security Rules & Hardening Guide

The production ruleset is stored at `/firestore.rules`, synchronized with `/firebase-blueprint.json` and `/security_spec.md`, linted with `@firebase/eslint-plugin-security-rules` (0 errors), and deployed to named database `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`.

## Security Architecture Summary
- **Global Default Deny**: `match /{document=**} { allow read, write: if false; }` denies every undeclared path.
- **Zero Client Escalation (`/admins/{adminId}`)**: Admin role markers are strictly read-only (`allow list, create, update, delete: if false`).
- **Owner Isolation (`/users/{userId}` + `/preferences` + `/devices`)**: Authenticated verified owner reads/writes only; `/users` listing denied; users cannot elevate `accountStatus`.
- **Master Gate Tenant Isolation (`/businesses/{businessId}` + 14 subcollections)**: Active membership in `members/$(request.auth.uid)` (`status == 'ACTIVE'`) and role checks aligned with `VepariRoleCode`.
- **Financial Immutability**: Double-entry `transactions` enforce `totalDebitPaise == totalCreditPaise > 0`, open fiscal period, and no deletion (`POSTED -> REVERSED` only). `ledgerEntries` and `activityLogs` are strictly append-only (`allow update, delete: if false`).
- **CMS & Resource Draft Privacy**: `publicAnnouncements` and `publicResources` allow public `get`/`list` ONLY when `status == 'PUBLISHED'` (`published == true` on announcements).
- **Write-Once Public Enquiry Intake**: `publicEnquiries` allows schema-validated public `create` (`status == 'NEW'`, `consentGiven == true`, `createdAt == request.time`) while denying public `get`, `list`, `update`, and `delete`.

## Re-Linting & Redeploying Rules
Always run ESLint after editing `firestore.rules`:
```bash
corepack pnpm run lint:rules
```
Then redeploy explicitly to project `gen-lang-client-0356651259` and named database `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0` (requires an authenticated Firebase CLI session; never use `--force`, which deletes unrepresented live indexes) or use the AI Studio `DeployRules` workflow for rules only:

- **Rules-only deployment:**
  ```bash
  firebase deploy --only firestore:ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0:rules --project gen-lang-client-0356651259
  ```
- **Indexes-only deployment** (read-only check first with `firebase firestore:indexes --database ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0 --project gen-lang-client-0356651259 --pretty`; omitting `--force` preserves any unrepresented live indexes):
  ```bash
  firebase deploy --only firestore:ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0:indexes --project gen-lang-client-0356651259 --non-interactive
  ```
- **Combined rules and indexes deployment:**
  ```bash
  firebase deploy --only firestore:ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0:rules,firestore:ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0:indexes --project gen-lang-client-0356651259 --non-interactive
  ```

> **Review Reminder**: Review `/security_spec.md` and run the Dirty Dozen scenarios in the Firebase Emulator Suite before opening broad public authenticated traffic.
