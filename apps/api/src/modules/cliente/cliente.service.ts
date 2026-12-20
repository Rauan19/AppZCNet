import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AxiosError } from 'axios';
import { montarEnderecoCliente } from '../auth/cliente-endereco.util';
import { IspboxService } from '../ispbox/ispbox.service';

type JsonRecord = Record<string, unknown>;

function isJsonRecord(v: unknown): v is JsonRecord {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Corpo bruto da ISPBOX: array, objeto único ou `{ data: ... }`. */
function extrairNucleoStatusInternet(raw: unknown): unknown {
  if (raw == null) return null;
  if (Array.isArray(raw)) return raw;
  if (!isJsonRecord(raw)) return raw;
  const d = raw.data;
  if (Array.isArray(d)) return d;
  if (d !== undefined && d !== null && isJsonRecord(d)) return d;
  return raw;
}

function strScalar(v: unknown): string | null {
  if (typeof v === 'string' && v.trim()) return v.trim();
  if (typeof v === 'number' && !Number.isNaN(v)) return String(v);
  return null;
}

/** Interpreta um registro de sessão / status (campos comuns em RADIUS/PPP). */
function inferOnlineItem(r: JsonRecord): boolean | null {
  const boolKeys = [
    'online',
    'conectado',
    'conectada',
    'linkAtivo',
    'ativo',
    'sessaoAtiva',
    'isOnline',
    'connected',
  ];
  for (const k of boolKeys) {
    const v = r[k];
    if (v === true) return true;
    if (v === false) return false;
    if (v === 1 || v === '1') return true;
    if (v === 0 || v === '0') return false;
  }
  const statusKeys = [
    'status',
    'estado',
    'situacao',
    'estadoConexao',
    'pppStatus',
    'pppoeStatus',
    'linkStatus',
    'situacaoConexao',
  ];
  for (const k of statusKeys) {
    const s =
      strScalar(r[k])
        ?.toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') ?? '';
    if (!s) continue;
    if (
      /offline|desconect|desativ|inativ|^down$|bloquead|encerrad|nao\s+(?:(?:esta|se encontra)\s+)?(?:conectad|ativ)/i.test(
        s,
      )
    ) {
      return false;
    }
    if (/online|conectad|ativ|^up$|linked|autenticad|sessao/i.test(s)) {
      return true;
    }
  }
  return null;
}

export function interpretarEstadoInternet(raw: unknown): boolean | null {
  const core = extrairNucleoStatusInternet(raw);
  if (Array.isArray(core)) {
    if (core.length === 0) return false;
    const records = core.filter(isJsonRecord);
    if (records.length === 0) return null;
    const states = records.map(inferOnlineItem);
    if (states.some((state) => state === true)) return true;
    if (states.every((state) => state === false)) return false;
    return null;
  }
  if (isJsonRecord(core)) return inferOnlineItem(core);
  return null;
}

function linhasAmigaveisSessao(r: JsonRecord): { label: string; valor: string }[] {
  const tryKeys = (label: string, keys: string[]) => {
    for (const k of keys) {
      const v = strScalar(r[k]);
      if (v) return { label, valor: v } as const;
    }
    return null;
  };
  const out: { label: string; valor: string }[] = [];
  const pairs: [string, string[]][] = [
    ['Usuário', ['usuario', 'login', 'username', 'user', 'pppLogin', 'ppp_login']],
    ['IPv4', ['ip', 'ipv4', 'enderecoIp', 'ipAddress', 'framedipaddress', 'framedIpAddress']],
    ['MAC', ['mac', 'macAddress', 'callingStationId', 'callingstationid']],
    [
      'Início da sessão',
      [
        'inicio',
        'start',
        'sessionStart',
        'dataInicio',
        'connectedSince',
        'acctstarttime',
        'dataConexao',
      ],
    ],
    ['NAS', ['nas', 'nasIp', 'nasIdentifier', 'nasipaddress']],
    ['Download', ['download', 'rx', 'bytesIn', 'acctinputoctets']],
    ['Upload', ['upload', 'tx', 'bytesOut', 'acctoutputoctets']],
  ];
  for (const [label, keys] of pairs) {
    const row = tryKeys(label, keys);
    if (row) out.push(row);
  }
  return out;
}

/** DTO estável para o app (evita lista JSON bruta). */
export const INTERNET_STATUS_VIEW = 'internet-status' as const;

function montarInternetStatusView(raw: unknown): JsonRecord {
  const core = extrairNucleoStatusInternet(raw);
  if (core == null) {
    return {
      view: INTERNET_STATUS_VIEW,
      online: false,
      titulo: 'Sem dados',
      mensagem: 'A operadora não retornou informações de status.',
      detalhes: [],
    };
  }

  if (Array.isArray(core)) {
    if (core.length === 0) {
      return {
        view: INTERNET_STATUS_VIEW,
        online: false,
        titulo: 'Internet inativa',
        mensagem:
          'Nenhuma sessão ativa no momento. Se o equipamento estiver ligado, aguarde alguns minutos ou reinicie o roteador.',
        detalhes: [],
      };
    }
    const records = core
      .map((x) => (isJsonRecord(x) ? x : null))
      .filter((x): x is JsonRecord => x != null);
    let anyOnline: boolean | null = null;
    for (const r of records) {
      const inf = inferOnlineItem(r);
      if (inf === true) anyOnline = true;
      else if (inf === false && anyOnline !== true) anyOnline = false;
    }
    const online = anyOnline !== false;
    const titulo = online ? 'Internet ativa' : 'Sem conexão';
    const mensagem = online
      ? records.length === 1
        ? 'Há 1 sessão conectada na rede.'
        : `Há ${records.length} sessões conectadas na rede.`
      : 'Os dados indicam sessão encerrada ou offline.';

    const detalhes: { label: string; valor: string }[] = [];
    records.forEach((r, idx) => {
      const lines = linhasAmigaveisSessao(r);
      if (records.length > 1) {
        detalhes.push({ label: `Conexão ${idx + 1}`, valor: '—' });
      }
      for (const row of lines) {
        detalhes.push(row);
      }
    });
    return { view: INTERNET_STATUS_VIEW, online, titulo, mensagem, detalhes };
  }

  if (isJsonRecord(core)) {
    const inf = inferOnlineItem(core);
    let online: boolean;
    if (inf === true) online = true;
    else if (inf === false) online = false;
    else {
      online = linhasAmigaveisSessao(core).length > 0;
    }
    const titulo = online ? 'Internet ativa' : 'Sem conexão';
    const mensagem = online
      ? 'Sua linha está com sinais de uso na rede.'
      : 'Não encontramos sessão ativa ou dados típicos de conexão neste retorno.';
    const detalhes = linhasAmigaveisSessao(core);
    return { view: INTERNET_STATUS_VIEW, online, titulo, mensagem, detalhes };
  }

  return {
    view: INTERNET_STATUS_VIEW,
    online: false,
    titulo: 'Status',
    mensagem: 'Formato de resposta não reconhecido.',
    detalhes: [{ label: 'Resposta', valor: String(core) }],
  };
}

function pickString(obj: JsonRecord, keys: string[]): string | null {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v;
  }
  return null;
}

