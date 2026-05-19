import type { ImageSourcePropType } from 'react-native';
import { apiFetch } from './api';
import { apiBaseUrl } from './cpf';
import { resolveMediaUrl } from './mediaUrl';

function imageSource(uri: string): ImageSourcePropType {
  const headers =
    apiBaseUrl().includes('ngrok') || uri.includes('ngrok')
      ? { 'ngrok-skip-browser-warning': '1' }
      : undefined;
  return headers ? { uri, headers } : { uri };
}

export type HomePromoSlide = {
  id: string;
  source: ImageSourcePropType;
  accessibilityLabel?: string;
  linkUrl?: string | null;
};

export type PromocaoApi = {
  id: string;
  titulo: string;
  subtitulo: string | null;
  imageUrl: string;
  linkUrl: string | null;
};

export async function fetchPromocoesHome(token: string): Promise<HomePromoSlide[]> {
  const res = await apiFetch('/cliente/promocoes', { token });
  const body = (await res.json().catch(() => [])) as unknown;
  if (!res.ok || !Array.isArray(body)) return [];
  return (body as PromocaoApi[])
    .map((p) => {
      const uri = resolveMediaUrl(p.imageUrl);
      return { p, uri };
    })
    .filter(({ uri }) => Boolean(uri))
    .map(({ p, uri }) => ({
      id: p.id,
      source: imageSource(uri),
      accessibilityLabel: p.titulo,
      linkUrl: p.linkUrl,
    }));
}
