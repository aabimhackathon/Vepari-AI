# VEPARI AI — Complete Firestore Security Specification (Firebase-Only Architecture)

> Cloud Firestore (named database `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0`, region `asia-south1`, Spark free plan) is the authoritative database for VEPARI AI across all 23 collections defined in `firebase-blueprint.json`, plus `/test/connection`.

## 1. Data Invariants (Eight Pillars)

1. **Default Deny**: Any collection path outside the 23 blueprint paths and `/test/connection` is denied for all reads and writes (`match /{document=**} { allow read, write: if false; }`).
2. **Owner Isolation (`/users/{userId}` + `/preferences` + `/devices`)**: Only `request.auth.uid == userId` (with `email_verified == true` for writes) may access a user's own profile, notification preferences, or FCM device token hashes. Listing `/users` is strictly denied (`allow list: if false`). Users start with `accountStatus == 'ACTIVE'` and cannot modify `accountStatus` themselves.
3. **Zero Client Privilege Escalation (`/admins/{adminId}`)**: Client writes (`create`, `update`, `delete`) and `list` on `/admins/{adminId}` are unconditionally denied (`if false`). Admin markers are provisioned strictly out-of-band in Firebase Console. Self-assigned `role`, `isAdmin`, or permission shadow fields are rejected via strict `keys().hasOnly(...)`.
4. **Master Gate & Tenant Isolation (`/businesses/{businessId}` + 14 subcollections)**: All tenant reads and writes require active membership at `/businesses/{businessId}/members/$(request.auth.uid)` (`status == 'ACTIVE'`) and role checks aligned with `VepariRoleCode`. Atomic business creation binds `ownerUid == request.auth.uid` and verifies `getAfter(.../members/$(request.auth.uid)).data.role == 'OWNER'`.
5. **Double-Entry Financial Integrity & Immutability**:
   - `accounts`: Created deterministically keyed by `code == accountId` with `currentBalancePaise == openingBalancePaise`. Direct arbitrary `currentBalancePaise` manipulation is denied; balance mutations require an atomic `lastTransactionId` referencing an existing/after-write balanced `POSTED` transaction (`getAfter`/`existsAfter`), while metadata updates freeze balances.
   - `transactions`: Require `totalDebitPaise is int && totalDebitPaise > 0 && totalDebitPaise == incoming().totalCreditPaise`, CGST Rule 46B `referenceNo`, operational business (`lifecycleStage != 'PAUSED_CLOSED'`), open fiscal period check on create and update, and `POSTED` vouchers may only transition `status` to `REVERSED` (never deleted or silently altered).
   - `invoices` & `expenses`: Financial totals, `docNo`, `counterpartyName`, and `issueDate` are frozen once `status != 'DRAFT'`; `ISSUED` documents may only transition `status` to `PAID` or `CANCELLED`, and `PAID`/`CANCELLED` are terminal.
   - `settings`: `HARD_LOCKED` fiscal periods are terminal on client writes; only `OWNER` may reopen `SOFT_LOCKED` back to `OPEN`.
   - `ledgerEntries` & `activityLogs`: Strictly append-only (`allow update, delete: if false`).
   - `notifications`: Client `create` and `delete` are denied (`if false`); active business members may only read or mark `read: true`.
   - `businesses`: Hard deletion is disabled (`allow delete: if false`) to prevent orphaned statutory ledgers; closure uses `lifecycleStage == 'PAUSED_CLOSED'`.
6. **CMS & Resource Draft Privacy (`/publicAnnouncements`, `/publicResources`)**: Public `get` and `list` are permitted ONLY when `status == 'PUBLISHED'` (and `published == true` for announcements). Drafts, in-review, and archived entries are readable exclusively by authenticated console-verified admin roles (`SUPER_ADMIN`, `CONTENT_PUBLISHER`, `CONTENT_EDITOR`). Only `CONTENT_PUBLISHER` and `SUPER_ADMIN` may publish, archive, or update already-`PUBLISHED` items (`CONTENT_EDITOR` is scoped strictly to `DRAFT`/`IN_REVIEW` transitions).
7. **Write-Once Public Enquiry Privacy (`/publicEnquiries/{enquiryId}`)**: Unauthenticated visitors may `create` enquiries with strict schema validation (`referenceCode == enquiryId`, `status == 'NEW'`, `consentGiven == true`, valid email, bounded message `15..2000` chars, `createdAt == request.time`, `updatedAt == request.time`). Public `get`, `list`, `update`, and `delete` are strictly denied (restricted to `SUPER_ADMIN` and `ENQUIRY_MANAGER`).
8. **ID Poisoning, Type Safety, Suspended Users & Timestamp Integrity**: Single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `1..128` chars), `request.time` server timestamp equality on `createdAt`/`updatedAt`, strict string length bounds, integer paise monetary fields, `SUSPENDED` account mutation/self-delete locks, and scoped `systemConfiguration` public access (`public_features` only).

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Scenario | Target Path | Expected Result |
|---|----------------|-------------|-----------------|
| 1 | Unauthenticated profile read | `GET /users/user-a` | `PERMISSION_DENIED` |
| 2 | Cross-user device hash hijack | `WRITE /users/user-b/devices/dev-1` as `user-a` | `PERMISSION_DENIED` |
| 3 | Unverified email write | `CREATE /users/user-a` (`email_verified: false`) | `PERMISSION_DENIED` |
| 4 | Self-promoting into `/admins` | `CREATE /admins/user-a` (`role: "SUPER_ADMIN"`) | `PERMISSION_DENIED` |
| 5 | Suspended user lifting suspension or deleting self to recreate | `UPDATE` or `DELETE /users/user-a` (`accountStatus: "SUSPENDED"`) | `PERMISSION_DENIED` |
| 6 | Non-member reading tenant ledger | `GET /businesses/biz-1/transactions/tx-1` | `PERMISSION_DENIED` |
| 7 | Direct ledger account balance tampering or unbalanced voucher | `UPDATE /businesses/biz-1/accounts/CASH` without balanced `POSTED` tx or `CREATE /transactions` unbalanced | `PERMISSION_DENIED` |
| 8 | Mutating immutable `ledgerEntries` or `ISSUED`/`PAID` invoice amounts | `UPDATE` or `DELETE /ledgerEntries/le-1` or `UPDATE /invoices/inv-1` amounts post-issue | `PERMISSION_DENIED` |
| 9 | Tampering with `activityLogs` or reopening `HARD_LOCKED` period | `UPDATE`/`DELETE /activityLogs/log-1` or `UPDATE /settings/fiscal_default` | `PERMISSION_DENIED` |
| 10 | Reading unpublished CMS draft or `CONTENT_EDITOR` altering `PUBLISHED` post | `GET /publicAnnouncements/draft-1` or `UPDATE` `PUBLISHED` as `CONTENT_EDITOR` | `PERMISSION_DENIED` |
| 11 | Reading other visitors' enquiries | `GET` or `LIST /publicEnquiries` anonymously | `PERMISSION_DENIED` |
| 12 | Client-forged in-app notification or private `systemConfiguration` read | `CREATE /businesses/biz-1/notifications/n-1` or `GET /systemConfiguration/internal_flags` | `PERMISSION_DENIED` |

## 3. Verification Note

Companion static rule-invariant and blueprint-parity checks execute in `tests/firestore-rules.test.mjs`, and `@firebase/eslint-plugin-security-rules` lints `firestore.rules` directly. Live emulator execution via `@firebase/rules-unit-testing` requires Java + Firebase Emulator Suite CLI and is documented in `docs/FIREBASE_TESTING_GUIDE.md`.

