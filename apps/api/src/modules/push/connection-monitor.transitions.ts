import { ConnectionMonitorStatus } from '@prisma/client';

export const OUTAGE_CONFIRMATION_MS = 10 * 60 * 1000;
export const RECOVERY_CONFIRMATION_MS = 5 * 60 * 1000;
export const REQUIRED_OFFLINE_SAMPLES = 3;
export const REQUIRED_ONLINE_SAMPLES = 2;

export type ConnectionMonitorSnapshot = {
  status: ConnectionMonitorStatus;
  offlineSamples: number;
  onlineSamples: number;
  offlineSince: Date | null;
  onlineSince: Date | null;
  offlineConfirmedAt: Date | null;
  recoveredAt: Date | null;
};

export type ConnectionMonitorTransition = ConnectionMonitorSnapshot & {
  recovered: boolean;
};

export function transitionConnectionState(
  current: ConnectionMonitorSnapshot | null,
  isOnline: boolean,
  now: Date,
): ConnectionMonitorTransition {
  if (!current) {
    return {
      status: isOnline
        ? ConnectionMonitorStatus.ONLINE
        : ConnectionMonitorStatus.SUSPECTED_OFFLINE,
      offlineSamples: isOnline ? 0 : 1,
      onlineSamples: 0,
      offlineSince: isOnline ? null : now,
      onlineSince: null,
      offlineConfirmedAt: null,
      recoveredAt: null,
      recovered: false,
    };
  }

  if (!isOnline) {
    if (current.status === ConnectionMonitorStatus.ONLINE) {
      return {
        ...current,
        status: ConnectionMonitorStatus.SUSPECTED_OFFLINE,
        offlineSamples: 1,
        onlineSamples: 0,
        offlineSince: now,
        onlineSince: null,
        offlineConfirmedAt: null,
        recovered: false,
      };
    }

    if (current.status === ConnectionMonitorStatus.SUSPECTED_OFFLINE) {
      const offlineSamples = current.offlineSamples + 1;
      const outageConfirmed =
        offlineSamples >= REQUIRED_OFFLINE_SAMPLES &&
        current.offlineSince != null &&
        now.getTime() - current.offlineSince.getTime() >=
          OUTAGE_CONFIRMATION_MS;
      return {
        ...current,
        status: outageConfirmed
          ? ConnectionMonitorStatus.OFFLINE
          : ConnectionMonitorStatus.SUSPECTED_OFFLINE,
        offlineSamples,
        onlineSamples: 0,
        onlineSince: null,
        offlineConfirmedAt: outageConfirmed ? now : current.offlineConfirmedAt,
        recovered: false,
      };
    }

    return {
      ...current,
      status: ConnectionMonitorStatus.OFFLINE,
      onlineSamples: 0,
      onlineSince: null,
      recovered: false,
    };
  }

  if (current.status === ConnectionMonitorStatus.SUSPECTED_OFFLINE) {
    return {
      ...current,
      status: ConnectionMonitorStatus.ONLINE,
      offlineSamples: 0,
      onlineSamples: 0,
      offlineSince: null,
      onlineSince: null,
      offlineConfirmedAt: null,
      recovered: false,
    };
  }

  if (current.status === ConnectionMonitorStatus.OFFLINE) {
    return {
      ...current,
      status: ConnectionMonitorStatus.SUSPECTED_ONLINE,
      onlineSamples: 1,
      onlineSince: now,
      recovered: false,
    };
  }

  if (current.status === ConnectionMonitorStatus.SUSPECTED_ONLINE) {
    const onlineSamples = current.onlineSamples + 1;
    const recoveryConfirmed =
      onlineSamples >= REQUIRED_ONLINE_SAMPLES &&
      current.onlineSince != null &&
      now.getTime() - current.onlineSince.getTime() >= RECOVERY_CONFIRMATION_MS;
    return {
      ...current,
      status: recoveryConfirmed
        ? ConnectionMonitorStatus.ONLINE
        : ConnectionMonitorStatus.SUSPECTED_ONLINE,
      offlineSamples: 0,
      onlineSamples: recoveryConfirmed ? 0 : onlineSamples,
      offlineSince: recoveryConfirmed ? null : current.offlineSince,
      onlineSince: recoveryConfirmed ? null : current.onlineSince,
      offlineConfirmedAt: recoveryConfirmed ? null : current.offlineConfirmedAt,
      recoveredAt: recoveryConfirmed ? now : current.recoveredAt,
      recovered: recoveryConfirmed,
    };
  }

  return {
    ...current,
    status: ConnectionMonitorStatus.ONLINE,
    offlineSamples: 0,
    onlineSamples: 0,
    offlineSince: null,
    onlineSince: null,
    offlineConfirmedAt: null,
    recovered: false,
  };
}
