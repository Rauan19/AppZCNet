import { notifyUnauthorized } from './authSession';
import { apiBaseUrl } from './cpf';

export function getApiBase(): string {
  return apiBaseUrl();
}

export async function apiFetch(
  path: string,
  init: RequestInit & { token?: string | null } = {},
): Promise<Response> {
  const base = getApiBase();
  if (!base) {
    throw new Error('MISSING_API_URL');
  }
  const { token, headers: h, ...rest } = init;
  const headers = new Headers(h);
  if (!headers.has('Content-Type') && rest.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (/ngrok/i.test(base)) {
    headers.set('ngrok-skip-browser-warning', '1');
  }
  const res = await fetch(`${base}${path.startsWith('/') ? path : `/${path}`}`, {
    ...rest,
    headers,
  });

  if (res.status === 401 && token && !path.startsWith('/auth/')) {
    notifyUnauthorized();
  }

  return res;
}