/** Compara `tipoServico` sem depender de acentos (ex.: MÓVEL vs MOVEL). */
function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function pickScalar(obj: JsonRecord, keys: string[]): string | number | null {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' || typeof v === 'number') return v;
  }
  return null;
}

/** Mesma regra do bot (`handlers.js`): com data de pagamento preenchida = já pago → não lista. */
function cobrancaEstaPendente(c: JsonRecord): boolean {
  const id = c.id ?? c.cobrancaId ?? c.cobrancasId;
  if (id == null || id === '') return false;

  const dp =
    c.dataPagamento ??
    c.data_pagamento ??
    c.dataPagamentoReal ??
    c.data_pagamento_real;
  if (dp !== null && dp !== undefined && String(dp).trim() !== '') {
    return false;
  }

  const statusDescricao = (
    pickString(c, ['statusDescricao', 'status_descricao', 'status', 'situacao']) ??
    ''
  ).toLowerCase();
  if (
    statusDescricao.includes('pago') ||
    statusDescricao.includes('quitado') ||
    statusDescricao.includes('liquidado')
  ) {
    return false;
  }

  return true;
}

function dataVencimentoCobranca(c: JsonRecord): string {
  return (
    pickString(c, [
      'dataVencimento',
      'data_vencimento',
      'vencimento',
      'dataVencimentoTitulo',
    ]) ?? ''
  );
}

