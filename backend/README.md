# Backend API

## Prerequisites
Node.js 20.19+ (React Native dependencies in companion packages need this baseline), npm, and a clean Supabase project.

## Setup

```sh
npm install
copy .env.example .env
# Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
npm run dev
```

Apply `../supabase/migrations` to a newly created project only after confirming the target database is empty. Never put `SUPABASE_SECRET_KEY` in a client package. Configure `CORS_ORIGINS` as a comma-separated allow-list.

## Commands

`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. `npm run seed` creates demo users; use a non-production `SEED_PASSWORD`.

## Deploy

Configure backend environment variables in the Vercel project and deploy this directory. Do not pass a token on a command line. Verify `/health` and `/docs` after deployment.
