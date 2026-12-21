# Public Enquiry Integration Boundary & Production Security Headers

> Status: **Documentation only** — no server-side enquiry submission endpoint is active on the current static public website.

## 1. Current Public Form Behaviour

All public contact routes (`/contact`, `/contact/general`, `/contact/partnerships`, `/contact/media`, and `/contact/support`) validate input strictly in the browser and prepare a sanitised `mailto:` draft addressed to `aabim.hackathon@gmail.com`. No network request is made and no personal data is transmitted or stored automatically.

Client-side safeguards already implemented:
- Required field checks (`name >= 2`, RFC-style email format, `message >= 15`, explicit consent checkbox).
- Maximum input lengths (`name <= 120`, `email <= 180`, `message <= 2000`).
- ASCII control-character stripping before encoding `mailto:` subject and body parameters.
- Hidden honeypot field (`name="website"`, `tabIndex={-1}`, `aria-hidden="true"`) prepared for spam filtering once a backend exists.
- Accessible error announcements (`aria-invalid`, `aria-describedby`, `role="alert"`, `role="status"`).

## 2. Future Server-Side Enquiry Endpoint Contract

When a verified backend endpoint is approved for public launch (for example `POST /api/public/enquiries`):

1. **Request Schema & Validation**
   - Strictly validate JSON content type and body size (`<= 16 KB`).
   - Allowlist `channel` values (`general`, `partnerships`, `media`, `support`) and `topic` values.
   - Re-validate `name`, `email`, `message`, and `consent === true` server-side (never trust client checks).
   - Reject submissions where the honeypot field is non-empty.
2. **Abuse & Spam Protection**
   - Enforce per-IP and per-email rate limiting (e.g., 5 requests / 15 minutes with `429 Retry-After`).
   - Verify `Origin` matches the owner-verified production domain.
   - Add an accessible, privacy-respecting challenge mechanism only if abuse metrics warrant it.
3. **Privacy & Data Handling**
   - Do not log raw message bodies or full email addresses in application logs.
   - Warn users against submitting PAN, Aadhaar, GSTIN certificates, bank statements, or credentials.
   - Store only minimal fields (`channel`, `topic`, `received_at`, `consent_version`, encrypted/access-controlled contact details) with an owner-approved retention and deletion schedule.
4. **Safe Response Semantics**
   - Return generic acknowledgement text with a ticket reference only after persistence succeeds.
   - Never expose internal stack traces, email server errors, or database details to public callers.

## 3. Recommended Production HTTP Security Headers

Static frontend HTML/JS cannot enforce transport or framing policies directly. Configure these headers at the hosting CDN or reverse proxy once the verified production domain is connected:

```text
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
```

For `Content-Security-Policy`, test in `Content-Security-Policy-Report-Only` first to ensure compatibility with Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) and the inline JSON-LD script injected by `SeoHead.tsx`:

```text
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' mailto:; frame-ancestors 'self'
```
*(Adjust `frame-ancestors` and `img-src` based on deployment hosting requirements.)*
