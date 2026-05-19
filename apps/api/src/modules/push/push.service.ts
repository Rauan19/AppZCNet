import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Notification } from '@prisma/client';
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';
import { PrismaService } from '../../prisma/prisma.service';

export type PushSendResult = {
  sent: number;
  failed: number;
  skipped: number;
};

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly expo = new Expo();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  isEnabled(): boolean {
    if (this.config.get<string>('PUSH_ENABLED') === 'false') return false;
    return this.prisma.isReady;
  }

  async getStats(): Promise<{
    totalDevices: number;
    totalClientes: number;
    recent: { clienteIspboxId: string; platform: string; lastSeenAt: string | null }[];
  }> {
    if (!this.prisma.isReady) {
      return { totalDevices: 0, totalClientes: 0, recent: [] };
    }
    const [totalDevices, grouped, recent] = await Promise.all([
      this.prisma.pushDevice.count(),
      this.prisma.pushDevice.groupBy({
        by: ['clienteIspboxId'],
        _count: { clienteIspboxId: true },
      }),
      this.prisma.pushDevice.findMany({
        orderBy: { lastSeenAt: 'desc' },
        take: 8,
        select: {
          clienteIspboxId: true,
          platform: true,
          lastSeenAt: true,
        },
      }),
    ]);
    return {
      totalDevices,
      totalClientes: grouped.length,
      recent: recent.map((r) => ({
        clienteIspboxId: r.clienteIspboxId,
        platform: r.platform,
        lastSeenAt: r.lastSeenAt?.toISOString() ?? null,
      })),
    };
  }

  async registerDevice(
    clienteIspboxId: string,
    expoPushToken: string,
    platform: string,
  ): Promise<{ ok: true }> {
    if (!this.prisma.isReady) {
      throw new BadRequestException('Banco indisponível.');
    }
    const token = expoPushToken.trim();
    if (!Expo.isExpoPushToken(token)) {
      throw new BadRequestException('Token Expo Push inválido.');
    }
    const plat = platform.trim().toLowerCase().slice(0, 16) || 'unknown';
    await this.prisma.pushDevice.upsert({
      where: {
        clienteIspboxId_expoPushToken: {
          clienteIspboxId,
          expoPushToken: token,
        },
      },
      create: {
        clienteIspboxId,
        expoPushToken: token,
        platform: plat,
        lastSeenAt: new Date(),
      },
      update: {
        platform: plat,
        lastSeenAt: new Date(),
      },
    });
    return { ok: true };
  }

  async sendTest(params: {
    title: string;
    body: string;
    clienteIspboxId?: string;
  }): Promise<PushSendResult> {
    if (!this.isEnabled()) {
      return { sent: 0, failed: 0, skipped: 0 };
    }
    if (params.clienteIspboxId) {
      return this.sendToCliente(params.clienteIspboxId, {
        title: params.title,
        body: params.body,
        data: { screen: 'Avisos' },
      });
    }
    const devices = await this.prisma.pushDevice.findMany();
    const tokens = devices.map((d) => d.expoPushToken);
    return this.sendToTokens(tokens, {
      title: params.title,
      body: params.body,
      data: { screen: 'Avisos' },
    });
  }

  /** Push direto para todos os aparelhos de um cliente ISPBOX. */
  async sendToCliente(
    clienteIspboxId: string,
    payload: {
      title: string;
      body: string;
      data?: Record<string, string>;
    },
  ): Promise<PushSendResult> {
    if (!this.isEnabled()) {
      return { sent: 0, failed: 0, skipped: 0 };
    }
    const devices = await this.prisma.pushDevice.findMany({
      where: { clienteIspboxId },
      select: { expoPushToken: true },
    });
    return this.sendToTokens(
      devices.map((d) => d.expoPushToken),
      payload,
    );
  }

  /** Dispara push para aparelhos elegíveis quando o aviso está publicado. */
  async sendForNotification(notification: Notification): Promise<PushSendResult> {
    if (!this.isEnabled() || !notification.publishedAt) {
      return { sent: 0, failed: 0, skipped: 0 };
    }

    let clienteIds: string[] | undefined;
    if (!notification.forEveryone) {
      const targets = await this.prisma.notificationTarget.findMany({
        where: { notificationId: notification.id },
        select: { clienteIspboxId: true },
      });
      clienteIds = targets.map((t) => t.clienteIspboxId);
      if (clienteIds.length === 0) {
        return { sent: 0, failed: 0, skipped: 0 };
      }
    }

    const devices = await this.prisma.pushDevice.findMany({
      where: clienteIds ? { clienteIspboxId: { in: clienteIds } } : {},
      select: { expoPushToken: true },
    });

    const body =
      notification.body.length > 240
        ? `${notification.body.slice(0, 237)}…`
        : notification.body;

    const screen =
      notification.deepLink?.trim() === 'faturas'
        ? 'Faturas'
        : 'Avisos';

    return this.sendToTokens(
      devices.map((d) => d.expoPushToken),
      {
        title: notification.title,
        body,
        data: {
          screen,
          notificationId: notification.id,
        },
      },
    );
  }

  private async sendToTokens(
    tokens: string[],
    payload: { title: string; body: string; data?: Record<string, string> },
  ): Promise<PushSendResult> {
    const valid = tokens.filter((t) => Expo.isExpoPushToken(t));
    const skipped = tokens.length - valid.length;
    if (valid.length === 0) {
      return { sent: 0, failed: 0, skipped };
    }

    const messages: ExpoPushMessage[] = valid.map((to) => ({
      to,
      sound: 'default',
      title: payload.title,
      body: payload.body,
      data: payload.data,
      priority: 'high',
    }));

    let sent = 0;
    let failed = 0;
    const invalidTokens: string[] = [];

    const chunks = this.expo.chunkPushNotifications(messages);
    for (const chunk of chunks) {
      try {
        const tickets: ExpoPushTicket[] =
          await this.expo.sendPushNotificationsAsync(chunk);
        for (let i = 0; i < tickets.length; i++) {
          const ticket = tickets[i];
          const msg = chunk[i];
          const token =
            msg && typeof msg.to === 'string' ? msg.to : undefined;
          if (ticket.status === 'ok') {
            sent++;
          } else {
            failed++;
            if (
              token &&
              typeof token === 'string' &&
              ticket.details?.error === 'DeviceNotRegistered'
            ) {
              invalidTokens.push(token);
            }
            this.logger.warn(
              `Push falhou: ${ticket.message ?? ticket.details?.error}`,
            );
          }
        }
      } catch (err) {
        failed += chunk.length;
        this.logger.error('Erro ao enviar chunk push', err);
      }
    }

    if (invalidTokens.length > 0) {
      await this.prisma.pushDevice.deleteMany({
        where: { expoPushToken: { in: invalidTokens } },
      });
    }

    return { sent, failed, skipped };
  }
}
