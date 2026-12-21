# VEPARI AI — Phase 1 Clean Foundation Documentation (V4.2.3)

## 1. Repository Structure & Package Boundaries

- `apps/web` (`@vepari/web`): React 19 + Vite 8 + Tailwind CSS v4 frontend isolated on **TypeScript `^7.1.2`**. Serves the Phase 1 Heritage Shell (`#3B2F2A`, `#C8A96B`, `#7D622D`, `#5A6B4F`, `#B45B4A`, `#F2E8D6`, `#FAF7F2`) with `Lora`, `Cinzel`, `Noto Sans Tamil`, `IBM Plex Mono`, dark-mode variant, and 23-language/RTL switcher.
- `apps/api` (`@vepari/api`): NestJS `12.x` native ESM (`NodeNext`) backend isolated on **TypeScript `~6.0.3`**, paired with **Prisma `7.10.1` LTS** (`@prisma/adapter-mariadb` + `mariadb`) targeting **MySQL `8.4 LTS`**. Contains only `/api/v1/health` and the Phase 1 database schema/triggers—zero Phase 2 auth or Phase 3+ business endpoints.
- `packages/i18n-heritage`, `packages/auth-contracts`, `packages/accounting-core`, `packages/statutory-rules`: Pure zero-decorator ESM TypeScript contracts shared cleanly across TS `~6.0.x` (`apps/api`) and TS `7.x` (`apps/web`).
- `apps/mobile`, `services/ai-ml`, `infra/terraform`, `poc/`, `tests/e2e/`: Structural placeholders/skeletons matching V4.2.3.

## 2. Development Commands (Root `pnpm` v10 Delegation)

All workspace commands operate from the repository root via **Corepack + `pnpm@10.34.10`** (`bun.lock` removed; no competing package managers):

- `pnpm dev` — Runs `@vepari/web` Vite server on port `3000` (`0.0.0.0`) for AI Studio preview compatibility.
- `pnpm build` — Builds shared `packages/*` and `@vepari/web` production bundle.
- `pnpm build:all` — Builds `packages/*`, `@vepari/web`, and `@vepari/api`.
- `pnpm lint` / `pnpm typecheck` — Runs workspace-wide typechecks across all packages and apps.
- `pnpm prisma:validate` / `pnpm prisma:generate` — Validates `apps/api/prisma/schema.prisma` and generates the Prisma 7 client.

## 3. AI Studio Runtime Limitations & Deviations Register

1. **AI Studio Root Script Delegation & Host Lockfile Behavior:** AI Studio runs `npm run dev` (port `3000`), `npm run build`, and `npm run lint` from the repository root. Root `package.json` delegates these commands cleanly to `corepack pnpm` workspace targets so the V4.2.3 monorepo operates inside AI Studio without flattening `apps/web` back to root. Note that the AI Studio host container supervisor may periodically auto-run `bun install` on snapshot/boot; `.gitignore` and `ci-security.yml` explicitly ignore/block `bun.lock` so `pnpm-lock.yaml` remains the sole tracked lockfile.
2. **No Local `mysql` or `docker` Daemon in Container:** `prisma validate` and `prisma generate` execute locally, while live `MySQL 8.4` DDL deployment, composite FK enforcement, `CHECK` constraints, and `BEFORE UPDATE`/`BEFORE DELETE` immutability triggers (`apps/api/scripts/verify-mysql-foundation.mjs`) require GitHub Actions (`mysql:8.4` service in `.github/workflows/ci-api-mysql.yml`) or an external MySQL `8.4` server.
3. **Brand Asset Originals (`BLOCKED` — Verified PNG Derivatives Preserved Separately):** Recursive workspace and GitHub inspection confirmed **zero `.webp` or `.svg` master brand files** exist. The two supplied PNG assets (`App Icon.png` and `Brand.png`) and their byte-for-byte identical copies are preserved untouched in `apps/web/src/assets/brand/derived/` and `public/assets/aistudio/`. `apps/web/src/assets/brand/originals/` remains strictly empty except `.gitkeep`, and `manifest.sha256` has intentionally **not** been generated because original WEBP masters remain unresolved.
4. **No `LICENSE` File Committed:** Per owner instruction and V4.2.3 `D3`, `LICENSE` is omitted until proprietary source-available wording completes legal review.
5. **Product Architecture Scope Boundary:** `product_architecture_v1.md` is the current product reference (with V1.1 in separate development); Phase 1 code intentionally excludes Phase 2+ authentication and Business OS / GHCI modules.

## 4. Brand Asset Discovery & Verification Evidence

Recursive scan across the workspace (including untracked root files, `public/`, `apps/`, `packages/`, and GitHub `origin/main`) identified **2 unique supplied PNG images** across **6 workspace file instances** and **0 WEBP / SVG / ICO / raster master files**:

