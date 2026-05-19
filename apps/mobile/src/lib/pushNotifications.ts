import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type PushSetupStatus = {
  ok: boolean;
  reason: string;
  isExpoGo: boolean;
  isPhysicalDevice: boolean;
  permissionGranted: boolean;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function isExpoGo(): boolean {
  return Constants.appOwnership === 'expo';
}

export function getPushPlatform(): string {
  if (Platform.OS === 'ios') return 'ios';
  if (Platform.OS === 'android') return 'android';
  return 'web';
}

function getProjectId(): string | undefined {
  return (
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId
  );
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Avisos ZCnet',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#7C4DFF',
  });
}

export async function requestPushPermissions(): Promise<boolean> {
  if (!Device.isDevice) return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === 'granted';
}

/** Diagnóstico para exibir na tela Conta / logs de dev. */
export async function getPushSetupStatus(): Promise<PushSetupStatus> {
  const expoGo = isExpoGo();
  const isPhysicalDevice = Device.isDevice;
  const permissionGranted = isPhysicalDevice
    ? await requestPushPermissions()
    : false;

  if (!isPhysicalDevice) {
    return {
      ok: false,
      reason: 'Use um celular físico (não simulador).',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted,
    };
  }

  if (expoGo && Platform.OS === 'android') {
    return {
      ok: false,
      reason:
        'Expo Go no Android não suporta push (SDK 53+). Gere um development build (EAS).',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted,
    };
  }

  if (!permissionGranted) {
    return {
      ok: false,
      reason: 'Ative notificações nas configurações do celular.',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted,
    };
  }

  if (!getProjectId()) {
    return {
      ok: false,
      reason: 'Projeto Expo sem projectId. Rode: npx eas init em apps/mobile.',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted,
    };
  }

  if (expoGo) {
    return {
      ok: true,
      reason:
        'Expo Go (iOS): token pode registrar; push na barra é limitado — use build EAS para produção.',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted,
    };
  }

  return {
    ok: true,
    reason: 'Pronto para registrar push.',
    isExpoGo: expoGo,
    isPhysicalDevice,
    permissionGranted,
  };
}

export async function getExpoPushTokenAsync(): Promise<string | null> {
  const status = await getPushSetupStatus();
  if (!status.ok && !(status.isExpoGo && Platform.OS === 'ios')) {
    if (__DEV__) {
      console.warn('[push]', status.reason);
    }
    return null;
  }

  if (!status.permissionGranted) {
    return null;
  }

  await ensureAndroidChannel();

  const projectId = getProjectId();
  if (!projectId) {
    return null;
  }

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    if (__DEV__) {
      console.log('[push] Token obtido:', data.slice(0, 28) + '…');
    }
    return data;
  } catch (err) {
    if (__DEV__) {
      console.warn(
        '[push] Falha ao obter token. Confira projectId (npx eas init):',
        err,
      );
    }
    return null;
  }
}
