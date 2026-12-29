# Phase 11 — Compliance Document Vault on Backblaze B2 (S3-Compatible API)

## 1. Architecture Overview

Phase 11 (Paperwork and Government Compliance Intelligence — Secure Business Document Vault) separates **metadata, authorization, and audit history** from **private binary object storage**:

- **Authentication:** Firebase Authentication (ID tokens verified server-side on every API request; verified email + `accountStatus == 'ACTIVE'` required).
- **Metadata, RBAC, Versioning & Audit Logs:** Named Firestore database `ai-studio-b637aea3-988f-411e-b160-a758dd7a33a0` in Firebase project `gen-lang-client-0356651259`.
- **Private Binary Storage:** Backblaze B2 Private Bucket accessed via the S3-Compatible API (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`).

| Setting | Approved Value |
| --- | --- |
| Storage Provider Key | `b2` (`BACKBLAZE_B2_S3`) |
| Bucket Name | `vepari-ai-compliance-vault-7f3c9a` |
| Bucket Visibility | `PRIVATE` (no public URLs, no anonymous reads/writes) |
| S3 Endpoint | `https://s3.eu-central-003.backblazeb2.com` |
| S3 Region | `eu-central-003` |
| Object Key Prefix | `complianceVault/{ownerUid}/{docId}/v{versionNumber}/{safeFileName}` |
| Max Direct Upload Size | `10 MiB` (`10,485,760` bytes) |
| Max Legacy Proxy Size | `3 MiB` (`3,145,728` bytes) |
| Presigned PUT TTL | `600` seconds (10 minutes) |
| Presigned GET TTL | `60` seconds (1 minute) |
| Allowed Browser Origin (CORS) | `https://vepari-ai.vercel.app` (exact origin; no `*` wildcards) |

### Why Backblaze B2 Replaces Firebase Storage
Firebase Storage requires upgrading to the paid Blaze billing plan. Backblaze B2 offers a genuinely free tier with no payment method required for initial onboarding while providing an S3-compatible private bucket, prefix-scoped application keys, and standard AWS SigV4 presigned URLs for direct browser-to-storage transfers up to 10 MiB (bypassing Vercel's 4.5 MB serverless request body ceiling).

---

## 2. Server-Only Environment Variables

Configure these environment variables **only** in the Vercel Production (and Preview, if applicable) secret manager. **Never** prefix any of these with `VITE_`, and **never** commit real keys or secrets to source control.

| Variable | Required | Value / Guidance |
| --- | --- | --- |
| `COMPLIANCE_STORAGE_PROVIDER` | Yes | `b2` (default when unset; legacy `firebase` is deprecated) |
| `COMPLIANCE_S3_ENDPOINT` | Yes | `https://s3.eu-central-003.backblazeb2.com` (must be HTTPS) |
| `COMPLIANCE_S3_REGION` | Yes | `eu-central-003` |
| `COMPLIANCE_S3_BUCKET` | Yes | `vepari-ai-compliance-vault-7f3c9a` |
| `COMPLIANCE_S3_ACCESS_KEY_ID` | Yes (Secret) | Dedicated restricted Backblaze B2 Application `keyID` |
| `COMPLIANCE_S3_SECRET_ACCESS_KEY` | Yes (Secret) | Dedicated restricted Backblaze B2 `applicationKey` secret |
| `COMPLIANCE_TICKET_SECRET` | Yes (Secret) | CSPRNG secret (`>= 32` UTF-8 bytes / 64 hex chars). Generate with `openssl rand -hex 32`. Fail-closed if missing or shorter than 32 bytes. |
| `COMPLIANCE_ADMIN_UIDS` | Optional | Comma-separated Firebase UIDs granted compliance admin role |

---

## 3. Owner Cutover & Setup Instructions

### Step A — Verify Private Bucket & Restricted Application Key (Backblaze Console)
1. Confirm bucket `vepari-ai-compliance-vault-7f3c9a` exists in **EU Central** (`s3.eu-central-003.backblazeb2.com`) and its bucket type is **`Private`**.
2. Confirm the dedicated restricted Application Key has **only** these permissions:
   - **Allow access to Bucket(s):** `vepari-ai-compliance-vault-7f3c9a` (single bucket only)
   - **Type of Access:** `Read and Write`
   - **File name prefix:** `complianceVault/`
   - **Allow List All Bucket Names:** **DISABLED** (unchecked)
   - Never use the Backblaze Master Application Key in Vercel.

### Step B — Configure Bucket CORS Rules (Exact Origin, No Wildcards)
Direct browser uploads (`PUT`) and downloads (`GET`) require S3-API CORS rules on `vepari-ai-compliance-vault-7f3c9a`. Apply the following CORS rule via the Backblaze B2 CLI (`b2 bucket update --cors-rules ...`) or Backblaze Console custom CORS JSON:

```json
[
  {
    "corsRuleName": "vepari-ai-compliance-vault-s3",
    "allowedOrigins": [
      "https://vepari-ai.vercel.app"
    ],
    "allowedOperations": [
      "s3_put",
      "s3_get",
      "s3_head"
    ],
    "allowedHeaders": [
      "content-type",
      "content-length"
    ],
    "exposeHeaders": [
      "etag",
      "content-type",
      "content-length",
      "content-disposition"
    ],
    "maxAgeSeconds": 3600
  }
]
```

> **Important:** Do **not** use `"*"` in `allowedOrigins` or `allowedHeaders`. Browser uploads use S3 query-string presigned URLs (`X-Amz-Signature` in query string) and send only `Content-Type` — never an `Authorization` header.

#### Verify CORS Preflight (`curl`)
After saving CORS rules, verify preflight behavior from a terminal:

```bash
# 1. Allowed origin must return Access-Control-Allow-Origin: https://vepari-ai.vercel.app
curl -i -X OPTIONS \
  "https://s3.eu-central-003.backblazeb2.com/vepari-ai-compliance-vault-7f3c9a/complianceVault/cors-probe" \
  -H "Origin: https://vepari-ai.vercel.app" \
  -H "Access-Control-Request-Method: PUT" \
  -H "Access-Control-Request-Headers: content-type"

# 2. Disallowed origin must NOT return Access-Control-Allow-Origin
curl -i -X OPTIONS \
  "https://s3.eu-central-003.backblazeb2.com/vepari-ai-compliance-vault-7f3c9a/complianceVault/cors-probe" \
  -H "Origin: https://untrusted.example.com" \
  -H "Access-Control-Request-Method: PUT" \
  -H "Access-Control-Request-Headers: content-type"
```

### Step C — Configure Vercel Environment Variables & Redeploy
1. In **Vercel → Project Settings → Environment Variables**, add all 7 required variables from Section 2 to **Production** (marking `COMPLIANCE_S3_ACCESS_KEY_ID`, `COMPLIANCE_S3_SECRET_ACCESS_KEY`, and `COMPLIANCE_TICKET_SECRET` as sensitive).
2. Trigger a clean production deployment so the updated `/vercel.json` CSP (`connect-src` allowing `https://s3.eu-central-003.backblazeb2.com`) and the Backblaze B2 adapter code are live.
3. Verify `GET https://vepari-ai.vercel.app/api/compliance/storage/status` with a verified Firebase ID token returns:
   - `provider: "BACKBLAZE_B2_S3"`
   - `configured: true`
   - `credentialsConfigured: true`
   - `connectivityStatus: "CONNECTED"`
   - `ticketSigningConfigured: true`

---

## 4. Restricted Key Rotation Procedure

Rotate the Backblaze B2 Application Key on a regular schedule (e.g., every 90–180 days) or immediately upon suspected exposure:

1. In Backblaze Console → **Application Keys**, create a **new** restricted key with the identical least-privilege scope (`vepari-ai-compliance-vault-7f3c9a`, `Read and Write`, prefix `complianceVault/`, `List All Bucket Names` disabled).
2. Update `COMPLIANCE_S3_ACCESS_KEY_ID` and `COMPLIANCE_S3_SECRET_ACCESS_KEY` in Vercel Production Environment Variables.
3. Redeploy production and wait for all active serverless instances to roll over.
4. Verify `/api/compliance/storage/status` reports `connectivityStatus: "CONNECTED"` and test a live upload + download.
5. Delete/revoke the **old** Application Key in Backblaze Console. (Existing objects remain unaffected; only in-flight presigned URLs signed with the old key expire within 1–10 minutes.)

---

## 5. Presigned URL Lifecycle & Security Model

### Direct Upload Flow (Up to 10 MiB)
1. **Init (`POST /api/compliance/documents/upload-sessions` or `.../version-sessions`):**
   - Server verifies Firebase ID token, verified email, active account status, and active `BUSINESS_MEMBERS` status (when applicable).
   - Server validates declared filename, allowlisted MIME type, and `fileSizeBytes <= 10 MiB`, rejecting client-forged fields (`ownerUid`, `storageObjectPath`, `sha256`, `storageProvider`, `retentionHold`).
   - Server generates a server-controlled immutable key: `complianceVault/{ownerUid}/{docId}/v{N}/{safeFileName}`.
   - Server issues an HMAC-signed `uploadToken` (bound to `sessionId`, `docId`, `versionNumber`, `ownerUid`, `storageObjectPath`, expiry) and a 10-minute SigV4 presigned `PUT` URL bound to `Content-Type` (with `requestChecksumCalculation: 'WHEN_REQUIRED'` so browsers do not fail on unsupported CRC32 headers).
   - A `PENDING` session is saved in `complianceUploadSessions`.
2. **Direct Transfer (`PUT <presignedUploadUrl>`):**
   - Browser uploads raw bytes directly to Backblaze B2 over HTTPS with only `Content-Type` (no `Authorization` header, no Firebase token leaked to B2, no 4.5 MB Vercel payload bottleneck).
3. **Finalize (`POST /api/compliance/documents/upload-sessions/:sessionId/finalize`):**
   - Server verifies caller ownership and HMAC `uploadToken`.
   - Server executes `HeadObject` and `GetObject` against Backblaze B2 using server-only S3 credentials, verifying exact byte length, `Content-Type`, **true binary magic bytes**, and computing **server-authoritative SHA-256**.
   - Any mismatch or spoofed binary triggers immediate `DeleteObject` cleanup and fails closed (`400`/`413`).
   - Only after verification passes does the server persist Firestore metadata (`storageProvider: 'BACKBLAZE_B2_S3'`), immutable version record, and append-only access/audit logs.

### Download & Preview Flow (60-Second Presigned GET)
1. Client calls `POST /api/compliance/documents/:docId/download-ticket` with `{ action: 'download' | 'preview', versionNumber? }`.
2. Server enforces full RBAC (`ownerUid`, explicit `sharedWithUids`, or active `BUSINESS_MEMBERS` on an operational business).
3. Server signs a **60-second** Backblaze B2 SigV4 presigned `GET` URL containing `response-content-disposition` (`attachment` for download, `inline` for preview) and `response-content-type`, plus returns the authoritative `sha256` hash.
4. Client fetches the binary directly from B2 (no `Authorization` header), verifies the downloaded bytes against `ticket.sha256` via Web Crypto `crypto.subtle.digest('SHA-256', buffer)`, and opens a local `blob:` URL (permitted by CSP `img-src blob:` and `frame-src blob:`).
5. **Presigned URLs are never persisted in Firestore documents, version records, or access/audit logs.**

---

## 6. Failure Handling, Rollback & Reconciliation

- **Aborted Upload (`POST .../abort`):** Marks `PENDING` session `ABORTED` and executes `DeleteObject` on the staged key if present.
- **Invalid Binary / Magic-Byte Mismatch:** Executes immediate `DeleteObject` rollback and marks session `FAILED`.
- **Firestore Persistence Failure After Upload:**
  - Deletes any half-written parent document and executes compensating `DeleteObject` on the newly uploaded key only.
  - On version replacement (`v2`), **previous versions (`v1`) are never modified or deleted**.
- **Durable Reconciliation Queue (`complianceStorageReconciliation`):**
  - If compensating `DeleteObject` itself fails (e.g., transient B2 outage), the server writes a `PENDING_CLEANUP` job containing `jobId`, `ownerUid`, `docId`, `versionNumber`, `storageObjectPath`, and `reason` so orphaned objects can be swept cleanly without silent leaks.
- **Retention Hold Enforcement:**
  - Documents with `retentionHold == true` or `retentionUntil > today` reject `DELETE` with HTTP `409` while still allowing `ARCHIVE` (which preserves all historical B2 version objects).

---

## 7. Honest Free-Tier Limitations (Backblaze B2)

Backblaze B2 free tier is suitable for Phase 11 MVP and early production with **no payment method required**, subject to the following concrete limits (which are **not** unlimited and **not** permanently guaranteed against vendor policy changes):

- **Storage Cap:** **10 GB** free storage total across the account.
- **Daily Download Cap (Egress):** **1 GB / day** free download bandwidth on accounts without a payment method attached (higher limits apply only if a billing method is added later, which is out of scope for the zero-paid-service constraint).
- **Daily Class B / Class C Transaction Caps:** Free daily allowances apply to `HeadObject`/`GetObject` (Class B) and list/auth operations (Class C). Note that `finalize` performs `HeadObject` + `GetObject` server-side for magic-byte & SHA-256 validation, which counts toward daily download and Class B transaction budgets.
- **Hard Cap Behavior:** When a daily free-tier cap is reached without a payment method, B2 returns HTTP `403`/`429` (`SlowDown` / cap exceeded), which the adapter maps cleanly to HTTP `429 RATE_LIMITED` or `503 STORAGE_UNAVAILABLE` without corrupting Firestore metadata.
- **No Permanent Guarantee:** Free-tier quotas are governed by Backblaze's terms and may change in the future; see Section 9 for provider portability.

---

## 8. Backup & Recovery Procedure

Because Backblaze B2 uses the standard S3 API and all object keys are deterministic (`complianceVault/{ownerUid}/{docId}/v{N}/{safeFileName}`), periodic offline backups can be performed using `rclone` or AWS CLI with a read-only B2 Application Key:

```bash
# Example read-only mirror backup using AWS CLI (run on a secure operator workstation)
AWS_ACCESS_KEY_ID="<READ_ONLY_B2_KEY_ID>" \
AWS_SECRET_ACCESS_KEY="<READ_ONLY_B2_SECRET>" \
aws s3 sync \
  s3://vepari-ai-compliance-vault-7f3c9a/complianceVault/ \
  ./vepari-compliance-vault-backup/ \
  --endpoint-url https://s3.eu-central-003.backblazeb2.com \
  --region eu-central-003
```

Every document version's authoritative `sha256` checksum is stored in Firestore (`complianceDocuments/{docId}/versions/{versionId}`), allowing full post-restore integrity verification (`sha256sum`) against Firestore records.

---

## 9. Provider Portability & Migration Procedure

`S3CompatibleComplianceStorageAdapter` depends only on standard S3v4 APIs (`PutObject`, `GetObject`, `HeadObject`, `DeleteObject`, `getSignedUrl`). To migrate to another S3-compatible provider (e.g., Cloudflare R2, MinIO, AWS S3, Wasabi) in the future:

1. Provision a private bucket on the target S3-compatible provider with matching CORS rules for `https://vepari-ai.vercel.app`.
2. Sync all objects under `complianceVault/` from Backblaze B2 to the target bucket using `rclone sync` or `aws s3 sync`, preserving exact key paths.
3. Verify SHA-256 checksums against Firestore `versions` records.
4. Update `COMPLIANCE_S3_ENDPOINT`, `COMPLIANCE_S3_REGION`, `COMPLIANCE_S3_BUCKET`, `COMPLIANCE_S3_ACCESS_KEY_ID`, `COMPLIANCE_S3_SECRET_ACCESS_KEY`, and the `connect-src` origin in `/vercel.json` and `/firebase.json`.
5. Redeploy — zero object key rewrites or Firestore schema migrations are required.

### Legacy Firebase Storage Compatibility Note
- `FirebaseStorageRestAdapter` is marked `@deprecated` and is no longer the default runtime provider (`createComplianceStorageAdapterFromEnv()` defaults to `BACKBLAZE_B2_S3`).
- `firestore.rules` and `firebase-blueprint.json` accept both `'BACKBLAZE_B2_S3'` and `'FIREBASE_STORAGE_REST'` so historical test/metadata records remain valid. No live Firebase Storage objects existed on `gen-lang-client-0356651259.firebasestorage.app` (bucket returned HTTP 404 prior to migration), so no live binary data migration was required.