function parecePayloadPixEmv(s: string): boolean {
  const t = s.trim();
  return t.length >= 50 && /^000201\d{2}/.test(t);
}

/**
 * PIX copia-e-cola / EMV costuma vir no GET da cobrança (corpo do boleto), não só no POST
 * `qrcode/gerar`. Aceita vários nomes de campo e objetos aninhados (`boleto`, `pagamento`, …).
 */
function extrairPixPayloadDaCobranca(
  rec: JsonRecord | null | undefined,
  depth = 0,
): string | null {
  if (!rec || depth > 8) return null;

  const diretas = pickString(rec, [
    'pixCopiaECola',
    'copiaECola',
    'copia_e_cola',
    'payload',
    'emv',
    'codigoPix',
    'codigo_pix',
    'qrCode',
    'qrcode',
    'QrCode',
    'textoQrCode',
    'brCode',
    'pixPayload',
    'pix_payload',
  ]);
  if (diretas) {
    const t = diretas.trim();
    if (parecePayloadPixEmv(t) || t.length >= 70) return t;
  }

  const chavesAninhadas = [
    'boleto',
    'pagamento',
    'dadosPix',
    'pix',
    'dadosPagamento',
    'fatura',
  ];
  for (const k of chavesAninhadas) {
    const v = rec[k];
    if (isJsonRecord(v)) {
      const sub = extrairPixPayloadDaCobranca(v, depth + 1);
      if (sub) return sub;
    }
    if (Array.isArray(v) && v.length > 0 && isJsonRecord(v[0])) {
      const sub = extrairPixPayloadDaCobranca(v[0] as JsonRecord, depth + 1);
      if (sub) return sub;
    }
  }

  for (const v of Object.values(rec)) {
    if (typeof v === 'string' && parecePayloadPixEmv(v)) return v.trim();
    if (isJsonRecord(v)) {
      const sub = extrairPixPayloadDaCobranca(v, depth + 1);
      if (sub) return sub;
    }
  }
  return null;
}

export type FaturaResumoDto = {
  id: string;
  titulo: string | null;
  valor: string | number | null;
  vencimento: string | null;
  situacao: string | null;
};

export type ClienteNotificacaoDto = {
  id: string;
  titulo: string;
  corpo: string;
  criadoEm: string;
  lido: boolean;
};

@Injectable()
export class ClienteService {
  private readonly logger = new Logger(ClienteService.name);

  constructor(private readonly ispbox: IspboxService) {}

  /**
   * Escolhe `servicosId` estável para a ISPBOX.
   * Quando a listagem cai no fallback “todos os serviços”, o índice [0] pode não ser internet —
   * relatórios e status costumam exigir serviço de banda; consumo móvel prioriza linha móvel.
   */
  private escolherServicoId(
    servicos: JsonRecord[],
    tiposPreferidos: string[],
  ): string | null {
    const tipoNorm = (s: JsonRecord) =>
      stripAccents(
        (pickString(s, ['tipoServico', 'tipo', 'tipo_servico']) ?? '').toUpperCase(),
      );
    const prefs = tiposPreferidos.map((k) => stripAccents(k.toUpperCase()));
    for (const kw of prefs) {
      const found = servicos.find((s) => tipoNorm(s).includes(kw));
      if (found) {
        const sid = found.id ?? found.servicosId ?? found.servicoId;
        if (sid != null) return String(sid);
      }
    }
    const s0 = servicos[0];
    const sid = s0.id ?? s0.servicosId ?? s0.servicoId;
    return sid != null ? String(sid) : null;
  }

