export type NotificacaoKind = 'promo' | 'manutencao' | 'pagamento' | 'geral';

export type NotificacaoItem = {
  id: string;
  titulo: string;
  corpo: string;
  criadoEm: string;
  lido: boolean;
  kind?: NotificacaoKind;
};
