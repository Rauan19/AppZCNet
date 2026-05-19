/**
 * Só para visual do app em desenvolvimento — some quando a API devolver itens reais.
 */
export type NotificacaoKind = 'promo' | 'manutencao' | 'pagamento' | 'geral';

export type NotificacaoItem = {
  id: string;
  titulo: string;
  corpo: string;
  criadoEm: string;
  lido: boolean;
  kind?: NotificacaoKind;
};

export const MOCK_NOTIFICACOES: NotificacaoItem[] = [
  {
    id: 'mock-1',
    kind: 'promo',
    titulo: 'Fibra 600 Mega em promoção',
    corpo:
      'Cliente ZCnet: upgrade com instalação agendada e 2 meses de desconto na mensalidade. Toque em Avisos para falar com a central ou responda pelo app.',
    criadoEm: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    lido: false,
  },
  {
    id: 'mock-2',
    kind: 'pagamento',
    titulo: 'Lembrete de fatura',
    corpo:
      'Sua fatura com vencimento próximo já está disponível na área Início. Pague com PIX ou boleto em poucos toques.',
    criadoEm: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    lido: false,
  },
  {
    id: 'mock-3',
    kind: 'manutencao',
    titulo: 'Manutenção programada na região',
    corpo:
      'Equipe técnica atuando na madrugada de terça para melhoria da rede. Pode haver instabilidade pontual entre 2h e 5h.',
    criadoEm: new Date(Date.now() - 1000 * 60 * 60 * 50).toISOString(),
    lido: true,
  },
];
