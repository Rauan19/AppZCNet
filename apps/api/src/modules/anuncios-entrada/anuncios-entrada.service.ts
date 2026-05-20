import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type AnuncioEntradaClienteDto = {
  id: string;
  titulo: string;
  mensagem: string;
  imageUrl: string | null;
  linkUrl: string | null;
};

@Injectable()
export class AnunciosEntradaService {
  constructor(private readonly prisma: PrismaService) {}

  private assertDb(): void {
    if (!this.prisma.isReady) {
      throw new ServiceUnavailableException(
        'Banco de dados indisponível. Suba o Postgres e rode prisma:migrate.',
      );
    }
  }

  private activeWhere(): Prisma.PopupAdWhereInput {
    const now = new Date();
    return {
      active: true,
      OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
    };
  }

  private toClienteDto(p: {
    id: string;
    title: string;
    message: string;
    imagePath: string | null;
    linkUrl: string | null;
  }): AnuncioEntradaClienteDto {
    const imageUrl = p.imagePath
      ? `/uploads/${p.imagePath.replace(/^\/+/, '').replace(/^uploads\//, '')}`
      : null;
    return {
      id: p.id,
      titulo: p.title,
      mensagem: p.message,
      imageUrl,
      linkUrl: p.linkUrl,
    };
  }

  /** Todos os anúncios ativos, em ordem (menor sortOrder primeiro). */
  async listarParaCliente(): Promise<AnuncioEntradaClienteDto[]> {
    if (!this.prisma.isReady) return [];
    const rows = await this.prisma.popupAd.findMany({
      where: this.activeWhere(),
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    return rows.map((r) => this.toClienteDto(r));
  }

  async listarAdmin() {
    this.assertDb();
    return this.prisma.popupAd.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async criarAdmin(dto: {
    title: string;
    message: string;
    imagePath?: string | null;
    linkUrl?: string | null;
    sortOrder?: number;
    active?: boolean;
    publishNow?: boolean;
    expiresAt?: string | null;
  }) {
    this.assertDb();
    const msg = dto.message?.trim();
    if (!msg) {
      throw new BadRequestException('Informe a mensagem do anúncio.');
    }
    return this.prisma.popupAd.create({
      data: {
        title: dto.title.trim(),
        message: msg,
        imagePath: dto.imagePath?.trim() || null,
        linkUrl: dto.linkUrl?.trim() || null,
        sortOrder: dto.sortOrder ?? 0,
        active: dto.active !== false,
        publishedAt: dto.publishNow !== false ? new Date() : null,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });
  }

  async atualizarAdmin(
    id: string,
    dto: Partial<{
      title: string;
      message: string;
      imagePath: string | null;
      linkUrl: string | null;
      sortOrder: number;
      active: boolean;
      publishNow: boolean;
      expiresAt: string | null;
    }>,
  ) {
    this.assertDb();
    await this.assertExists(id);
    const data: Prisma.PopupAdUpdateInput = {};
    if (dto.title != null) data.title = dto.title.trim();
    if (dto.message != null) data.message = dto.message.trim();
    if (dto.imagePath !== undefined) data.imagePath = dto.imagePath?.trim() || null;
    if (dto.linkUrl !== undefined) data.linkUrl = dto.linkUrl?.trim() || null;
    if (dto.sortOrder != null) data.sortOrder = dto.sortOrder;
    if (dto.active != null) data.active = dto.active;
    if (dto.publishNow === true) data.publishedAt = new Date();
    if (dto.expiresAt !== undefined) {
      data.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    }
    return this.prisma.popupAd.update({ where: { id }, data });
  }

  async removerAdmin(id: string) {
    this.assertDb();
    await this.assertExists(id);
    await this.prisma.popupAd.delete({ where: { id } });
    return { ok: true };
  }

  private async assertExists(id: string) {
    const p = await this.prisma.popupAd.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Anúncio não encontrado.');
  }
}
