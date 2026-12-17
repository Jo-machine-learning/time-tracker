# Mobile app

## Setup

Node 20+ and Expo Go or an Android emulator. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_BASE_URL` to the Fastify API.

```sh
npm install
npx expo start
```

`npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` run the mobile checks/export. Expo preview APK: `EXPO_TOKEN=... eas build -p android --profile preview`.

Sessions are stored with Expo SecureStore. The mobile app calls the Fastify API and does not include a Supabase key.
