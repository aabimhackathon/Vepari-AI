# Security Policy — VEPARI AI

**VEPARI AI — Your AI Co-Founder** (`https://github.com/aabimhackathon/Vepari-AI`) is maintained as a public repository for transparent architecture and engineering evaluation.

## Reporting a Vulnerability

- **Do NOT open a public GitHub Issue with exploit steps, credentials, or reproduction payloads.**
- Report suspected security issues privately using **GitHub Private Vulnerability Reporting** (`Security -> Advisories -> Report a vulnerability`) or by emailing **`aabim.hackathon@gmail.com`** with subject `[SECURITY] VEPARI AI`.
- Include affected file/component paths, minimal non-destructive reproduction notes, and potential impact.

## Repository Security Rules

1. Zero credentials, API keys, KMS keys, `.env` files, database dumps, or real customer/financial PII may ever be committed.
2. Test fixtures and seed scripts must use strictly synthetic Indian business identifiers.
3. Dependencies licensed under `AGPL-3.0`, `Sustainable Use License (SUL)`, or `OpenRAIL-M` are blocked by automated CI license gates.
