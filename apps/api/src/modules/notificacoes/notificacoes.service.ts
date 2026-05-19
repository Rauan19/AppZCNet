import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { NotificationKind, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PushQueueService } from '../push/push-queue.service';

export type NotificacaoClienteDto = {
  id: string;
  titulo: string;
  corpo: string;
  criadoEm: string;
  lido: boolean;
  kind: 'promo' | 'manutencao' | 'pagamento' | 'geral';
  imageUrl?: string | null;
};

function kindToCliente(k: NotificationKind): NotificacaoClienteDto['kind'] {
  switch (k) {
    case NotificationKind.PROMOTION:
      return 'promo';
    case NotificationKind.MAINTENANCE:
      return 'manutencao';
    case NotificationKind.PAYMENT_REMINDER:
      return 'pagamento';
    default:
      return 'geral';
  }
}

function kindFromCliente(k: string): NotificationKind {
  switch (k) {
    case 'promo':
      return NotificationKind.PROMOTION;
    case 'manutencao':
      return NotificationKind.MAINTENANCE;
    case 'pagamento':
      return NotificationKind.PAYMENT_REMINDER;
    default:
      return NotificationKind.GENERAL;
  }
}

@Injectable()
export class NotificacoesService {
  private readonly logger = new Logger(NotificacoesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pushQueue: PushQueueService,
  ) {}

  private assertDb(): void {
    if (!this.prisma.isReady) {
      throw new ServiceUnavailableException(
        'Banco de dados indisponível. Suba o Postgres (npm run docker:up em apps/api) e rode prisma:migrate.',
      );
    }
  }

  private nowFilter(): Prisma.NotificationWhereInput {
    const now = new Date();
    return {
      publishedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    };
  }

  private visibilityForCliente(clienteId: string): Prisma.NotificationWhereInput {
    return {
      AND: [
        this.nowFilter(),
        {
          OR: [
            { forEveryone: true },
            { targets: { some: { clienteIspboxId: clienteId } } },
          ],
        },
      ],
    };
  }

  async listarParaCliente(clienteId: string): Promise<{
    itens: NotificacaoClienteDto[];
    naoLidas: number;
  }> {
    if (!this.prisma.isReady) {
      return { itens: [], naoLidas: 0 };
    }
    const rows = await this.prisma.notification.findMany({
      where: this.visibilityForCliente(clienteId),
      orderBy: { publishedAt: 'desc' },
      include: {
        reads: { where: { clienteIspboxId: clienteId }, take: 1 },
      },
    });

    const itens: NotificacaoClienteDto[] = rows.map((n) => {
      const read = n.reads[0];
      const lido = read?.readAt != null;
      let imageUrl = n.imageUrl;
      if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
        const rel = imageUrl.replace(/^\/+/, '').replace(/^uploads\//, '');
        imageUrl = `/uploads/${rel}`;
      }
      return {
        id: n.id,
        titulo: n.title,
        corpo: n.body,
        criadoEm: (n.publishedAt ?? n.createdAt).toISOString(),
        lido,
        kind: kindToCliente(n.kind),
        imageUrl,
      };
    });

    const naoLidas = itens.filter((i) => !i.lido).length;
    return { itens, naoLidas };
  }

  async marcarComoLida(clienteId: string, notificationId: string): Promise<void> {
    this.assertDb();
    const exists = await this.prisma.notification.findFirst({
      where: { id: notificationId, ...this.visibilityForCliente(clienteId) },
    });
    if (!exists) throw new NotFoundException('Aviso não encontrado.');

    await this.prisma.notificationRead.upsert({
      where: {
        notificationId_clienteIspboxId: {
          notificationId,
          clienteIspboxId: clienteId,
        },
      },
      create: {
        notificationId,
        clienteIspboxId: clienteId,
        readAt: new Date(),
      },
      update: { readAt: new Date() },
    });
  }

