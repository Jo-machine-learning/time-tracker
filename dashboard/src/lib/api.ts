const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';
export async function api<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
 const response = await fetch(`${apiBase}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...init.headers } });
 const body: unknown = await response.json();
 if (!response.ok) throw new Error(typeof body === 'object' && body !== null && 'message' in body ? String(body.message) : 'Request failed');
 return body as T;
}
