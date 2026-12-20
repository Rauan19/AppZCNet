import { ConnectionMonitorStatus } from '@prisma/client';
import { transitionConnectionState } from './connection-monitor.transitions';

describe('connection monitor transitions', () => {
  const start = new Date('2026-12-20T12:00:00.000Z');

  it('does not confirm a short outage that recovers before the threshold', () => {
    const firstDown = transitionConnectionState(null, false, start);
    const secondDown = transitionConnectionState(
      firstDown,
      false,
      new Date(start.getTime() + 5 * 60_000),
    );
    const recovered = transitionConnectionState(
      secondDown,
      true,
      new Date(start.getTime() + 7 * 60_000),
    );

    expect(secondDown.status).toBe(ConnectionMonitorStatus.SUSPECTED_OFFLINE);
    expect(recovered.status).toBe(ConnectionMonitorStatus.ONLINE);
    expect(recovered.recovered).toBe(false);
  });

  it('requires ten minutes offline and five stable minutes online before recovery', () => {
    const firstDown = transitionConnectionState(null, false, start);
    const secondDown = transitionConnectionState(
      firstDown,
      false,
      new Date(start.getTime() + 5 * 60_000),
    );
    const confirmedDown = transitionConnectionState(
      secondDown,
      false,
      new Date(start.getTime() + 10 * 60_000),
    );

    expect(confirmedDown.status).toBe(ConnectionMonitorStatus.OFFLINE);

    const firstOnline = transitionConnectionState(
      confirmedDown,
      true,
      new Date(start.getTime() + 15 * 60_000),
    );
    expect(firstOnline.status).toBe(ConnectionMonitorStatus.SUSPECTED_ONLINE);
    expect(firstOnline.recovered).toBe(false);

    const confirmedRecovery = transitionConnectionState(
      firstOnline,
      true,
      new Date(start.getTime() + 20 * 60_000),
    );
    expect(confirmedRecovery.status).toBe(ConnectionMonitorStatus.ONLINE);
    expect(confirmedRecovery.recovered).toBe(true);
    expect(confirmedRecovery.recoveredAt).toEqual(
      new Date(start.getTime() + 20 * 60_000),
    );
  });

  it('cancels a suspected recovery if the connection drops again', () => {
    const firstDown = transitionConnectionState(null, false, start);
    const secondDown = transitionConnectionState(
      firstDown,
      false,
      new Date(start.getTime() + 5 * 60_000),
    );
    const confirmedDown = transitionConnectionState(
      secondDown,
      false,
      new Date(start.getTime() + 10 * 60_000),
    );
    const firstOnline = transitionConnectionState(
      confirmedDown,
      true,
      new Date(start.getTime() + 15 * 60_000),
    );
    const backOffline = transitionConnectionState(
      firstOnline,
      false,
      new Date(start.getTime() + 17 * 60_000),
    );

    expect(backOffline.status).toBe(ConnectionMonitorStatus.OFFLINE);
    expect(backOffline.onlineSamples).toBe(0);
    expect(backOffline.recovered).toBe(false);
  });
});
