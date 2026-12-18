import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';
import {
  ISPBOX_DEFAULT_SCOPE,
  ISPBOX_TIPO_SERVICO_MOVEL,
} from './ispbox.constants';

type JsonRecord = Record<string, unknown>;

@Injectable()
export class IspboxService {
  private readonly logger = new Logger(IspboxService.name);
  private accessToken: string | null = null;
  private tokenExpiry = 0;
  private tokenRequest: Promise<string> | null = null;

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  private baseUrl(): string {
    const raw = this.config.get<string>('ISPBOX_BASE_URL', '');
    return raw.replace(/\/$/, '');
  }

  private clientId(): string {
    return this.config.get<string>('ISPBOX_CLIENT_ID', '');
  }

  private clientSecret(): string {
    return this.config.get<string>('ISPBOX_CLIENT_SECRET', '');
  }

  async getAccessToken(): Promise<string> {
    const secret = this.clientSecret();
    if (!secret?.trim()) {
      throw new Error('ISPBOX_CLIENT_SECRET não está configurado no .env');
    }

    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    if (!this.tokenRequest) {
      this.tokenRequest = this.requestAccessToken(secret);
    }

    const request = this.tokenRequest;
    try {
      return await request;
    } finally {
      if (this.tokenRequest === request) {
        this.tokenRequest = null;
      }
    }
  }

  private async requestAccessToken(secret: string): Promise<string> {
    const body = new URLSearchParams({
      client_id: this.clientId(),
      client_secret: secret,
      grant_type: 'client_credentials',
      scope: ISPBOX_DEFAULT_SCOPE,
    });

    const requestId =
      this.config.get<string>('ISPBOX_AUTH_TOKEN_REQUEST_ID', 'ispbox').trim() ||
      'ispbox';

    try {
      const { data } = await firstValueFrom(
        this.http.post<JsonRecord>(
          `${this.baseUrl()}/api/v2/auth/token/${encodeURIComponent(requestId)}`,
          body.toString(),
          {
            headers: {
              'X-Request-ID': 'ispbox',
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          },
        ),
      );

      if (data?.status === 'error') {
        throw new Error(String(data.message ?? 'Erro na autenticação'));
      }

      const token = data?.access_token;
      if (typeof token !== 'string') {
        throw new Error('Resposta da ISPBOX sem access_token');
      }

      this.accessToken = token;
      this.tokenExpiry = Date.now() + 3500 * 1000;
      return token;
    } catch (err) {
      if (err instanceof AxiosError && err.response?.status === 400) {
        const msg = (err.response?.data as JsonRecord)?.message;
        if (msg === 'Client authentication failed') {
          throw new Error(
            'Autenticação falhou. Verifique ISPBOX_CLIENT_SECRET no .env',
          );
        }
      }
      this.logger.warn(`Falha ao obter token ISPBOX: ${String(err)}`);
      throw err;
    }
  }

  /** Busca cliente por CPF (mesma lógica de variações do bot). */
  async buscarClientePorCpf(cpf: string): Promise<JsonRecord | null> {
    let token = await this.getAccessToken();
    let cpfLimpo = cpf.replace(/\D/g, '');
    if (cpfLimpo.length < 11) {
      cpfLimpo = cpfLimpo.padStart(11, '0');
    }
    if (cpfLimpo.length !== 11) {
      throw new Error('CPF deve ter 11 dígitos');
    }

    const buscarComCpf = async (cpfParaBuscar: string): Promise<JsonRecord | null> => {
      const { data } = await firstValueFrom(
        this.http.get<JsonRecord | JsonRecord[]>(`${this.baseUrl()}/api/v2/clientes`, {
          headers: {
            'X-Request-ID': 'ispbox',
            Authorization: `Bearer ${token}`,
          },
          params: { pesquisa: cpfParaBuscar },
        }),
      );

      if (data && typeof data === 'object' && !Array.isArray(data) && data.status === 'error') {
        return null;
      }

      let clientes: JsonRecord[] = [];
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const inner = data.data;
        if (Array.isArray(inner)) {
          clientes = inner as JsonRecord[];
        } else if (inner && typeof inner === 'object') {
          clientes = [inner as JsonRecord];
        }
      } else if (Array.isArray(data)) {
        clientes = data as JsonRecord[];
      }

      return this.escolherClientePorCpf(clientes) ?? null;
    };

    const procurarCliente = async (): Promise<JsonRecord | null> => {
      let cliente = await buscarComCpf(cpfLimpo);
      if (cliente) return cliente;

      if (cpfLimpo.length === 11) {
        cliente = await buscarComCpf(cpfLimpo.substring(1));
        if (cliente) return cliente;
      }

      if (cpfLimpo.startsWith('0') && cpfLimpo.length === 11) {
        const semZero = cpfLimpo.replace(/^0+/, '');
        if (semZero.length >= 10) {
          cliente = await buscarComCpf(semZero);
          if (cliente) return cliente;
        }
      }

      if (cpfLimpo.length === 11) {
        cliente = await buscarComCpf(cpfLimpo.substring(2));
        if (cliente) return cliente;
      }

      return null;
    };

    try {
      return await procurarCliente();
    } catch (err) {
      if (this.isAccessTokenRevokedError(err)) {
        this.logger.warn(
          `Token ISPBOX revogado ao buscar cliente; limpando cache e tentando novamente. ${this.formatHttpErrorForLog(err)}`,
        );
        this.accessToken = null;
        this.tokenExpiry = 0;
        token = await this.getAccessToken();

        try {
          return await procurarCliente();
        } catch (retryErr) {
          this.logger.warn(
            `Falha ao buscar cliente na ISPBOX após renovar token: ${this.formatHttpErrorForLog(retryErr)}`,
          );
          throw new Error(
            'Falha ao consultar cliente na ISPBOX após renovar a autenticação. Tente novamente em instantes.',
          );
        }
      }

      if (err instanceof AxiosError) {
        this.logger.warn(
          `Falha ao buscar cliente na ISPBOX: ${this.formatHttpErrorForLog(err)}`,
        );
        throw new Error(
          'Falha ao consultar cliente na ISPBOX. Tente novamente em instantes.',
        );
      }
      throw err;
    }
  }

