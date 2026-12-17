<div align="center">

<img src="docs/clock-in-readme-banner.svg" alt="Clock In — Workforce time, attendance and shift management" width="100%" />

# ⏱️ Clock In

### Workforce time, attendance, and shift management

**Clock in with confidence. Keep every shift, break, and report in one place.**

![Expo](https://img.shields.io/badge/mobile-Expo-4630EB?logo=expo&logoColor=white)
![API](https://img.shields.io/badge/API-Fastify-111111?logo=fastify&logoColor=white)
![Dashboard](https://img.shields.io/badge/dashboard-React-149ECA?logo=react&logoColor=white)
![Database](https://img.shields.io/badge/data-Supabase-3ECF8E?logo=supabase&logoColor=white)

</div>

---

## ✨ What it does

Clock In gives employees a simple way to record work time from their phone, while managers and administrators handle schedules and attendance from a web dashboard.

- 📲 **Employee app:** sign in, clock in/out, record breaks, see shifts, and review attendance history.
- 🧑‍💼 **Team dashboard:** manage employee accounts, plan shifts, review attendance, and export reports.
- ⚡ **Live attendance:** the dashboard refreshes when clock-ins, clock-outs, or breaks change.
- 🛡️ **Access controls:** employee accounts are created by an administrator; role checks, API validation, and database row-level security protect data.
- 🌗 **Light and dark themes:** responsive interfaces for desktop and mobile.

## 🧭 Use cases

| 👤 User | Typical workflow |
|---|---|
| Employee | Sign in → view today’s shift → clock in → start/end breaks → clock out → review history |
| Manager | View live attendance → plan shifts → review late arrivals and hours → export a date-range report |
| Administrator | Add or deactivate accounts → update employee details and passwords → manage schedules and break rules |

```mermaid
flowchart LR
  Employee[📲 Employee] -->|Sign in, clock, breaks, history| Mobile[Clock In mobile app]
  Manager[🧑‍💼 Manager] -->|Attendance, shifts, reports| Dashboard[Web dashboard]
  Admin[🔐 Administrator] -->|Accounts and configuration| Dashboard
  Mobile -->|HTTPS + user access token| API[Fastify API]
  Dashboard -->|HTTPS + user access token| API
  Dashboard -->|Sign-in and live change notifications| Supabase[Supabase Auth and Realtime]
  API -->|Server-only secret key| Supabase
  Supabase --> DB[(Postgres with RLS)]
  classDef people fill:#eef2ff,stroke:#6366f1,color:#1e1b4b,stroke-width:2px
  classDef clients fill:#ecfdf5,stroke:#10b981,color:#064e3b,stroke-width:2px
  classDef services fill:#eff6ff,stroke:#3b82f6,color:#172554,stroke-width:2px
  class Employee,Manager,Admin people
  class Mobile,Dashboard clients
  class API,Supabase,DB services
```

## 🏗️ Architecture

```mermaid
flowchart TB
  subgraph Clients[🖥️ Client applications]
    Mobile[📱 Expo / React Native]
    Web[🌐 React / Vite dashboard]
  end
  subgraph Identity[🔑 Identity and live updates]
    Auth[Supabase Auth]
    Realtime[Supabase Realtime]
  end
  subgraph Server[⚙️ Trusted server]
    API[Fastify + TypeScript API]
    Validation[Zod validation and role checks]
  end
  subgraph Data[🗄️ Data layer]
    Postgres[(Supabase Postgres + RLS)]
  end
  Mobile -->|JWT over HTTPS| API
  Web -->|JWT over HTTPS| API
  Web --> Auth
  Web -. attendance updates .-> Realtime
  API --> Validation
  Validation -->|Server-only Supabase key| Postgres
  API --> Auth
  Realtime --> Postgres
  classDef client fill:#ecfdf5,stroke:#10b981,color:#064e3b,stroke-width:2px
  classDef auth fill:#f5f3ff,stroke:#8b5cf6,color:#3b0764,stroke-width:2px
  classDef server fill:#eff6ff,stroke:#3b82f6,color:#172554,stroke-width:2px
  classDef db fill:#fff7ed,stroke:#f97316,color:#431407,stroke-width:2px
  class Mobile,Web client
  class Auth,Realtime auth
  class API,Validation server
  class Postgres db
```

### 🧰 Stack

| Area | Technology |
|---|---|
| 📱 Mobile | Expo, React Native, TypeScript, Expo Router |
| ⚙️ API | Fastify, TypeScript, Zod, Supabase client |
| 🌐 Dashboard | React, Vite, TypeScript |
| 🗄️ Data and identity | Supabase Postgres, Auth, Realtime, Row Level Security |
| ☁️ Hosting/builds | Vercel for web/API deployments; EAS for Android builds |

## 📁 Repository map

```text
backend/                 Fastify API, seed utility, and backend checks
dashboard/               React administrator and manager dashboard
mobile/                  Expo employee app
supabase/migrations/     Database schema, policies, and migrations
docs/                    Product and implementation notes
REPORT.md                Current implementation notes and known limits
```

## 🚀 Run locally

1. Install Node.js 20.19.4 or newer and npm.
2. Create a Supabase project and apply the SQL files in `supabase/migrations/` in order.
3. Copy each package’s `.env.example` to `.env` and add the project configuration. Never commit `.env` files or place the Supabase secret key in a client app.
4. Install dependencies and start each package from its folder:

```powershell
cd backend
npm install
npm run dev
```

```powershell
cd dashboard
npm install
npm run dev
```

```powershell
cd mobile
npm install
npx expo start
```

See the package README files for environment variable details and deployment commands.

## 👥 Accounts and access

- Public self-registration is disabled. An administrator creates employee accounts from the dashboard.
- Employees can clock and review their own records. Managers and administrators can access team workflows according to API role checks.
- Deactivate an employee to stop sign-in while retaining attendance and shift history. Permanent account deletion is blocked when history exists.
- The seed script requires an explicit `SEED_PASSWORD` and refuses to run with `NODE_ENV=production` or `APP_ENV=production`. Use it only with a development/test project.

## 🔐 Security notes

- Keep `SUPABASE_SECRET_KEY` server-side in the API environment only.
- Client apps may use the Supabase publishable/anon key; database access must remain protected by RLS.
- Review environment variable scopes before redeploying. Rotate any credential that was pasted into a chat or committed by mistake.
- Apply new SQL migrations to the intended Supabase project before deploying code that depends on them.

## 🌍 Current test deployments

These are the project URLs used during manual testing; availability depends on their current hosting configuration:

- 🖥️ Dashboard: [dashboard-jaw-orderking.vercel.app](https://dashboard-jaw-orderking.vercel.app)
- ⚙️ API health: [backend-tawny-nine-67.vercel.app/health](https://backend-tawny-nine-67.vercel.app/health)
- 📦 Expo builds: [Clock In Android builds](https://expo.dev/accounts/jawstudio/projects/tempo-time-tracker/builds)

---

<div align="center">Made for teams that want simple, reliable time tracking. ⏰</div>
