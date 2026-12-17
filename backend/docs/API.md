# API routes

All failures use `{ "statusCode": number, "error": string, "message": string }`. Protected routes require `Authorization: Bearer <access token>`.

| Method | Route | Access |
|---|---|---|
| GET | `/health` | public |
| POST | `/auth/login`, `/auth/refresh`, `/auth/forgot-password` | public |
| POST | `/auth/register` | disabled; request an administrator-created account |
| GET | `/auth/me`, `/profiles/me`, `/break-rules` | authenticated |
| PATCH | `/profiles/me` | authenticated |
| GET | `/profiles`, `/shifts`, `/time-entries`, `/reports/*` | admin or manager |
| POST | `/profiles` | admin |
| PATCH/DELETE | `/profiles/:id`, POST `/profiles/:id/reset-password` | admin; deletion is blocked when history exists |
| GET | `/shifts/my`, `/time-entries/current`, `/time-entries/my` | authenticated |
| POST | `/shifts`, `/time-entries/clock-in`, `/time-entries/clock-out`, `/time-entries/:id/breaks` | staff for shifts; owner for clock actions |
| PATCH | `/shifts/:id`, `/breaks/:id/end`, `/time-entries/:id`, `/time-entries/:id/approve` | staff for shifts/entries; owner ends break |

Example: `curl http://localhost:3000/health`

Example login: `curl -X POST http://localhost:3000/auth/login -H "content-type: application/json" -d '{"email":"employee@timetracker.test","password":"<SEED_PASSWORD>"}'`
