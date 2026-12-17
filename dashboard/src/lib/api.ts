import { supabase } from './supabase';

const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';
let refreshInFlight: Promise<string | null> | null = null;

async function currentAccessToken(): Promise<string | null> {
 if (!supabase) return null;
 if (!refreshInFlight) {
  refreshInFlight = supabase.auth.refreshSession().then(({ data, error }) => error ? null : data.session?.access_token ?? null).finally(() => { refreshInFlight = null; });
 }
 return refreshInFlight;
}

async function send(path: string, token: string, init: RequestInit): Promise<Response> {
 return fetch(`${apiBase}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...init.headers } });
}

export async function api<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
 let response = await send(path, token, init);
 if (response.status === 401 && supabase) {
  const freshToken = await currentAccessToken();
  if (freshToken) response = await send(path, freshToken, init);
  else await supabase.auth.signOut();
 }
 const body: unknown = await response.json();
 if (!response.ok) throw new Error(typeof body === 'object' && body !== null && 'message' in body ? String(body.message) : 'Request failed');
 return body as T;
}
