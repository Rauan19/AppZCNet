import { ConfigService } from '@nestjs/config';

/** URL pública da API (imagens, links). */
export function publicApiUrl(config: ConfigService): string {
  const explicit = config.get<string>('PUBLIC_API_URL')?.replace(/\/$/, '');
  if (explicit) return explicit;
  const port = config.get<string>('PORT') ?? '3000';
  const host = config.get<string>('PUBLIC_API_HOST') ?? 'localhost';
  return `http://${host}:${port}`;
}

export function uploadPublicUrl(
  config: ConfigService,
  relativePath: string,
): string {
  const base = publicApiUrl(config);
  const path = relativePath.replace(/^\/+/, '');
  return `${base}/uploads/${path}`;
}
