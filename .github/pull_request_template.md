## Summary

- What architectural or Phase scope does this PR cover?

## V4.2.3 Verification Checklist

- [ ] No secrets, `.env` files, database dumps, or real customer/financial PII introduced.
- [ ] TypeScript isolation preserved (`apps/api` on `~6.0.x`, `apps/web` on `^7.0.2`).
- [ ] No `AGPL-3.0` (`PyMuPDF`), `SUL` (`n8n`), or `OpenRAIL-M` (`Surya`) dependencies introduced.
- [ ] Brand assets in `apps/web/src/assets/brand/originals/` remain unmodified.
- [ ] Build, lint, and typecheck pass locally.