| Logical Asset | Workspace Paths | Format | Dimensions | Size (Bytes) | SHA-256 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **App Icon (PNG)** | `./App Icon.png`<br>`./apps/web/src/assets/brand/derived/App Icon.png`<br>`./public/assets/aistudio/App_Icon_67ec17c2.png`<br>`./apps/web/dist/assets/aistudio/App_Icon_67ec17c2.png` | PNG (8-bit RGB) | `1254 × 1254` | `1,606,892` | `67ec17c26f0019eadeddd6e517505455c9783f53215c9ccffe6dc3b49d740d95` | Verified supplied PNG derivative (not WEBP master) |
| **Brand Guideline Sheet (PNG)** | `./Brand.png`<br>`./apps/web/src/assets/brand/derived/Brand.png`<br>`./public/assets/aistudio/Brand_15eb83ea.png`<br>`./apps/web/dist/assets/aistudio/Brand_15eb83ea.png` | PNG (8-bit RGB) | `1536 × 1024` | `1,824,198` | `15eb83eac320575482140da430081c747107088530001a24af1ee81b92d20b37` | Verified supplied PNG derivative (not WEBP master) |

### Verification Against V4.2.3 Brand Specifications
- **Color Palette (`Brand.png` vs `packages/i18n-heritage`):** Exact 6-swatch match (`#3B2F2A` Deep Brown, `#C8A96B` Heritage Gold, `#5A6B4F` Olive Green, `#B45B4A` Terracotta, `#F2E8D6` Warm Beige, `#FAF7F2` Ivory White), augmented in V4.2.3 by `#7D622D` Antique Bronze for WCAG AA small-text contrast on ivory and `#1F1815` / `#2B221E` dark surfaces.
- **Motifs & Lockups (`App Icon.png` & `Brand.png`):** Matches the 12-petal Heritage Gold mandala, Deep Brown bilingual Tamil-Latin `"ai"` monogram, `VEPARI AI` wordmark, English tagline (`SEE. UNDERSTAND. GROW.`), and Tamil tagline (`பார். புரிந்து கொள். வளர.` / footer `வளரு. GROW.`).
- **Typography Alignment:** `Brand.png` specifies `Cinzel Semibold` (display) and `Nirmala UI Semibold Tamil` (Windows system font). Per V4.2.3 decision, `Cinzel` is preserved for the wordmark/selected display headers, `Lora` is used for primary English prose, `Noto Sans Tamil` leads with `Nirmala UI` fallback for cross-platform Tamil rendering, and `IBM Plex Mono` provides tabular numeric alignment.
- **Preservation Guarantee:** Neither PNG was redrawn, resized, recompressed, renamed in-place, deleted, or converted to WEBP. `apps/web/src/assets/brand/originals/` contains only `.gitkeep`, and `manifest.sha256` remains uncreated pending genuine WEBP masters.

## 5. Phase 1 Blocker Register

| Item | Area | Status | Details & Resolution Path |
| :--- | :--- | :--- | :--- |
| 1–6 | Monorepo (`pnpm` v10), shared ESM packages, Heritage Web shell, NestJS 12 / Prisma 7 schema & migrations, skeletons, legal registry | **Complete (Local)** | Verified locally via `pnpm build:all`, `pnpm lint`, `prisma validate/generate`, and `@vepari/api` unit tests. |
| 7 | Official Brand WEBP Masters & `manifest.sha256` | **BLOCKED (Unresolved)** | Supplied PNG assets verified and preserved byte-for-byte in `apps/web/src/assets/brand/derived/`; original `.webp` masters not yet supplied so `originals/` holds only `.gitkeep` and `manifest.sha256` is withheld. |
| 8 | GitHub Remote Push, Branch Rules & Security Toggles | **BLOCKED (No Credentials)** | Local fast-forward commits ready above `origin/main` (`bc4ae77`); container lacks GitHub auth/`gh` CLI. |
| 9 | Live MySQL `8.4 LTS` Trigger & Constraint Verification | **BLOCKED (No Daemon)** | Container lacks `mysql`/`docker`; requires `.github/workflows/ci-api-mysql.yml` or external MySQL 8.4 host. |

## 6. Owner Guide: Pushing Local Commits & Enabling GitHub Protections

Because the build environment has no GitHub credentials or `gh` CLI, complete these steps from an authorized terminal and GitHub UI:

1. **Verify local history before pushing (fast-forward descendant of `bc4ae77` — never `--force`):**
   ```bash
   git log --oneline --decorate
   git push -u origin main
   ```
2. **Configure Public Repository Security (`Settings -> Code security`):**
   - Enable **Dependabot alerts** and **Dependabot security updates**.
   - Enable **Secret scanning** and **Push protection**.
3. **Configure Solo/Early-Team Branch Protection (`Settings -> Rules -> Rulesets` or `Branches` on `main`):**
   - Restrict deletions (`Block deletions`).
   - Block force pushes (`Block force pushes`).
   - Require a pull request before merging (`Required approvals: 0` while single owner; raise to `>= 1` non-author approval with CODEOWNERS review once `>= 2` active maintainers are added).
   - Require status checks to pass (`Gitleaks Secret Scan`, `Dependency Audit & Forbidden License Gate`, `Trivy Filesystem Vulnerability Scan`, `Shared Packages + Web Typecheck, Lint & Bundle Budget`, `NestJS 12 ESM (TS ~6.0) + Live MySQL 8.4 Migration & Trigger Suite`).
4. **Run External MySQL `8.4 LTS` Verification (If Testing Locally Outside GitHub Actions):**
   ```bash
   export DATABASE_URL="mysql://USER:PASSWORD@127.0.0.1:3306/vepari_test"
   corepack pnpm --filter @vepari/api exec prisma migrate deploy
   corepack pnpm --filter @vepari/api run test:mysql-foundation
   ```
