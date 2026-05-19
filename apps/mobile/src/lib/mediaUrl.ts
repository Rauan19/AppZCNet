import { apiBaseUrl } from './cpf';

/**
 * Monta URL de imagem/arquivo estático usando a mesma base da API (EXPO_PUBLIC_API_URL).
 * Aceita path relativo (/uploads/...) ou URL absoluta (ex.: localhost da API em dev).
 */
export function resolveMediaUrl(urlOrPath: string | null | undefined): string {
  const raw = (urlOrPath ?? '').trim();
  if (!raw) return '';

  const base = apiBaseUrl();
  if (!base) return raw;

  let path = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const u = new URL(raw);
      path = u.pathname + u.search;
    } catch {
      return raw;
    }
  }

  if (!path.startsWith('/')) {
    path = `/uploads/${path.replace(/^uploads\//, '')}`;
  }

  return `${base}${path}`;
}
