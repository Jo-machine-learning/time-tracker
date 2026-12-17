import 'dotenv/config';
import { loadConfig } from './config/env.js';
import { buildApp } from './app.js';
const app = await buildApp(loadConfig());
await app.listen({ host: '0.0.0.0', port: loadConfig().PORT });
