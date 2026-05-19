export type InvoiceReminderKind =
  | 'invoice_reminder_2d_before'
  | 'invoice_reminder_1d_before'
  | 'invoice_reminder_due_today'
  | 'invoice_reminder_1d_overdue';

/** Dias até o vencimento (negativo = já venceu). */
export const REMINDER_DAY_OFFSETS: Record<InvoiceReminderKind, number> = {
  invoice_reminder_2d_before: 2,
  invoice_reminder_1d_before: 1,
  invoice_reminder_due_today: 0,
  invoice_reminder_1d_overdue: -1,
};

export function formatValorBr(
  valor: string | number | null | undefined,
): string {
  if (valor == null || valor === '') return '';
  const n =
    typeof valor === 'number'
      ? valor
      : Number(String(valor).replace(/\./g, '').replace(',', '.'));
  if (Number.isFinite(n)) {
    return ` R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  const s = String(valor).trim();
  return s ? ` ${s}` : '';
}

export function formatVencimentoBr(isoYmd: string): string {
  const m = isoYmd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return isoYmd;
}

export function buildReminderMessage(
  kind: InvoiceReminderKind,
  params: { valorFmt: string; vencimentoBr: string; titulo?: string | null },
): { title: string; body: string } {
  const ref = params.titulo?.trim() ? ` (${params.titulo.trim()})` : '';

  switch (kind) {
    case 'invoice_reminder_2d_before':
      return {
        title: 'Fatura vence em 2 dias',
        body: `Olá! Sua fatura ZCnet${ref}${params.valorFmt} vence em 2 dias (${params.vencimentoBr}). Pague pelo app e mantenha sua internet sempre ativa.`,
      };
    case 'invoice_reminder_1d_before':
      return {
        title: 'Amanhã vence sua fatura',
        body: `Lembrete: amanhã (${params.vencimentoBr}) é o vencimento da sua fatura${params.valorFmt}. Quite em Faturas no app com PIX ou boleto — rápido e seguro.`,
      };
    case 'invoice_reminder_due_today':
      return {
        title: 'Vence hoje — não perca o prazo',
        body: `Hoje é o vencimento da sua fatura ZCnet${params.valorFmt}. Se ainda não pagou, acesse Faturas no app agora e evite transtornos na sua conexão.`,
      };
    case 'invoice_reminder_1d_overdue':
      return {
        title: 'Não deixe sua rede bloquear',
        body: `Sua fatura${params.valorFmt} segue em aberto após o vencimento (${params.vencimentoBr}). Regularize hoje em Faturas no app — não deixe sua internet parar por falta de pagamento.`,
      };
  }
}
