# The Checked Register — Data Quality & Records System

A full-stack web application for checking company records against eight
validation rules (R1–R8), fixing what fails, and exporting clean data.

Sample data is fictional: 2,500 company records, 4,200 documents and 650
quality-log entries, generated deterministically with a deliberate share of
quality issues.

## Features

- **Overview** — quality score, completeness, issue breakdown, proof sheet
  of a flagged record.
- **Records** — search, filter, sort, saved views; add/edit with validation,
  duplicate detection and a mandatory three-point source-check.
- **Quality Queue** — open issues in severity order, with bulk selection.
- **Rules Register** — rules R1–R8 with live pass/fail counts.
- **Dataset Atlas** — catalogue, data dictionary, per-field quality
  profile, data browser, CSV export (full or clean-only) and CSV import
  with a validation report.
- **Confidentiality & Audit** — Administrator/Viewer roles, server-enforced
  contact masking for viewers, audit trail, sample-data reset.

## Stack

- Next.js (App Router) + TypeScript
- Postgres via `pg` (Neon on Vercel); without `DATABASE_URL` the app runs
  in seeded in-memory demo mode
- HMAC-signed httpOnly session cookie; login rate-limiting; security headers

## Run locally

```bash
npm install
npm run dev        # demo mode, no database needed
npm test
npm run build
```

Local demo accounts (non-production only): `admin` / `admin123`,
`viewer` / `viewer123`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (omit for demo mode) |
| `SESSION_SECRET` | Long random string for signing sessions |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Administrator account |
| `VIEWER_USERNAME` / `VIEWER_PASSWORD` | Viewer account |

In production the app refuses demo default passwords. Tables are created
and seeded automatically on first use when `DATABASE_URL` is set.

## Deployment

Deploy on Vercel from this repository (framework preset: Next.js), add a
Neon Postgres database from the Vercel Marketplace so `DATABASE_URL` is
set, configure the environment variables above, and redeploy.