  async listarAdmin() {
    this.assertDb();
    return this.prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { targets: true, reads: true } } },
    });
  }

  async criarAdmin(dto: {
    kind: string;
    title: string;
    body: string;
    imageUrl?: string | null;
    deepLink?: string | null;
    forEveryone?: boolean;
    clienteIds?: string[];
    publishNow?: boolean;
    expiresAt?: string | null;
  }) {
    this.assertDb();
    const forEveryone = dto.forEveryone !== false;
    const publishedAt = dto.publishNow !== false ? new Date() : null;

    const created = await this.prisma.notification.create({
      data: {
        kind: kindFromCliente(dto.kind),
        title: dto.title.trim(),
        body: dto.body.trim(),
        imageUrl: dto.imageUrl?.trim() || null,
        deepLink: dto.deepLink?.trim() || null,
        forEveryone,
        publishedAt,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        targets: forEveryone
          ? undefined
          : {
              create: (dto.clienteIds ?? []).map((id) => ({
                clienteIspboxId: String(id),
              })),
            },
      },
    });

    if (created.publishedAt) {
      await this.dispararPushDaNotificacao(created.id, {
        forEveryone,
        clienteIds: dto.clienteIds,
        source: 'admin_create',
      });
    }

    return created;
  }

  async atualizarAdmin(
    id: string,
    dto: Partial<{
      kind: string;
      title: string;
      body: string;
      imageUrl: string | null;
      deepLink: string | null;
      forEveryone: boolean;
      publishNow: boolean;
      expiresAt: string | null;
    }>,
  ) {
    this.assertDb();
    await this.assertExists(id);
    const data: Prisma.NotificationUpdateInput = {};
    if (dto.kind != null) data.kind = kindFromCliente(dto.kind);
    if (dto.title != null) data.title = dto.title.trim();
    if (dto.body != null) data.body = dto.body.trim();
    if (dto.imageUrl !== undefined) data.imageUrl = dto.imageUrl?.trim() || null;
    if (dto.deepLink !== undefined) data.deepLink = dto.deepLink?.trim() || null;
    if (dto.forEveryone != null) data.forEveryone = dto.forEveryone;
    if (dto.publishNow === true) data.publishedAt = new Date();
    if (dto.expiresAt !== undefined) {
      data.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    }
    const updated = await this.prisma.notification.update({
      where: { id },
      data,
    });

    if (dto.publishNow === true && updated.publishedAt) {
      const targets = await this.prisma.notificationTarget.findMany({
        where: { notificationId: updated.id },
        select: { clienteIspboxId: true },
      });
      await this.dispararPushDaNotificacao(updated.id, {
        forEveryone: updated.forEveryone,
        clienteIds: targets.map((t) => t.clienteIspboxId),
        source: 'admin_publish',
      });
    }

    return updated;
  }

  /**
   * Enfileira e processa push com o mesmo título/corpo da notificação publicada.
   */
  async dispararPushDaNotificacao(
    notificationId: string,
    opts: {
      forEveryone: boolean;
      clienteIds?: string[];
      source: string;
    },
  ): Promise<{ queued: boolean; push?: { sent: number; failed: number } }> {
    const clienteId =
      !opts.forEveryone && (opts.clienteIds?.length ?? 0) === 1
        ? String(opts.clienteIds![0])
        : undefined;

    try {
      await this.pushQueue.enqueueForNotification({
        notificationId,
        clienteIspboxId: clienteId,
        extraPayload: { source: opts.source },
      });
      const result = await this.pushQueue.processPending();
      return {
        queued: true,
        push: { sent: result.sent, failed: result.failed },
      };
    } catch (err) {
      this.logger.warn('Falha ao disparar push do aviso', err);
      return { queued: false };
    }
  }

  async removerAdmin(id: string) {
    this.assertDb();
    await this.assertExists(id);
    await this.prisma.notification.delete({ where: { id } });
    return { ok: true };
  }

  private async assertExists(id: string) {
    const n = await this.prisma.notification.findUnique({ where: { id } });
    if (!n) throw new NotFoundException('Notificação não encontrada.');
  }
}
