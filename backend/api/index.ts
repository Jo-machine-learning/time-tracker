import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadConfig } from '../src/config/env.js';
import { buildApp } from '../src/app.js';
const app = await buildApp(loadConfig());
export default async function handler(request: IncomingMessage, response: ServerResponse): Promise<void> {
  await app.ready();
  app.server.emit('request', request, response);
}
