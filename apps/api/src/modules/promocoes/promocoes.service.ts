import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type PromocaoClienteDto = {
  id: string;
  titulo: string;
  subtitulo: string | null;
  imageUrl: string;
  linkUrl: string | null;
};

@Injectable()
export class PromocoesService {
  constructor(private readonly prisma: PrismaService) {}

  private assertDb(): void {
    if (!this.prisma.isReady) {
      throw new ServiceUnavailableException(
        'Banco de dados indisponível. Suba o Postgres (npm run docker:up em apps/api) e rode prisma:migrate.',
      );
    }
  }

  private activeWhere(): Prisma.PromotionWhereInput {
    const now = new Date();
    return {
      active: true,
      publishedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    };
  }

  private toClienteDto(p: {
    id: string;
    title: string;
    subtitle: string | null;
    imagePath: string;
    linkUrl: string | null;
  }): PromocaoClienteDto {
    const rel = p.imagePath.replace(/^\/+/, '').replace(/^uploads\//, '');
    return {
      id: p.id,
      titulo: p.title,
      subtitulo: p.subtitle,
      // Path relativo — o app monta a URL com EXPO_PUBLIC_API_URL (ngrok / IP local)
      imageUrl: `/uploads/${rel}`,
      linkUrl: p.linkUrl,
    };
  }

  async listarParaCliente(): Promise<PromocaoClienteDto[]> {
    if (!this.prisma.isReady) return [];
    const rows = await this.prisma.promotion.findMany({
      where: this.activeWhere(),
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    return rows.map((p) => this.toClienteDto(p));
  }

  async listarAdmin() {
    this.assertDb();
    return this.prisma.promotion.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async criarAdmin(dto: {
    title: string;
    subtitle?: string | null;
    imagePath: string;
    linkUrl?: string | null;
    sortOrder?: number;
    active?: boolean;
    publishNow?: boolean;
    expiresAt?: string | null;
  }) {
    this.assertDb();
    return this.prisma.promotion.create({
      data: {
        title: dto.title.trim(),
        subtitle: dto.subtitle?.trim() || null,
        imagePath: dto.imagePath,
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
      subtitle: string | null;
      imagePath: string;
      linkUrl: string | null;
      sortOrder: number;
      active: boolean;
      publishNow: boolean;
      expiresAt: string | null;
    }>,
  ) {
    this.assertDb();
    await this.assertExists(id);
    const data: Prisma.PromotionUpdateInput = {};
    if (dto.title != null) data.title = dto.title.trim();
    if (dto.subtitle !== undefined) data.subtitle = dto.subtitle?.trim() || null;
    if (dto.imagePath != null) data.imagePath = dto.imagePath;
    if (dto.linkUrl !== undefined) data.linkUrl = dto.linkUrl?.trim() || null;
    if (dto.sortOrder != null) data.sortOrder = dto.sortOrder;
    if (dto.active != null) data.active = dto.active;
    if (dto.publishNow === true) data.publishedAt = new Date();
    if (dto.expiresAt !== undefined) {
      data.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    }
    return this.prisma.promotion.update({ where: { id }, data });
  }

  async removerAdmin(id: string) {
    this.assertDb();
    await this.assertExists(id);
    await this.prisma.promotion.delete({ where: { id } });
    return { ok: true };
  }

  async obterAdmin(id: string) {
    this.assertDb();
    const p = await this.prisma.promotion.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Promoção não encontrada.');
    return p;
  }

  private async assertExists(id: string) {
    const p = await this.prisma.promotion.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Promoção não encontrada.');
  }
}
