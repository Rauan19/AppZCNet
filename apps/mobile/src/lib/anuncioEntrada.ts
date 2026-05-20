import { apiFetch } from './api';

export type AnuncioEntrada = {
  id: string;
  titulo: string;
  mensagem: string;
  imageUrl: string | null;
  linkUrl: string | null;
};

function parseAnuncio(raw: unknown): AnuncioEntrada | null {
  if (raw == null || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== 'string' || typeof o.mensagem !== 'string') return null;
  return {
    id: o.id,
    titulo: typeof o.titulo === 'string' ? o.titulo : 'Anúncio',
    mensagem: o.mensagem,
    imageUrl: typeof o.imageUrl === 'string' ? o.imageUrl : null,
    linkUrl: typeof o.linkUrl === 'string' ? o.linkUrl : null,
  };
}

export async function fetchAnunciosEntrada(
  token: string,
): Promise<AnuncioEntrada[]> {
  const res = await apiFetch('/cliente/anuncio-entrada', { token });
  const raw = await res.text().catch(() => '');
  if (!res.ok) {
    if (__DEV__) {
      console.warn('[anuncio] API erro', res.status, raw.slice(0, 200));
    }
    return [];
  }
  if (!raw.trim()) return [];
  let body: unknown;
  try {
    body = JSON.parse(raw) as unknown;
  } catch {
    return [];
  }
  if (Array.isArray(body)) {
    return body
      .map((item) => parseAnuncio(item))
      .filter((x): x is AnuncioEntrada => x != null);
  }
  const single = parseAnuncio(body);
  return single ? [single] : [];
}
