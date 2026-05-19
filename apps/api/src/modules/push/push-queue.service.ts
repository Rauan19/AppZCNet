import { Injectable, Logger } from '@nestjs/common';
import { ScheduledPushStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PushService } from './push.service';

/** Cliente fictício na fila para pushes broadcast (todos os aparelhos). */
export const BROADCAST_CLIENTE_ID = '__broadcast__';

export type EnqueueNotificationPushParams = {
  notificationId: string;
  /** Preencher quando o aviso é só para um cliente (ex.: lembrete de fatura). */
  clienteIspboxId?: string;
  kind?: string;
  runAt?: Date;
  extraPayload?: Prisma.InputJsonValue;
};

@Injectable()
export class PushQueueService {
  private readonly logger = new Logger(PushQueueService.name);
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  /**
   * Enfileira envio de push usando título/corpo da notificação já gravada no banco.
   * Evita bloquear a requisição HTTP do painel em campanhas gerais.
   */
  async enqueueForNotification(
    params: EnqueueNotificationPushParams,
  ): Promise<{ queued: true; jobId: string }> {
    const kind = params.kind ?? 'notification_push';
    const row = await this.prisma.scheduledPush.create({
      data: {
        clienteIspboxId: params.clienteIspboxId ?? BROADCAST_CLIENTE_ID,
        kind,
        payload: {
          notificationId: params.notificationId,
          ...(params.extraPayload &&
          typeof params.extraPayload === 'object' &&
          !Array.isArray(params.extraPayload)
            ? params.extraPayload
            : {}),
        },
        runAt: params.runAt ?? new Date(),
        status: ScheduledPushStatus.PENDING,
      },
    });
    return { queued: true, jobId: row.id };
  }

  /** Processa itens PENDING da fila (push de avisos admin e lembretes de fatura). */
  async processPending(limit = 15): Promise<{
    processed: number;
    sent: number;
    failed: number;
  }> {
    if (!this.push.isEnabled() || this.processing) {
      return { processed: 0, sent: 0, failed: 0 };
    }

    this.processing = true;
    let processed = 0;
    let sent = 0;
    let failed = 0;

    try {
      const jobs = await this.prisma.scheduledPush.findMany({
        where: {
          status: ScheduledPushStatus.PENDING,
          runAt: { lte: new Date() },
          kind: {
            in: ['notification_push', ...this.invoiceReminderKinds()],
          },
        },
        orderBy: { runAt: 'asc' },
        take: limit,
      });

      for (const job of jobs) {
        processed++;
        const ok = await this.processJob(job.id);
        if (ok) sent++;
        else failed++;
      }
    } finally {
      this.processing = false;
    }

    if (processed > 0) {
      this.logger.log(
        `Fila push: ${processed} processados (${sent} ok, ${failed} falha).`,
      );
    }

    return { processed, sent, failed };
  }

  private invoiceReminderKinds(): string[] {
    return [
      'invoice_reminder_2d_before',
      'invoice_reminder_1d_before',
      'invoice_reminder_due_today',
      'invoice_reminder_1d_overdue',
    ];
  }

  private async processJob(jobId: string): Promise<boolean> {
    const job = await this.prisma.scheduledPush.findUnique({
      where: { id: jobId },
    });
    if (!job || job.status !== ScheduledPushStatus.PENDING) {
      return false;
    }

    const payload = job.payload as Prisma.JsonObject | null;
    const notificationId =
      payload && typeof payload.notificationId === 'string'
        ? payload.notificationId
        : null;

    if (!notificationId) {
      await this.markJob(jobId, ScheduledPushStatus.FAILED, 'notificationId ausente');
      return false;
    }

    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification?.publishedAt) {
      await this.markJob(
        jobId,
        ScheduledPushStatus.FAILED,
        'Notificação não encontrada ou não publicada',
      );
      return false;
    }

    try {
      const result = await this.push.sendForNotification(notification);
      const ok = result.sent > 0 || result.failed === 0;
      await this.markJob(
        jobId,
        ok ? ScheduledPushStatus.SENT : ScheduledPushStatus.FAILED,
        ok
          ? null
          : `sent=${result.sent} failed=${result.failed} skipped=${result.skipped}`,
      );
      return ok;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.markJob(jobId, ScheduledPushStatus.FAILED, msg);
      this.logger.warn(`Job push ${jobId} falhou: ${msg}`);
      return false;
    }
  }

  private async markJob(
    jobId: string,
    status: ScheduledPushStatus,
    lastError: string | null,
  ): Promise<void> {
    await this.prisma.scheduledPush.update({
      where: { id: jobId },
      data: {
        status,
        sentAt: status === ScheduledPushStatus.SENT ? new Date() : null,
        lastError: lastError?.slice(0, 2000) ?? null,
      },
    });
  }
}
