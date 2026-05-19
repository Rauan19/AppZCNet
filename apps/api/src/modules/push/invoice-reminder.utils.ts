/** Normaliza vencimento para YYYY-MM-DD (fuso America/Sao_Paulo). */
export function parseVencimentoYmd(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  const t = raw.trim();

  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const br = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;

  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  if (y && m && day) return `${y}-${m}-${day}`;
  return null;
}

/** Hoje em YYYY-MM-DD (America/Sao_Paulo). */
export function todayYmdSaoPaulo(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

/** Dias do vencimento até hoje (positivo = ainda não venceu). */
export function daysUntilVencimento(vencimentoYmd: string, todayYmd: string): number {
  const [y1, m1, d1] = vencimentoYmd.split('-').map(Number);
  const [y2, m2, d2] = todayYmd.split('-').map(Number);
  const due = Date.UTC(y1, m1 - 1, d1);
  const today = Date.UTC(y2, m2 - 1, d2);
  return Math.round((due - today) / 86_400_000);
}