  /** Serviço para internet / relatórios / status (prioriza banda fixa ou internet). */
  private async primeiroServicoId(clienteId: string): Promise<string | null> {
    const servicos = (await this.ispbox.listarServicos(clienteId)) as JsonRecord[];
    if (!servicos.length) return null;
    return this.escolherServicoId(servicos, [
      'INTERNET',
      'FIBRA',
      'PPPOE',
      'RADIO',
      'RÁDIO',
    ]);
  }

  /** Serviço para rota `movel/consumo` (prioriza plano móvel, senão internet combinada). */
  private async primeiroServicoIdMovel(clienteId: string): Promise<string | null> {
    const servicos = (await this.ispbox.listarServicos(clienteId)) as JsonRecord[];
    if (!servicos.length) return null;
    return this.escolherServicoId(servicos, [
      'MOVEL',
      'MÓVEL',
      'CELULAR',
      'DADOS',
      'INTERNET',
    ]);
  }

  private mapCobranca(c: JsonRecord): FaturaResumoDto {
    const idRaw = c.id ?? c.cobrancaId ?? c.cobrancasId;
    const id = idRaw != null ? String(idRaw) : '';
    return {
      id,
      titulo: pickString(c, ['descricao', 'titulo', 'nome', 'observacao']),
      valor: pickScalar(c, [
        'valor',
        'valorTotal',
        'total',
        'valorTotalCobranca',
        'valorCobranca',
      ]),
      vencimento: pickString(c, [
        'dataVencimento',
        'vencimento',
        'data_vencimento',
        'dataVencimentoTitulo',
      ]),
      situacao: pickString(c, ['situacao', 'status', 'estado', 'situacaoCobranca']),
    };
  }