  private async escolherClientePorCpf(clientes: JsonRecord[]): Promise<JsonRecord | null> {
    if (clientes.length <= 1) return clientes[0] ?? null;

    const candidatosComId = clientes
      .map((cliente) => {
        const id = cliente.id ?? cliente.clienteId ?? cliente.clientesId;
        return id != null ? { cliente, id: String(id) } : null;
      })
      .filter((c): c is { cliente: JsonRecord; id: string } => c != null);

    for (const candidato of candidatosComId) {
      try {
        const servicos = await this.listarServicos(candidato.id);
        if (servicos.length > 0) {
          this.logger.warn(
            `CPF duplicado na ISPBOX; usando cliente ${candidato.id} por possuir ${servicos.length} serviço(s).`,
          );
          return candidato.cliente;
        }
      } catch (err) {
        this.logger.warn(
          `Falha ao validar serviços de cliente duplicado ${candidato.id}: ${this.formatHttpErrorForLog(err)}`,
        );
      }
    }

    this.logger.warn(
      `CPF duplicado na ISPBOX; nenhum cadastro com serviço encontrado, usando primeiro resultado.`,
    );
    return clientes[0] ?? null;
  }

  private isAccessTokenRevokedError(err: unknown): boolean {
    if (!(err instanceof AxiosError)) return false;

    const status = err.response?.status;
    if (status !== 400 && status !== 401) return false;

    const raw = err.response?.data;
    let text = '';
    try {
      text =
        raw === undefined
          ? ''
          : typeof raw === 'string'
            ? raw
            : JSON.stringify(raw);
    } catch {
      text = String(raw);
    }

    return /access_denied|revoked|token de autentica[cç][aã]o inv[aá]lido/i.test(text);
  }

