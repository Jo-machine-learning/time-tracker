# Clock In — Review and Change Log

## Scope

This report reflects a source review of the Clock In mobile app, Fastify API, React dashboard, and Supabase migrations. Deployment behavior and hosted database contents were not changed by this source-only update.

## Security and correctness changes

- Public self-registration now returns an explicit “ask an administrator” response. New accounts are created by the administrator workflow.
- The seed utility has no built-in password, requires an explicit strong `SEED_PASSWORD`, and refuses production environments.
- Employee deletion checks for attendance and shift history; records are retained and must be preserved by deactivating the employee. A new migration adds database-level `RESTRICT` protections for those records and keeps audit references nullable.
- Reports now group by the requested day/week/month period, return per-employee summaries, and calculate daily overtime after combining an employee’s entries for that date.
- Report date-only inputs and dashboard day boundaries use the configured IANA timezone, including daylight-saving changes.
- Dashboard Supabase configuration accepts the current publishable-key name and the legacy anon-key name; `.env.example` documents the current name.

## README

The README now includes colorful badges, user workflows, a GitHub-compatible architecture diagram, a repository map, local setup guidance, access rules, security notes, and the test deployment URLs used during manual testing.

## Remaining operational actions

1. Apply `supabase/migrations/0005_preserve_employee_history.sql` to the Supabase project before deploying the matching API revision.
2. Set `SEED_PASSWORD` only when intentionally seeding a development or test database. Do not run the seed script against production.
3. Redeploy the API and dashboard after setting the correct environment variables. Vite environment values are embedded at build time.
4. Dependency advisories should be rechecked against the current package lockfiles; Expo/React Native dependency changes must stay compatible with the installed Expo SDK.
5. Rotate credentials previously exposed in conversation or screenshots.

## Important limitation

These changes are in the local repository until committed and deployed. A database migration must be applied separately in Supabase; changing this SQL file alone does not update a hosted database.

The current dashboard production dependency audit reports no vulnerabilities, and the backend production dependency audit previously reported none. Mobile still has upstream Expo/React Native dependency advisories; resolving those requires an Expo SDK-compatible dependency upgrade and should be handled with a dedicated compatibility pass.