  async listarFaturasResumo(clienteId: string) {
    try {
      const servicos = await this.ispbox.listarServicos(clienteId);
      if (!servicos.length) {
        return {
          nomePlano: null as string | null,
          faturaDestaque: null as FaturaResumoDto | null,
          faturas: [] as FaturaResumoDto[],
          totalPendentes: 0,
        };
      }

      const s0 = servicos[0] as JsonRecord;
      const servicoIdRaw = s0.id ?? s0.servicosId ?? s0.servicoId;
      const servicoId =
        servicoIdRaw != null ? String(servicoIdRaw) : null;
      if (!servicoId) {
        return {
          nomePlano: null,
          faturaDestaque: null,
          faturas: [],
          totalPendentes: 0,
        };
      }

      const nomePlano =
        pickString(s0, ['descricao', 'nome', 'tipoServico', 'plano']) ??
        'Serviço';

      const cobrancas = await this.ispbox.listarCobrancas(clienteId, servicoId);
      const pendentes = cobrancas
        .map((c) => c as JsonRecord)
        .filter(cobrancaEstaPendente);
      pendentes.sort((a, b) => {
        const da = dataVencimentoCobranca(a);
        const db = dataVencimentoCobranca(b);
        if (!da && !db) return 0;
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db);
      });
      const faturas = pendentes.map((c) => this.mapCobranca(c));
      const faturaDestaque = faturas[0] ?? null;

      return {
        nomePlano,
        faturaDestaque,
        faturas,
        totalPendentes: faturas.length,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível carregar as faturas: ${msg}`,
      );
    }
  }

  /**
   * Perfil do titular na ISPBOX (`GET /api/v2/clientes/{id}`), com campos já
   * normalizados para o app (sem expor o JSON bruto inteiro).
   */
  async perfil(clienteId: string) {
    try {
      const raw = await this.ispbox.detalharCliente(clienteId);
      if (!raw) {
        throw new NotFoundException('Cliente não encontrado na operadora.');
      }
      const nome =
        pickString(raw, ['nome', 'razaoSocial', 'fantasia']) ?? null;
      const telefone = pickString(raw, [
        'telefone',
        'celular',
        'fone',
        'telefonePrincipal',
      ]);
      const email = pickString(raw, ['email', 'emailPrincipal']);
      const documento = pickString(raw, ['cpf', 'cnpj', 'documento']);
      return {
        nome,
        telefone: telefone ?? null,
        email: email ?? null,
        documento: documento ?? null,
        endereco: montarEnderecoCliente(raw),
      };
    } catch (e) {
      if (e instanceof NotFoundException) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível carregar o perfil: ${msg}`,
      );
    }
  }

  async relatorioAcessos(clienteId: string): Promise<unknown> {
    return this.executarRelatorio(clienteId, 'acessos');
  }

  async relatorioFranquiaDados(clienteId: string): Promise<unknown> {
    return this.executarRelatorio(clienteId, 'franquia-dados');
  }

  async relatorioGraficoBanda(clienteId: string): Promise<unknown> {
    return this.executarRelatorio(clienteId, 'grafico-banda');
  }

  private async executarRelatorio(
    clienteId: string,
    segment: 'acessos' | 'franquia-dados' | 'grafico-banda',
  ): Promise<unknown> {
    try {
      const servicoId = await this.primeiroServicoId(clienteId);
      if (!servicoId) {
        return {
          vazio: true,
          mensagem: 'Nenhum serviço encontrado para montar o relatório.',
        };
      }
      return await this.ispbox.getRelatorio(clienteId, servicoId, segment);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível carregar o relatório: ${msg}`,
      );
    }
  }

  /** Status da conexão internet na ISPBOX (`.../internet/status`). */
  async statusInternet(clienteId: string): Promise<unknown> {
    try {
      const servicoId = await this.primeiroServicoId(clienteId);
      if (!servicoId) {
        return {
          vazio: true,
          mensagem: 'Nenhum serviço encontrado.',
        };
      }
      const st = await this.ispbox.obterStatusInternet(clienteId, servicoId);
      if (st == null) {
        return {
          vazio: true,
          mensagem:
            'Status da internet não disponível (serviço ou rota não encontrados).',
        };
      }
      return montarInternetStatusView(st);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível carregar o status da internet: ${msg}`,
      );
    }
  }

  /** Consumo móvel (`.../movel/consumo`) — usa o mesmo primeiro serviço da listagem. */
  async consumoMovel(clienteId: string): Promise<unknown> {
    try {
      const servicoId = await this.primeiroServicoIdMovel(clienteId);
      if (!servicoId) {
        return {
          vazio: true,
          mensagem: 'Nenhum serviço encontrado.',
        };
      }
      return await this.ispbox.listarConsumoMovel(clienteId, servicoId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível carregar o consumo móvel: ${msg}`,
      );
    }
  }

  async formasPagamento(clienteId: string): Promise<unknown> {
    try {
      const servicoId = await this.primeiroServicoId(clienteId);
      if (!servicoId) {
        return { vazio: true, mensagem: 'Nenhum serviço encontrado.' };
      }
      return await this.ispbox.listarFormasPagamento(clienteId, servicoId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível carregar as formas de pagamento: ${msg}`,
      );
    }
  }

  /**
   * GET ISPBOX `.../servicos/{servicoId}/cobrancas/{cobrancaId}` (ex.: `?tipoServico=INTERNET`)
   * até achar a cobrança em algum serviço do cliente.
   */
  async detalheCobrancaIspbox(clienteId: string, cobrancaId: string): Promise<unknown> {
    try {
      const servicos = (await this.ispbox.listarServicos(clienteId)) as JsonRecord[];
      if (!servicos.length) {
        return { vazio: true, mensagem: 'Nenhum serviço encontrado.' };
      }
      const ids = servicos
        .map((s) => s.id ?? s.servicosId ?? s.servicoId)
        .filter((v): v is string | number => v !== null && v !== undefined && v !== '')
        .map((v) => String(v));

      for (const servicoId of ids) {
        const detalhe = await this.ispbox.obterCobranca(clienteId, servicoId, cobrancaId);
        if (detalhe) {
          return { servicoIdUsado: servicoId, cobrancaId, detalhe };
        }
      }
      return {
        vazio: true,
        mensagem: 'Cobrança não encontrada em nenhum serviço deste cliente.',
        cobrancaId,
        servicosTentados: ids,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível obter o detalhe da cobrança: ${msg}`,
      );
    }
  }

  async gerarQrcodePagamento(
    clienteId: string,
    cobrancaId: string,
    tipo?: 'PIX' | 'PICPAY' | 'PIX_COBRANCA_HIBRIDA',
  ): Promise<unknown> {
    try {
      const servicos = (await this.ispbox.listarServicos(clienteId)) as JsonRecord[];
      if (!servicos.length) {
        return { vazio: true, mensagem: 'Nenhum serviço encontrado.' };
      }
      const ids = servicos
        .map((s) => s.id ?? s.servicosId ?? s.servicoId)
        .filter((v): v is string | number => v !== null && v !== undefined && v !== '')
        .map((v) => String(v));

      const tipoEfetivo = tipo ?? 'PIX';

      let lastErr: unknown;
      for (let i = 0; i < ids.length; i++) {
        const servicoId = ids[i];
        const isLastServico = i === ids.length - 1;
        try {
          if (tipoEfetivo === 'PIX') {
            const detalhe = await this.ispbox.obterCobranca(
              clienteId,
              servicoId,
              cobrancaId,
            );
            const pixDaCobranca = extrairPixPayloadDaCobranca(detalhe);
            if (pixDaCobranca) {
              return { payload: pixDaCobranca };
            }
          }

          const out = await this.ispbox.gerarQrcodePagamento(
            clienteId,
            servicoId,
            cobrancaId,
            tipo ?? 'PIX',
          );
          if (out) return out;
        } catch (err) {
          lastErr = err;
          // Próximo serviço: mismatch de rota ou falha genérica quando ainda há outro servicoId.
          if (err instanceof AxiosError && [400, 404, 422].includes(err.response?.status ?? 0)) {
            continue;
          }
          // Erro após esgotar combinações de query na ISPBOX (ex.: throw new Error(msg)) — tenta outro servicoId.
          if (!(err instanceof AxiosError) && err instanceof Error && !isLastServico) {
            continue;
          }
          throw err;
        }
      }

      if (lastErr instanceof Error) throw lastErr;
      return { vazio: true, mensagem: 'QR Code não disponível.' };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.logger.error(
        `[PIX] falha ao gerar QR Code clienteId=${clienteId} cobrancaId=${cobrancaId}: ${msg}`,
        e instanceof Error ? e.stack : undefined,
      );
      throw new InternalServerErrorException(
        `Não foi possível gerar o QR Code: ${msg}`,
      );
    }
  }

  async pdfBoleto(clienteId: string, cobrancaId: string): Promise<unknown> {
    try {
      const servicos = (await this.ispbox.listarServicos(clienteId)) as JsonRecord[];
      if (!servicos.length) {
        return { vazio: true, mensagem: 'Nenhum serviço encontrado.' };
      }
      const ids = servicos
        .map((s) => s.id ?? s.servicosId ?? s.servicoId)
        .filter((v): v is string | number => v !== null && v !== undefined && v !== '')
        .map((v) => String(v));

      let lastErr: unknown;
      for (let i = 0; i < ids.length; i++) {
        const servicoId = ids[i];
        const isLastServico = i === ids.length - 1;
        try {
          const raw = await this.ispbox.obterPdfBoleto(
            clienteId,
            servicoId,
            cobrancaId,
            'base64',
          );
          if (typeof raw === 'string' && raw.trim()) {
            return { base64: raw.trim(), cobrancaId };
          }
          if (
            raw &&
            typeof raw === 'object' &&
            !Array.isArray(raw) &&
            'base64' in (raw as Record<string, unknown>)
          ) {
            const b = (raw as { base64?: unknown }).base64;
            if (typeof b === 'string' && b.trim()) {
              return { base64: b.trim(), cobrancaId };
            }
          }
        } catch (err) {
          lastErr = err;
          if (err instanceof AxiosError && [400, 404, 422].includes(err.response?.status ?? 0)) {
            continue;
          }
          if (!(err instanceof AxiosError) && err instanceof Error && !isLastServico) {
            continue;
          }
          throw err;
        }
      }

      if (lastErr instanceof Error) throw lastErr;
      return { vazio: true, mensagem: 'PDF do boleto não disponível.' };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new InternalServerErrorException(
        `Não foi possível obter o PDF do boleto: ${msg}`,
      );
    }
  }
}