  private throwIfIspboxError(data: unknown, fallback: string): void {
    if (
      data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data as JsonRecord).status === 'error'
    ) {
      throw new Error(String((data as JsonRecord).message ?? fallback));
    }
  }

  /** Corpo JSON da ISPBOX: erro semântico ou unwrap de `data`. */
  private unwrapRelatorioOuLista(data: unknown, erroLabel: string): unknown {
    if (
      data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data as JsonRecord).status === 'error'
    ) {
      throw new Error(String((data as JsonRecord).message ?? erroLabel));
    }
    const rec = data as JsonRecord | unknown[] | null;
    if (rec && typeof rec === 'object' && !Array.isArray(rec) && 'data' in rec) {
      return (rec as JsonRecord).data;
    }
    return data;
  }

  private ispboxParamRetryable(status: number | undefined): boolean {
    return status === 400 || status === 404 || status === 422;
  }

  /** Mensagem para o cliente + detalhe técnico em `errors[]` (ex.: empty reply do gateway PIX). */
  private formatIspboxPix400Message(body: JsonRecord | undefined): string {
    const raw =
      body && typeof body === 'object' && !Array.isArray(body) && typeof body.message === 'string'
        ? body.message.trim()
        : '';
    const base = raw || 'Requisição inválida (400) na ISPBOX';
    const errors =
      body && typeof body === 'object' && !Array.isArray(body) ? body.errors : undefined;
    if (!Array.isArray(errors) || errors.length === 0) return base;
    const parts = errors
      .map((e) => (typeof e === 'string' ? e.trim() : JSON.stringify(e)))
      .filter((s) => s.length > 0);
    if (parts.length === 0) return base;
    return `${base} — ${parts.slice(0, 3).join('; ')}`;
  }

  /** Resumo seguro para log (corpo HTTP truncado). */
  private formatHttpErrorForLog(err: unknown, maxLen = 2500): string {
    if (err instanceof AxiosError) {
      const st = err.response?.status;
      const raw = err.response?.data;
      let body = '';
      try {
        body =
          raw === undefined
            ? ''
            : typeof raw === 'string'
              ? raw
              : JSON.stringify(raw);
      } catch {
        body = String(raw);
      }
      if (body.length > maxLen) body = `${body.slice(0, maxLen)}…`;
      return `HTTP ${String(st)} ${err.message}${body ? ` | response=${body}` : ''}`;
    }
    if (err instanceof Error) return err.message;
    return String(err);
  }

  private extractArray(data: unknown): JsonRecord[] {
    if (!data || typeof data !== 'object') return [];
    const o = data as JsonRecord;
    const inner = o.data;
    if (Array.isArray(inner)) return inner as JsonRecord[];
    if (Array.isArray(data)) return data as JsonRecord[];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      return [inner as JsonRecord];
    }
    return [];
  }

  async listarServicos(clientesId: string): Promise<JsonRecord[]> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl()}/api/v2/clientes/${clientesId}/servicos`;
    const headers = {
      'X-Request-ID': 'ispbox',
      Authorization: `Bearer ${token}`,
    };

    let { data } = await firstValueFrom(
      this.http.get<JsonRecord>(url, {
        headers,
        params: { tipoServico: 'INTERNET' },
      }),
    );

    this.throwIfIspboxError(data, 'Erro ao listar serviços');
    let servicos = this.extractArray(data);
    if (servicos.length === 0) {
      const res2 = await firstValueFrom(
        this.http.get<JsonRecord>(url, { headers }),
      );
      data = res2.data;
      this.throwIfIspboxError(data, 'Erro ao listar serviços');
      servicos = this.extractArray(data);
    }

    return servicos;
  }

  async listarCobrancas(
    clientesId: string,
    servicosId: string,
  ): Promise<JsonRecord[]> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl()}/api/v2/clientes/${clientesId}/servicos/${servicosId}/cobrancas`;
    const headers = {
      'X-Request-ID': 'ispbox',
      Authorization: `Bearer ${token}`,
    };

    const tryGet = async (params?: Record<string, string | number>) => {
      const { data } = await firstValueFrom(
        this.http.get<JsonRecord>(url, { headers, params }),
      );
      return data;
    };

    const carregarPadrao = async (): Promise<JsonRecord[]> => {
      let data: unknown;
      try {
        data = await tryGet({
          tipoServico: 'INTERNET',
          limit: 100,
          per_page: 100,
        });
      } catch {
        try {
          data = await tryGet({ limit: 100, per_page: 100 });
        } catch {
          data = await tryGet();
        }
      }

      this.throwIfIspboxError(data, 'Erro ao listar cobranças');
      return this.extractArray(data);
    };

    let cobrancas = await carregarPadrao();

    for (const janela of this.janelasAnuaisVencimentoCobrancas()) {
      try {
        const dataComPeriodo = await tryGet({
          tipoServico: 'INTERNET',
          limit: 200,
          per_page: 200,
          ...janela,
        });
        this.throwIfIspboxError(dataComPeriodo, 'Erro ao listar cobranças por período');
        cobrancas = this.mesclarCobrancasPorId([
          ...cobrancas,
          ...this.extractArray(dataComPeriodo),
        ]);
      } catch (err) {
        this.logger.warn(
          `Falha ao complementar cobranças por vencimento cliente=${clientesId} servico=${servicosId} janela=${janela.vencimentoInicial}..${janela.vencimentoFinal}: ${this.formatHttpErrorForLog(err)}`,
        );
      }
    }

    return cobrancas;
  }

  private janelasAnuaisVencimentoCobrancas(): {
    vencimentoInicial: string;
    vencimentoFinal: string;
  }[] {
    const year = new Date().getFullYear();
    return [year - 1, year, year + 1].map((y) => ({
      vencimentoInicial: `${y}-01-01`,
      vencimentoFinal: `${y}-12-31`,
    }));
  }

  private mesclarCobrancasPorId(cobrancas: JsonRecord[]): JsonRecord[] {
    const seen = new Set<string>();
    const out: JsonRecord[] = [];

    for (const cobranca of cobrancas) {
      const id =
        cobranca.id ??
        cobranca.cobrancaId ??
        cobranca.cobrancasId ??
        cobranca.codigo ??
        cobranca.numero;
      const key = id != null && String(id).trim() ? String(id) : null;
      if (key) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      out.push(cobranca);
    }

    return out;
  }

  /**
   * GET `.../cobrancas/{cobrancasId}` — detalhe da cobrança (ex.: `?tipoServico=INTERNET`).
   * O provedor pode expor o PIX copia-e-cola / EMV do boleto neste retorno em vez de exigir
   * `POST .../pagamento/qrcode/gerar`.
   */
  async obterCobranca(
    clientesId: string,
    servicosId: string,
    cobrancasId: string,
  ): Promise<JsonRecord | null> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}/cobrancas/${encodeURIComponent(cobrancasId)}`;
    const paramAttempts: (Record<string, string> | undefined)[] = [
      { tipoServico: 'INTERNET' },
      { tipoServico: ISPBOX_TIPO_SERVICO_MOVEL },
      undefined,
    ];
    let lastErr: unknown;
    for (const params of paramAttempts) {
      try {
        const { data } = await firstValueFrom(
          this.http.get<JsonRecord>(url, {
            headers: this.authHeaders(token),
            params,
          }),
        );
        this.throwIfIspboxError(data, 'Erro ao obter cobrança');
        return this.unwrapDataRecord(data);
      } catch (err) {
        lastErr = err;
        if (
          err instanceof AxiosError &&
          this.ispboxParamRetryable(err.response?.status)
        ) {
          continue;
        }
        throw err;
      }
    }
    if (lastErr instanceof AxiosError && lastErr.response?.status === 404) {
      return null;
    }
    throw lastErr instanceof Error
      ? lastErr
      : new Error('Erro ao obter cobrança');
  }

  private authHeaders(token: string): Record<string, string> {
    return {
      'X-Request-ID': 'ispbox',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };
  }

  /** Corpo único quando a API devolve `{ data: { ... } }` ou o próprio objeto. */
  private unwrapDataRecord(data: unknown): JsonRecord | null {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const o = data as JsonRecord;
    if (
      o.data !== undefined &&
      o.data !== null &&
      typeof o.data === 'object' &&
      !Array.isArray(o.data)
    ) {
      return o.data as JsonRecord;
    }
    return o;
  }

  /**
   * GET `/api/v2/clientes/{id}` — detalhes do cliente (Postman: Clientes → Detalhes).
   * Índice de rotas: `postman-v2.routes.ts`.
   */
  async detalharCliente(clientesId: string): Promise<JsonRecord | null> {
    const token = await this.getAccessToken();
    try {
      const { data } = await firstValueFrom(
        this.http.get<JsonRecord>(
          `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}`,
          { headers: this.authHeaders(token) },
        ),
      );
      this.throwIfIspboxError(data, 'Erro ao obter detalhes do cliente');
      return this.unwrapDataRecord(data);
    } catch (err) {
      if (err instanceof AxiosError && err.response?.status === 404) {
        return null;
      }
      throw err;
    }
  }

  /**
   * GET `/api/v2/clientes/{id}/servicos/{servicosId}` — detalhes do serviço.
   */
  async detalharServico(
    clientesId: string,
    servicosId: string,
    tipoServico = 'INTERNET',
  ): Promise<JsonRecord | null> {
    const token = await this.getAccessToken();
    try {
      const { data } = await firstValueFrom(
        this.http.get<JsonRecord>(
          `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}`,
          {
            headers: this.authHeaders(token),
            params: { tipoServico },
          },
        ),
      );
      this.throwIfIspboxError(data, 'Erro ao obter detalhes do serviço');
      return this.unwrapDataRecord(data);
    } catch (err) {
      if (err instanceof AxiosError && err.response?.status === 404) {
        return null;
      }
      throw err;
    }
  }

  /**
   * GET `.../servicos/{servicosId}/internet/status`.
   */
  async obterStatusInternet(
    clientesId: string,
    servicosId: string,
  ): Promise<JsonRecord | null> {
    const token = await this.getAccessToken();
    try {
      const { data } = await firstValueFrom(
        this.http.get<JsonRecord>(
          `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}/internet/status`,
          { headers: this.authHeaders(token) },
        ),
      );
      this.throwIfIspboxError(data, 'Erro ao obter status da internet');
      return this.unwrapDataRecord(data);
    } catch (err) {
      if (err instanceof AxiosError && err.response?.status === 404) {
        return null;
      }
      throw err;
    }
  }

  /**
   * GET `.../cobrancas/pagamento/formas`.
   */
  async listarFormasPagamento(
    clientesId: string,
    servicosId: string,
  ): Promise<JsonRecord[]> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}/cobrancas/pagamento/formas`;
    const paramAttempts: (Record<string, string> | undefined)[] = [
      { tipoServico: 'INTERNET' },
      { tipoServico: ISPBOX_TIPO_SERVICO_MOVEL },
      undefined,
    ];
    let lastErr: unknown;
    for (const params of paramAttempts) {
      try {
        const { data } = await firstValueFrom(
          this.http.get<JsonRecord>(url, {
            headers: this.authHeaders(token),
            params,
          }),
        );
        this.throwIfIspboxError(data, 'Erro ao listar formas de pagamento');
        return this.extractArray(data);
      } catch (err) {
        lastErr = err;
        if (
          err instanceof AxiosError &&
          this.ispboxParamRetryable(err.response?.status)
        ) {
          continue;
        }
        throw err;
      }
    }
    throw lastErr instanceof Error
      ? lastErr
      : new Error('Erro ao listar formas de pagamento');
  }

  /**
   * POST `.../cobrancas/{cobrancasId}/pagamento/qrcode/gerar` — gera QRCode PIX (payload/emv etc).
   * Collection oficial: apenas query `tipo=PIX|PICPAY|PIX_COBRANCA_HIBRIDA` (sem `tipoServico` nesta rota).
   */
  async gerarQrcodePagamento(
    clientesId: string,
    servicosId: string,
    cobrancasId: string,
    tipo: 'PIX' | 'PICPAY' | 'PIX_COBRANCA_HIBRIDA' = 'PIX',
  ): Promise<JsonRecord | null> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}/cobrancas/${encodeURIComponent(cobrancasId)}/pagamento/qrcode/gerar`;
    const params = { tipo };
    try {
      const { data } = await firstValueFrom(
        this.http.post<JsonRecord>(url, null, {
          headers: this.authHeaders(token),
          params,
        }),
      );
      this.throwIfIspboxError(data, 'Erro ao gerar QR Code');
      return this.unwrapDataRecord(data);
    } catch (err) {
      if (err instanceof AxiosError && err.response?.status === 400) {
        const body = err.response?.data as JsonRecord | undefined;
        throw new Error(this.formatIspboxPix400Message(body));
      }
      throw err;
    }
  }

  /**
   * GET `.../cobrancas/{cobrancasId}/pagamento/pdf` — boleto em PDF.
   * Query: `formato=binary|string|base64` (usamos base64).
   */
  async obterPdfBoleto(
    clientesId: string,
    servicosId: string,
    cobrancasId: string,
    formato: 'binary' | 'string' | 'base64' = 'base64',
  ): Promise<unknown> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}/cobrancas/${encodeURIComponent(cobrancasId)}/pagamento/pdf`;
    const { data } = await firstValueFrom(
      this.http.get<unknown>(url, {
        headers: this.authHeaders(token),
        params: { formato },
      }),
    );
    return this.unwrapRelatorioOuLista(data, 'Erro ao obter PDF do boleto');
  }

  /**
   * GET `.../relatorios/{segmento}` — resposta bruta da ISPBOX (array ou objeto em `data`).
   */
  async getRelatorio(
    clientesId: string,
    servicosId: string,
    segment:
      | 'acessos'
      | 'franquia-dados'
      | 'grafico-banda',
  ): Promise<unknown> {
    const token = await this.getAccessToken();
    const path = `/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}/relatorios/${segment}`;
    const url = `${this.baseUrl()}${path}`;
    const paramAttempts: (Record<string, string> | undefined)[] = [
      { tipoServico: 'INTERNET' },
      { tipoServico: ISPBOX_TIPO_SERVICO_MOVEL },
      undefined,
    ];
    let lastErr: unknown;
    for (const params of paramAttempts) {
      try {
        const { data } = await firstValueFrom(
          this.http.get<unknown>(url, {
            headers: this.authHeaders(token),
            params,
          }),
        );
        return this.unwrapRelatorioOuLista(data, 'Erro ao obter relatório');
      } catch (err) {
        lastErr = err;
        if (
          err instanceof AxiosError &&
          this.ispboxParamRetryable(err.response?.status)
        ) {
          continue;
        }
        throw err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Erro ao obter relatório');
  }

  /**
   * GET `.../servicos/{servicosId}/movel/consumo` — consumo móvel (lista / dados em `data`).
   */
  async listarConsumoMovel(
    clientesId: string,
    servicosId: string,
  ): Promise<unknown> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl()}/api/v2/clientes/${encodeURIComponent(clientesId)}/servicos/${encodeURIComponent(servicosId)}/movel/consumo`;
    const paramAttempts: (Record<string, string> | undefined)[] = [
      { tipoServico: 'INTERNET' },
      { tipoServico: ISPBOX_TIPO_SERVICO_MOVEL },
      undefined,
    ];
    let lastErr: unknown;
    for (const params of paramAttempts) {
      try {
        const { data } = await firstValueFrom(
          this.http.get<unknown>(url, {
            headers: this.authHeaders(token),
            params,
          }),
        );
        return this.unwrapRelatorioOuLista(data, 'Erro ao listar consumo móvel');
      } catch (err) {
        lastErr = err;
        if (
          err instanceof AxiosError &&
          this.ispboxParamRetryable(err.response?.status)
        ) {
          continue;
        }
        throw err;
      }
    }
    throw lastErr instanceof Error
      ? lastErr
      : new Error('Erro ao listar consumo móvel');
  }
}
