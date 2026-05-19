/**
 * Referência das rotas **ISPBOX API v2** extraídas da collection Postman
 * `API ISPBOX V2 - Integração.postman_collection.json` (Autenticação, Clientes,
 * Serviços, Cobranças, Notas fiscais, Relatórios).
 *
 * Base: `{ISPBOX_BASE_URL}/api/v2/...` — header `Authorization: Bearer {token}` e
 * `X-Request-ID: ispbox` (ou o valor configurado na collection).
 *
 * Escopos OAuth2 usados no projeto: ver `ISPBOX_DEFAULT_SCOPE` em `ispbox.constants.ts`.
 */
export const ISPBOX_POSTMAN_V2_ROUTES = [
  { grupo: 'Autenticação', method: 'POST', path: '/api/v2/auth/token/{requestId}', nota: 'Body x-www-form-urlencoded: client_id, client_secret, grant_type=client_credentials|refresh_token, scope' },
  { grupo: 'Clientes', method: 'GET', path: '/api/v2/clientes', nota: 'Query: pesquisa, cpf, nome, tipoServico, servicoInternet, etc. (lista filtros na collection)' },
  { grupo: 'Clientes', method: 'GET', path: '/api/v2/clientes/{clientesId}', nota: 'Detalhes do cliente' },
  { grupo: 'Clientes - Serviços', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos', nota: 'Query opcional: tipoServico=INTERNET|TELEFONE|...' },
  { grupo: 'Clientes - Serviços', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}', nota: 'Query opcional: tipoServico' },
  { grupo: 'Clientes - Serviços', method: 'PATCH', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/status', nota: 'Query: tipoServico, status (0 bloqueado | 1 liberado | 3 suspenso parcial)' },
  { grupo: 'Clientes - Serviços - Internet', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/internet/status', nota: '' },
  { grupo: 'Clientes - Serviços - Internet', method: 'POST', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/internet/desconectar/{desconectarId}', nota: '' },
  { grupo: 'Clientes - Serviços - Internet', method: 'DELETE', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/internet/filtro-mac', nota: '' },
  { grupo: 'Clientes - Serviços', method: 'PATCH', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/desbloqueio-temporario', nota: '' },
  { grupo: 'Clientes - Serviços - Móvel', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/movel/consumo', nota: '' },
  { grupo: 'Clientes - Serviços - Notas fiscais', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/notas-fiscais', nota: '' },
  { grupo: 'Clientes - Serviços - Notas fiscais', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/notas-fiscais/{notasFiscaisId}', nota: 'Query: tipo (NF21|NOTA_DEBITO|NFS|NF55)' },
  { grupo: 'Clientes - Serviços - Notas fiscais', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/notas-fiscais/{notasFiscaisId}/pdf', nota: 'Query: tipoNota, tipoRetorno=binary|string|base64' },
  { grupo: 'Clientes - Serviços - Relatórios', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/relatorios/acessos', nota: '' },
  { grupo: 'Clientes - Serviços - Relatórios', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/relatorios/franquia-dados', nota: '' },
  { grupo: 'Clientes - Serviços - Relatórios', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/relatorios/grafico-banda', nota: '' },
  { grupo: 'Clientes - Serviços - Relatórios', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/relatorios/ligacoes', nota: '' },
  { grupo: 'Clientes - Serviços - Relatórios', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/relatorios/recargas', nota: '' },
  { grupo: 'Clientes - Serviços - Relatórios', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/relatorios/portabilidades', nota: '' },
  { grupo: 'Clientes - Serviços - Cobranças', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/cobrancas', nota: 'Query: tipoServico; opcional vencimentoInicial/Final' },
  { grupo: 'Clientes - Serviços - Cobranças', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/cobrancas/{cobrancasId}', nota: 'Query: tipoServico (ex. INTERNET); PIX do boleto pode vir no corpo' },
  { grupo: 'Clientes - Serviços - Cobranças - Pagamento', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/cobrancas/pagamento/formas', nota: '' },
  { grupo: 'Clientes - Serviços - Cobranças - Pagamento', method: 'GET', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/cobrancas/{cobrancasId}/pagamento/pdf', nota: 'Query: formato=binary|string|base64' },
  { grupo: 'Clientes - Serviços - Cobranças - Pagamento', method: 'POST', path: '/api/v2/clientes/{clientesId}/servicos/{servicosId}/cobrancas/{cobrancasId}/pagamento/qrcode/gerar', nota: 'Query: tipo=PIX|PICPAY|PIX_COBRANCA_HIBRIDA' },
] as const;
