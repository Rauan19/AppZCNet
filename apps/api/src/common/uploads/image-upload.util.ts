import { extname } from 'node:path';

const ALLOWED_EXT = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
  '.jfif',
  '.pjpeg',
]);

/** Windows costuma enviar mimetype vazio ou application/octet-stream para JPG/PNG. */
export function isAllowedImageUpload(file: {
  originalname: string;
  mimetype?: string;
}): boolean {
  const ext = extname(file.originalname).toLowerCase();
  const mime = (file.mimetype ?? '').toLowerCase();
  if (ALLOWED_EXT.has(ext)) return true;
  if (mime.startsWith('image/')) return true;
  return false;
}

export const IMAGE_UPLOAD_HINT =
  'Use JPG, PNG, WebP ou GIF (máx. 8 MB). No Windows, prefira arquivos .jpg ou .png.';
