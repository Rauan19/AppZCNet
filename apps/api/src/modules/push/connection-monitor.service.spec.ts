import {
  ConnectionMonitorStatus,
  NotificationKind,
  ScheduledPushStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { IspboxService } from '../ispbox/ispbox.service';
import { ConnectionMonitorService } from './connection-monitor.service';

describe('ConnectionMonitorService', () => {
  it('creates a recovery notice targeted only to the recovered customer', async () => {
    const clienteIspboxId = 'customer-1';
    const onlineSince = new Date(Date.now() - 6 * 60_000);
    const currentState = {
      clienteIspboxId,
      clienteNome: 'Maria Silva',
      status: ConnectionMonitorStatus.SUSPECTED_ONLINE,
      offlineSamples: 0,
      onlineSamples: 1,
      offlineSince: new Date(Date.now() - 16 * 60_000),
      onlineSince,
      offlineConfirmedAt: new Date(Date.now() - 8 * 60_000),
      recoveredAt: null,
    };
    const notificationCreate = jest.fn().mockResolvedValue({ id: 'notice-1' });
    const transaction = {
      connectionMonitorState: { upsert: jest.fn() },
      notification: { create: notificationCreate },
      scheduledPush: { create: jest.fn() },
    };
    const prisma = {
      isReady: true,
      pushDevice: {
        groupBy: jest.fn().mockResolvedValue([{ clienteIspboxId }]),
      },
      connectionMonitorState: {
        findUnique: jest.fn().mockResolvedValue(currentState),
      },
      $transaction: jest.fn((callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
      ),
    } as unknown as PrismaService;
    const ispbox = {
      listarServicos: jest
        .fn()
        .mockResolvedValue([{ id: 'service-1', tipoServico: 'INTERNET' }]),
      obterStatusInternet: jest.fn().mockResolvedValue({ status: 'online' }),
    } as unknown as IspboxService;
    const monitor = new ConnectionMonitorService(prisma, ispbox);

    await expect(monitor.verificarConexoes()).resolves.toEqual({
      checked: 1,
      recovered: 1,
    });

    expect(notificationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        kind: NotificationKind.GENERAL,
        title: 'Sua conexão voltou',
        forEveryone: false,
        targets: { create: { clienteIspboxId } },
      }),
    });
    expect(transaction.scheduledPush.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        clienteIspboxId,
        kind: 'notification_push',
        status: ScheduledPushStatus.PENDING,
        payload: { notificationId: 'notice-1', source: 'connection_recovery' },
      }),
    });
  });
});
