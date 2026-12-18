import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { IspboxService } from '../ispbox/ispbox.service';

type JsonRecord = Record<string, unknown>;

function stringValue(record: JsonRecord, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return null;
}

function scalarValue(
  record: JsonRecord,
  keys: string[],
): string | number | null {
  for (const key of keys) {
    const value = record[key];
    if (
      typeof value === 'string' ||
      (typeof value === 'number' && Number.isFinite(value))
    ) {
      return value;
    }
  }
  return null;
}

function idFrom(record: JsonRecord, keys: string[]): string | null {
  const value = scalarValue(record, keys);
  return value == null || String(value).trim() === '' ? null : String(value);
}

@Injectable()
export class BotPaymentsService {
  constructor(private readonly ispbox: IspboxService) {}

  async buscarClientePorCpf(cpf: unknown) {
    if (typeof cpf !== 'string') {
      throw new BadRequestException('Informe um CPF com 11 dígitos.');
    }

    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== 11) {
      throw new BadRequestException('Informe um CPF com 11 dígitos.');
    }

    const cliente = await this.ispbox.buscarClientePorCpf(digits);
    if (!cliente) return null;

    const id = idFrom(cliente, ['id', 'clienteId', 'clientesId']);
    if (!id) {
      throw new BadRequestException('Cadastro do cliente sem identificador.');
    }

    return {
      id,
      nome:
        stringValue(cliente, ['nome', 'razaoSocial', 'fantasia']) ?? 'Cliente',
    };
  }

  async listarServicos(clienteId: string) {
    this.validarId(clienteId, 'cliente');
    const servicos = await this.ispbox.listarServicos(clienteId);

    return servicos.flatMap((servico) => {
      const id = idFrom(servico, ['id', 'servicosId', 'servicoId']);
      if (!id) return [];
      return [
        {
          id,
          tipoServico:
            stringValue(servico, ['tipoServico', 'tipo', 'tipo_servico']) ??
            'INTERNET',
          descricao: stringValue(servico, ['descricao', 'nome', 'plano']),
        },
      ];
    });
  }

  async listarCobrancas(clienteId: string, servicoId: string) {
    await this.validarServico(clienteId, servicoId);
    const cobrancas = await this.ispbox.listarCobrancas(clienteId, servicoId);

    return cobrancas.flatMap((cobranca) => {
      const id = idFrom(cobranca, ['id', 'cobrancaId', 'cobrancasId']);
      if (!id) return [];

      return [
        {
          id,
          descricao: stringValue(cobranca, [
            'descricao',
            'descricaoServico',
            'titulo',
            'nome',
          ]),
          descricaoServico: stringValue(cobranca, ['descricaoServico']),
          valor: scalarValue(cobranca, [
            'valor',
            'valorTotal',
            'total',
            'valorTotalCobranca',
            'valorCobranca',
          ]),
          valorParaPagamento: scalarValue(cobranca, [
            'valorParaPagamento',
            'valor',
          ]),
          dataVencimento: stringValue(cobranca, [
            'dataVencimento',
            'data_vencimento',
            'vencimento',
            'dataVencimentoTitulo',
          ]),
          dataPagamento: stringValue(cobranca, [
            'dataPagamento',
            'data_pagamento',
            'dataPagamentoReal',
            'data_pagamento_real',
          ]),
          status: stringValue(cobranca, ['status', 'situacao', 'estado']),
          statusDescricao: stringValue(cobranca, [
            'statusDescricao',
            'status_descricao',
            'status',
            'situacao',
          ]),
        },
      ];
    });
  }

  async listarFormasPagamento(clienteId: string, servicoId: string) {
    await this.validarServico(clienteId, servicoId);
    return this.ispbox.listarFormasPagamento(clienteId, servicoId);
  }

  async gerarQrcodePix(
    clienteId: string,
    servicoId: string,
    cobrancaId: string,
  ) {
    await this.validarCobrancaPendente(clienteId, servicoId, cobrancaId);
    return this.ispbox.gerarQrcodePagamento(
      clienteId,
      servicoId,
      cobrancaId,
      'PIX',
    );
  }

  async gerarPdfBoleto(
    clienteId: string,
    servicoId: string,
    cobrancaId: string,
  ) {
    await this.validarCobrancaPendente(clienteId, servicoId, cobrancaId);
    return this.ispbox.obterPdfBoleto(
      clienteId,
      servicoId,
      cobrancaId,
      'base64',
    );
  }

  private async validarCobrancaPendente(
    clienteId: string,
    servicoId: string,
    cobrancaId: string,
  ): Promise<void> {
    this.validarId(cobrancaId, 'cobrança');
    await this.validarServico(clienteId, servicoId);

    const cobrancas = await this.ispbox.listarCobrancas(clienteId, servicoId);
    const cobranca = cobrancas.find(
      (item) =>
        idFrom(item, ['id', 'cobrancaId', 'cobrancasId']) === cobrancaId,
    );
    if (!cobranca) {
      throw new NotFoundException('Cobrança não encontrada para este cliente.');
    }

    const dataPagamento = stringValue(cobranca, [
      'dataPagamento',
      'data_pagamento',
      'dataPagamentoReal',
      'data_pagamento_real',
    ]);
    const status = (
      stringValue(cobranca, [
        'statusDescricao',
        'status_descricao',
        'status',
        'situacao',
      ]) ?? ''
    )
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const explicitamentePendente =
      /\b(?:nao\s+(?:(?:foi|esta)\s+)?(?:pag[oa]|quitad[oa]|liquidado)|em aberto|pendente|aguardando pagamento)\b/.test(
        status,
      );
    if (
      dataPagamento ||
      (!explicitamentePendente && /\b(?:pago|quitado|liquidado)\b/.test(status))
    ) {
      throw new BadRequestException('Esta cobrança já está paga.');
    }
  }

  private async validarServico(
    clienteId: string,
    servicoId: string,
  ): Promise<void> {
    this.validarId(clienteId, 'cliente');
    this.validarId(servicoId, 'serviço');

    const servicos = await this.ispbox.listarServicos(clienteId);
    const existe = servicos.some(
      (servico) =>
        idFrom(servico, ['id', 'servicosId', 'servicoId']) === servicoId,
    );
    if (!existe) {
      throw new NotFoundException('Serviço não encontrado para este cliente.');
    }
  }

  private validarId(value: string, label: string): void {
    if (!/^[A-Za-z0-9._-]+$/.test(value)) {
      throw new BadRequestException(`Identificador de ${label} inválido.`);
    }
  }
}
