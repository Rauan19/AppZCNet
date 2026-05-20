import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma, ReferralLeadStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type IndicacaoClienteDto = {
  id: string;
  indicatedName: string;
  indicatedCpfMasked: string;
  indicatedPhone: string | null;
  note: string | null;
  status: ReferralLeadStatus;
  statusLabel: string;
  createdAt: string;
};

export type IndicacaoAdminDto = {
  id: string;
  referrerClienteIspboxId: string;
  referrerNome: string;
  indicatedName: string;
  indicatedCpf: string;
  indicatedPhone: string | null;
  note: string | null;
  status: ReferralLeadStatus;
  statusLabel: string;
  adminNote: string | null;
  campaignTag: string | null;
  createdAt: string;
  updatedAt: string;
};

const STATUS_LABELS: Record<ReferralLeadStatus, string> = {
  PENDING: 'Aguardando contato',
  CONTACTED: 'Em contato',
  CONVERTED: 'Virou cliente',
  REJECTED: 'Não qualificou',
  REWARDED: 'Bonificado',
};

@Injectable()
export class IndicacoesService {
  constructor(private readonly prisma: PrismaService) {}

  private assertDb(): void {
    if (!this.prisma.isReady) {
      throw new ServiceUnavailableException(
        'Banco de dados indisponível. Suba o Postgres e rode prisma:migrate.',
      );
    }
  }

  private normalizeCpf(raw: string): string {
    const d = raw.replace(/\D/g, '');
    if (d.length !== 11) {
      throw new BadRequestException('Informe o CPF do indicado com 11 dígitos.');
    }
    if (/^(\d)\1{10}$/.test(d)) {
      throw new BadRequestException('CPF do indicado inválido.');
    }
    return d;
  }

  private maskCpf(cpf: string): string {
    return `***.***.${cpf.slice(6, 9)}-${cpf.slice(9)}`;
  }

  private toClienteDto(row: {
    id: string;
    indicatedName: string;
    indicatedCpf: string;
    indicatedPhone: string | null;
    note: string | null;
    status: ReferralLeadStatus;
    createdAt: Date;
  }): IndicacaoClienteDto {
    return {
      id: row.id,
      indicatedName: row.indicatedName,
      indicatedCpfMasked: this.maskCpf(row.indicatedCpf),
      indicatedPhone: row.indicatedPhone,
      note: row.note,
      status: row.status,
      statusLabel: STATUS_LABELS[row.status],
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toAdminDto(row: {
    id: string;
    referrerClienteIspboxId: string;
    referrerNome: string;
    indicatedName: string;
    indicatedCpf: string;
    indicatedPhone: string | null;
    note: string | null;
    status: ReferralLeadStatus;
    adminNote: string | null;
    campaignTag: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): IndicacaoAdminDto {
    return {
      id: row.id,
      referrerClienteIspboxId: row.referrerClienteIspboxId,
      referrerNome: row.referrerNome,
      indicatedName: row.indicatedName,
      indicatedCpf: row.indicatedCpf,
      indicatedPhone: row.indicatedPhone,
      note: row.note,
      status: row.status,
      statusLabel: STATUS_LABELS[row.status],
      adminNote: row.adminNote,
      campaignTag: row.campaignTag,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async criarParaCliente(
    referrerClienteIspboxId: string,
    referrerNome: string,
    dto: {
      indicatedName?: string;
      indicatedCpf?: string;
      indicatedPhone?: string | null;
      note?: string | null;
      campaignTag?: string | null;
    },
  ): Promise<IndicacaoClienteDto> {
    this.assertDb();
    const name = dto.indicatedName?.trim();
    if (!name || name.length < 3) {
      throw new BadRequestException('Informe o nome completo do indicado.');
    }
    const cpf = this.normalizeCpf(dto.indicatedCpf ?? '');
    const phone = dto.indicatedPhone?.replace(/\D/g, '').trim() || null;
    if (phone && (phone.length < 10 || phone.length > 11)) {
      throw new BadRequestException('Telefone do indicado inválido.');
    }

    try {
      const row = await this.prisma.referralLead.create({
        data: {
          referrerClienteIspboxId,
          referrerNome: referrerNome.trim() || 'Cliente',
          indicatedName: name,
          indicatedCpf: cpf,
          indicatedPhone: phone,
          note: dto.note?.trim() || null,
          campaignTag: dto.campaignTag?.trim() || null,
        },
      });
      return this.toClienteDto(row);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          'Você já indicou esta pessoa (mesmo CPF).',
        );
      }
      throw e;
    }
  }

  async listarMinhasParaCliente(
    referrerClienteIspboxId: string,
  ): Promise<IndicacaoClienteDto[]> {
    if (!this.prisma.isReady) return [];
    const rows = await this.prisma.referralLead.findMany({
      where: { referrerClienteIspboxId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => this.toClienteDto(r));
  }

  async listarAdmin(opts?: {
    status?: ReferralLeadStatus;
    q?: string;
  }): Promise<IndicacaoAdminDto[]> {
    this.assertDb();
    const where: Prisma.ReferralLeadWhereInput = {};
    if (opts?.status) where.status = opts.status;
    if (opts?.q?.trim()) {
      const q = opts.q.trim();
      where.OR = [
        { referrerNome: { contains: q, mode: 'insensitive' } },
        { referrerClienteIspboxId: { contains: q } },
        { indicatedName: { contains: q, mode: 'insensitive' } },
        { indicatedCpf: { contains: q.replace(/\D/g, '') } },
        { indicatedPhone: { contains: q.replace(/\D/g, '') } },
      ];
    }
    const rows = await this.prisma.referralLead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map((r) => this.toAdminDto(r));
  }

  async atualizarStatusAdmin(
    id: string,
    dto: { status?: ReferralLeadStatus; adminNote?: string | null },
  ): Promise<IndicacaoAdminDto> {
    this.assertDb();
    const existing = await this.prisma.referralLead.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Indicação não encontrada.');

    const data: Prisma.ReferralLeadUpdateInput = {};
    if (dto.status != null) data.status = dto.status;
    if (dto.adminNote !== undefined) data.adminNote = dto.adminNote?.trim() || null;

    const row = await this.prisma.referralLead.update({ where: { id }, data });
    return this.toAdminDto(row);
  }
}
