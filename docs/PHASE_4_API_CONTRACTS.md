# Phase 4 API Contracts & Private Admin Boundary

> **SUPERSEDED (Historical Reference Only):** The NestJS `/api/v1` backend, MySQL, Prisma, and `ADMIN_TOKEN_SECRET` flow documented below were removed during the Firebase-only Spark migration. See `/docs/FIREBASE_ARCHITECTURE.md` and `/docs/PUBLIC_ENQUIRY_INTEGRATION_BOUNDARY.md` for the active architecture.

All routes previously sat under the legacy NestJS global prefix `/api/v1`.

## Public Endpoints (No Auth Required)

| Method | Path | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Existing Phase 1 foundation status | `200` |
| `POST` | `/api/v1/public/enquiries` | Persist validated public enquiry (5 req / 15 min / IP, 64KB limit, honeypot check, 24h dedupe hash) | `201`, `202` (honeypot discarded), `400`, `409`, `429`, `503` |
| `GET` | `/api/v1/public/updates` | List **PUBLISHED** articles only (`?category=&limit=&offset=`) | `200`, `400`, `503` |
| `GET` | `/api/v1/public/updates/:slug` | Fetch single **PUBLISHED** article (drafts/archived return `404`) | `200`, `400`, `404`, `503` |
| `GET` | `/api/v1/public/resources` | List **PUBLISHED** resources & HTTPS source refs (`?category=&limit=&offset=`) | `200`, `400`, `503` |
| `GET` | `/api/v1/public/resources/:slug` | Fetch single **PUBLISHED** resource & sources | `200`, `400`, `404`, `503` |

## Private Administration Endpoints (`Authorization: Bearer <HS256 token>`)

All private endpoints fail closed with `503 ADMIN_AUTH_NOT_CONFIGURED` if `ADMIN_TOKEN_SECRET` is unset, `401` on invalid/expired tokens, and `403` on insufficient role. Zero public admin UI links or public admin registration routes exist.

| Method | Path | Required Roles |
| :--- | :--- | :--- |
| `GET` | `/api/v1/admin/enquiries` | `ENQUIRY_MANAGER`, `SUPER_ADMIN` |
| `PATCH` | `/api/v1/admin/enquiries/:id/status` | `ENQUIRY_MANAGER`, `SUPER_ADMIN` |
| `GET` | `/api/v1/admin/articles` | `CONTENT_EDITOR`, `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `POST` | `/api/v1/admin/articles` | `CONTENT_EDITOR`, `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `PATCH` | `/api/v1/admin/articles/:id` | `CONTENT_EDITOR`, `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `POST` | `/api/v1/admin/articles/:id/transition` | `DRAFT → IN_REVIEW`: editors+; `PUBLISH`/`ARCHIVE`/restore: `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `GET` | `/api/v1/admin/resources` | `CONTENT_EDITOR`, `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `POST` | `/api/v1/admin/resources` | `CONTENT_EDITOR`, `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `PATCH` | `/api/v1/admin/resources/:id` | `CONTENT_EDITOR`, `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `POST` | `/api/v1/admin/resources/:id/transition` | `DRAFT → IN_REVIEW`: editors+; `PUBLISH`/`ARCHIVE`/restore: `CONTENT_PUBLISHER`, `SUPER_ADMIN` |
| `GET` | `/api/v1/admin/audit-logs` | `SUPER_ADMIN` |
