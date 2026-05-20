import { apiFetch } from './api';

export type IndicacaoItem = {
  id: string;
  indicatedName: string;
  indicatedCpfMasked: string;
  indicatedPhone: string | null;
  note: string | null;
  status: string;
  statusLabel: string;
  createdAt: string;
};

export async function fetchMinhasIndicacoes(
  token: string,
): Promise<IndicacaoItem[]> {
  const res = await apiFetch('/cliente/indicacoes', { token });
  const body = (await res.json().catch(() => [])) as unknown;
  if (!res.ok || !Array.isArray(body)) return [];
  return body as IndicacaoItem[];
}

export async function enviarIndicacao(
  token: string,
  payload: {
    indicatedName: string;
    indicatedCpf: string;
    indicatedPhone?: string | null;
    note?: string | null;
    campaignTag?: string | null;
  },
): Promise<{ ok: true; item: IndicacaoItem } | { ok: false; message: string }> {
  const res = await apiFetch('/cliente/indicacoes', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const m = data.message;
    const text = Array.isArray(m)
      ? m.join(', ')
      : typeof m === 'string'
        ? m
        : `Erro ${res.status}`;
    return { ok: false, message: text };
  }
  return { ok: true, item: data as IndicacaoItem };
}
