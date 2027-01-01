# Data Quality & Records System — The Checked Register

A full-stack web application built as portfolio evidence for Maria Ajmal's
PROM07 Computing Masters Placement assessment (MSc Applied Data Science with
Placement, University of Sunderland). Maria was a Data Administrator at
Ruman Residential Ltd, September–December 2026. The system demonstrates the
work described in her monthly placement logs: accurate data entry, organised
digital records, sorting and filtering, spotting missing or inconsistent
entries, data validation and quality checking, checking against source, and
confidentiality.

> **Sample data honesty note.** All records in this application are fictional
> dummy data, generated deterministically to model the kind of records work
> described in the placement logs. Names are invented, phone numbers use
> reserved fictional ranges (07700 900xxx / 020 7946 xxxx), emails use
> example domains, and outward postcode districts only, apart from a few deliberately flawed sample values the rules flag. No real
> Ruman Residential Ltd data and no personal contact details are included.
> Using dummy data is itself evidence of confidentiality.

## What it does

- **Overview** — live quality score, completeness, records needing attention,
  and a proof sheet showing a flagged record with margin notes.
- **Records** — server-side search, filters, saved views, sorting and
  pagination over 2,500 company records; add/edit with client and server
  validation, duplicate detection and a mandatory three-point source-check.
- **Quality Queue** — open issues in severity order, bulk selection, fix flow.
- **Rules Register** — validation rules R1–R8 with rationale, placement month
  and live pass/fail counts.
- **Dataset Atlas** — three linked datasets (2,500 company records, 4,200
  documents, 650 quality/change entries): catalogue, relationships and
  lineage, data dictionary, per-field quality profile, full data browser,
  CSV export (full and clean-only) and CSV import with a validation report.
- **Journey & Evidence** — September–December reflection and a learning
  evidence matrix.
- **Portfolio** — Appendices A–I mapped to learning outcomes LO1–LO5 and
  personal skills 1.1–4.3, with honest ready/to-add status.
- **Presentation** — a 9-step, 10-minute guided route in easy words
  (Say this / Show this / This proves) plus the full video script.
- **Confidentiality & Audit** — Administrator/Viewer roles, server-enforced
  contact masking, persisted audit trail, reset demo data.

## Architecture

- **Next.js (App Router, TypeScript)** — server components for pages, route
  handlers under `src/app/api/**` for mutations, export and import.
- **Postgres via `pg`** — deliberately the simplest reliable option: no ORM
  code generation, plain SQL schema in `src/lib/schema.sql`, parameterised
  queries. Works with Neon through the Vercel Marketplace.
- **Repository with two modes** (`src/lib/store.ts`):
  - `DATABASE_URL` set → all reads/writes persist in Postgres; tables are
    created and seeded on first use if empty.
  - `DATABASE_URL` absent → seeded in-memory demo store with a clear
    "demo mode" indicator, so the app runs and can be shown anywhere.
- **Auth** — Administrator/Viewer demo accounts from environment variables,
  signed httpOnly cookie session, server-enforced permissions and masking.
- **Deterministic seed** (`src/lib/seed-data.ts`) — same dummy dataset on
  every install; ~8–12% of records carry deliberate quality issues so the
  quality tooling has real work to do.

## Run locally

```bash
npm install
npm run dev        # demo mode, no database needed
```

Open http://localhost:3000 and sign in with the local demo accounts
(`admin` / `admin123`, `viewer` / `viewer123`) — these defaults only work
outside production; see `.env.example`.

With a local Postgres instead:

```bash
cp .env.example .env.local   # set DATABASE_URL, SESSION_SECRET, passwords
npm run seed                 # create schema + insert dummy dataset
npm run dev
```

Checks:

```bash
npm test           # seed counts, validation, duplicate detection, CSV counts
npm run lint       # TypeScript strict check
npm run build      # production build
```

## Deploy to Vercel

1. Push this project to a GitHub repository.
2. In Vercel, **Add New → Project** and import the repository. Framework
   preset: Next.js. No build settings need changing.
3. In the Vercel project, open **Storage / Marketplace** and add a **Neon
   Postgres** database; connect it to the project so `DATABASE_URL` is set
   automatically.
4. In **Settings → Environment Variables**, add:
   - `SESSION_SECRET` — a long random string.
   - `ADMIN_USERNAME`, `ADMIN_PASSWORD` — choose a real password.
   - `VIEWER_USERNAME`, `VIEWER_PASSWORD` — choose a real password.
   (In production the app refuses demo default passwords.)
5. Deploy. On first request the app creates its tables and seeds the dummy
   dataset if the database is empty. To seed explicitly instead, run
   `DATABASE_URL=... npm run seed` from your machine.
6. Verify: open the production URL, sign in as Administrator, check the
   dashboard shows 2,500 / 4,200 / 650, fix a flagged record, sign out and
   sign in as Viewer to confirm contacts are masked and editing is blocked.
7. Use **Confidentiality & Audit → Reset demo data** (Administrator only)
   to restore the original dummy dataset before recording the video.

## Environment variables

See `.env.example`. Never commit a real `.env` file.

## Limitations

- Demo accounts are for assessment demonstration, not production identity
  management; a real deployment would need proper user management.
- Dummy data only — this system must not be used for real confidential
  records without a data-protection review.
