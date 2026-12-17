# Time Tracker

Time clock application composed of an Expo app, Fastify API, and React admin console.

## Architecture

```mermaid
flowchart LR
  Mobile[Expo mobile] -->|Bearer JWT| API[Fastify API]
  Dashboard[React dashboard] -->|Auth and Realtime| Supabase[Supabase Auth and Postgres]
  Dashboard -->|Bearer JWT| API
  API -->|server-side key| Supabase
```

| Layer | Stack |
|---|---|
| Mobile | Expo, React Native, TypeScript, Expo Router |
| API | Fastify, TypeScript, Zod, Supabase |
| Dashboard | React, Vite, TypeScript, Tailwind |
| Data | Supabase Postgres, Auth, private Storage |

## Repository layout

`backend/` API and tests · `dashboard/` admin web application · `mobile/` Expo app · `supabase/migrations/` database schema.

## Quick start

Each package has its own README and `.env.example`. Copy the example to `.env`, configure a **new** Supabase project, apply the migrations only after confirming the target project is empty, then install and run each package using its README.

Production project URL is intentionally not embedded. Deployment is not configured; create a new Supabase project and set package env values before deployment.

## Demo accounts and videos

Seed accounts are created by `npm run seed` in the backend; set `SEED_PASSWORD` to a local demo password first. No credentials are seeded into a remote project by this repository. Add the walkthrough and mandatory Strength Showcase video links here after recording.

## Design decisions

- Server timestamps govern clock and break actions; client time is only for display.
- Partial unique indexes prevent concurrent duplicate open entries and breaks.
- An open break closes automatically when a user clocks out.
- Weekly overtime is the headline metric; entries are bucketed in `Africa/Cairo`.
- Roles come from server-managed `app_metadata`; signup always creates employees.
- Dashboard uses Supabase Auth and Realtime; all business data operations go through Fastify.

## Security

Keep `.env` files outside version control. The Supabase secret key belongs only in `backend/.env`; dashboard and mobile use only public configuration. RLS, strict route validation, rate limits, generic auth failures, CSV injection mitigation, and role checks are included in the implementation. Rotate any credentials that have been shared in chat before using them for a real deployment.

## Deployment

Deployment commands and required environment variables are documented in package READMEs. Provision a clean Supabase project first; the configured production project was left unchanged. Record deployments and verification in `REPORT.md`.
