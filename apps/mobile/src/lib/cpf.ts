export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** Máscara 000.000.000-00 a partir de até 11 dígitos. */
export function formatCpfMask(digits: string): string {
  const d = digitsOnly(digits).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Fallback quando EXPO_PUBLIC_API_URL não está definida (build de produção). */
const API_BASE_URL_PROD = 'https://apiapp.zcnetprovedor.com.br';

export function apiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  return API_BASE_URL_PROD;
}
