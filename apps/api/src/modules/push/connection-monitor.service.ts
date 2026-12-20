import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ConnectionMonitorStatus,
  NotificationKind,
  ScheduledPushStatus,
  type Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { interpretarEstadoInternet } from '../cliente/cliente.service';
import { IspboxService } from '../ispbox/ispbox.service';
import { transitionConnectionState } from './connection-monitor.transitions';

const CUSTOMER_CONCURRENCY = 4;
const RECOVERY_HISTORY_HOURS = 24;

type JsonRecord = Record<string, unknown>;

function customerName(record: JsonRecord | null): string | null {
  if (!record) return null;
  for (const key of ['nome', 'nomeCliente', 'razaoSocial', 'fantasia']) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function serviceId(record: JsonRecord): string | null {
  const value = record.id ?? record.servicosId ?? record.servicoId;
  return value == null || String(value).trim() === '' ? null : String(value);
}

@Injectable()
export class ConnectionMonitorService {
  private readonly logger = new Logger(ConnectionMonitorService.name);
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ispbox: IspboxService,
  ) {}

  async verificarConexoes(): Promise<{ checked: number; recovered: number }> {
    if (!this.prisma.isReady || this.processing) {
      return { checked: 0, recovered: 0 };
    }

    this.processing = true;
    let checked = 0;
    let recovered = 0;
    try {
      const clients = await this.prisma.pushDevice.groupBy({
        by: ['clienteIspboxId'],
      });
      let nextIndex = 0;
      const workers = Array.from(
        { length: Math.min(CUSTOMER_CONCURRENCY, clients.length) },
        async () => {
          while (nextIndex < clients.length) {
            const client = clients[nextIndex++];
            try {
              const result = await this.verificarCliente(
                client.clienteIspboxId,
              );
              if (result.checked) checked++;
              if (result.recovered) recovered++;
            } catch (error) {
              const message =
                error instanceof Error ? error.message : String(error);
              this.logger.warn(
                `Falha ao verificar conexão do cliente ${client.clienteIspboxId}: ${message}`,
              );
            }
          }
        },
      );
      await Promise.all(workers);
    } finally {
      this.processing = false;
    }

    if (checked > 0) {
      this.logger.log(
        `Monitor de conexão: ${checked} clientes verificados, ${recovered} recuperados.`,
      );
    }
    return { checked, recovered };
  }

  async listarResumo(): Promise<{
    checkedAt: string;
    outageConfirmationMinutes: number;
    recoveryConfirmationMinutes: number;
    offline: { clienteIspboxId: string; nome: string; desde: string | null }[];
    recovered: { clienteIspboxId: string; nome: string; em: string }[];
  }> {
    if (!this.prisma.isReady) {
      throw new ServiceUnavailableException('Banco de dados indisponível.');
    }
    const now = new Date();
    const recoveredSince = new Date(
      now.getTime() - RECOVERY_HISTORY_HOURS * 60 * 60 * 1000,
    );
    const [offline, recovered] = await Promise.all([
      this.prisma.connectionMonitorState.findMany({
        where: { status: ConnectionMonitorStatus.OFFLINE },
        orderBy: { offlineConfirmedAt: 'asc' },
        select: {
          clienteIspboxId: true,
          clienteNome: true,
          offlineSince: true,
        },
      }),
      this.prisma.connectionMonitorState.findMany({
        where: {
          recoveredAt: { gte: recoveredSince },
          status: {
            in: [
              ConnectionMonitorStatus.ONLINE,
              ConnectionMonitorStatus.SUSPECTED_ONLINE,
            ],
          },
        },
        orderBy: { recoveredAt: 'desc' },
        select: {
          clienteIspboxId: true,
          clienteNome: true,
          recoveredAt: true,
        },
      }),
    ]);

    return {
      checkedAt: now.toISOString(),
      outageConfirmationMinutes: 10,
      recoveryConfirmationMinutes: 5,
      offline: offline.map((item) => ({
        clienteIspboxId: item.clienteIspboxId,
        nome: item.clienteNome,
        desde: item.offlineSince?.toISOString() ?? null,
      })),
      recovered: recovered.flatMap((item) =>
        item.recoveredAt
          ? [
              {
                clienteIspboxId: item.clienteIspboxId,
                nome: item.clienteNome,
                em: item.recoveredAt.toISOString(),
              },
            ]
          : [],
      ),
    };
  }

  private async verificarCliente(
    clienteIspboxId: string,
  ): Promise<{ checked: boolean; recovered: boolean }> {
    const [current, services] = await Promise.all([
      this.prisma.connectionMonitorState.findUnique({
        where: { clienteIspboxId },
      }),
      this.ispbox.listarServicos(clienteIspboxId),
    ]);
    const service =
      services.find((item) =>
        String(item.tipoServico ?? item.tipo ?? '')
          .toUpperCase()
          .includes('INTERNET'),
      ) ?? services[0];
    const servicoId = service ? serviceId(service) : null;
    if (!servicoId) return { checked: false, recovered: false };

    const rawStatus = await this.ispbox.obterStatusInternet(
      clienteIspboxId,
      servicoId,
    );
    const isOnline = interpretarEstadoInternet(rawStatus);
    if (isOnline === null) return { checked: false, recovered: false };

    let name = current?.clienteNome;
    if (!name || name === clienteIspboxId) {
      try {
        name =
          customerName(await this.ispbox.detalharCliente(clienteIspboxId)) ??
          clienteIspboxId;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Falha ao carregar o nome do cliente ${clienteIspboxId}: ${message}`,
        );
        name = clienteIspboxId;
      }
    }

    const now = new Date();
    const transition = transitionConnectionState(
      current
        ? {
            status: current.status,
            offlineSamples: current.offlineSamples,
            onlineSamples: current.onlineSamples,
            offlineSince: current.offlineSince,
            onlineSince: current.onlineSince,
            offlineConfirmedAt: current.offlineConfirmedAt,
            recoveredAt: current.recoveredAt,
          }
        : null,
      isOnline,
      now,
    );

    await this.prisma.$transaction(
      async (transaction: Prisma.TransactionClient) => {
        await transaction.connectionMonitorState.upsert({
          where: { clienteIspboxId },
          create: {
            clienteIspboxId,
            clienteNome: name,
            status: transition.status,
            offlineSamples: transition.offlineSamples,
            onlineSamples: transition.onlineSamples,
            offlineSince: transition.offlineSince,
            onlineSince: transition.onlineSince,
            offlineConfirmedAt: transition.offlineConfirmedAt,
            recoveredAt: transition.recoveredAt,
            lastCheckedAt: now,
          },
          update: {
            clienteNome: name,
            status: transition.status,
            offlineSamples: transition.offlineSamples,
            onlineSamples: transition.onlineSamples,
            offlineSince: transition.offlineSince,
            onlineSince: transition.onlineSince,
            offlineConfirmedAt: transition.offlineConfirmedAt,
            recoveredAt: transition.recoveredAt,
            lastCheckedAt: now,
          },
        });

        if (transition.recovered) {
          const notification = await transaction.notification.create({
            data: {
              kind: NotificationKind.GENERAL,
              title: 'Sua conexão voltou',
              body: 'Identificamos que sua conexão voltou e está funcionando normalmente.',
              forEveryone: false,
              publishedAt: now,
              targets: { create: { clienteIspboxId } },
            },
          });
          await transaction.scheduledPush.create({
            data: {
              clienteIspboxId,
              kind: 'notification_push',
              payload: {
                notificationId: notification.id,
                source: 'connection_recovery',
              },
              runAt: now,
              status: ScheduledPushStatus.PENDING,
            },
          });
        }
      },
    );

    return { checked: true, recovered: transition.recovered };
  }
}
