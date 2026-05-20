import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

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

/**
 * Android 13+: o canal precisa existir ANTES do diálogo de permissão aparecer.
 */
export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Avisos ZCnet',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#7C4DFF',
  });
}

export async function openNotificationSettings(): Promise<void> {
  await Linking.openSettings();
}

export async function requestPushPermissions(): Promise<boolean> {
  if (!Device.isDevice) return false;

  await ensureAndroidNotificationChannel();

  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });
  return status === 'granted';
}

/** Diagnóstico para exibir na tela Conta / logs de dev. */
export async function getPushSetupStatus(
  requestPermission = true,
): Promise<PushSetupStatus> {
  const expoGo = isExpoGo();
  const isPhysicalDevice = Device.isDevice;

  if (!isPhysicalDevice) {
    return {
      ok: false,
      reason: 'Use um celular físico (não simulador).',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted: false,
    };
  }

  if (expoGo && Platform.OS === 'android') {
    return {
      ok: false,
      reason:
        'Expo Go no Android não suporta push (SDK 53+). Gere um development build (EAS).',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted: false,
    };
  }

  await ensureAndroidNotificationChannel();

  const before = await Notifications.getPermissionsAsync();
  const permissionGranted = requestPermission
    ? await requestPushPermissions()
    : before.status === 'granted';

  if (!permissionGranted) {
    const deniedMsg =
      Platform.OS === 'android'
        ? 'Permita notificações do Zcnet nas configurações do Android (ou toque em Ativar abaixo).'
        : 'Ative notificações nas configurações do celular.';
    return {
      ok: false,
      reason: deniedMsg,
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted: false,
    };
  }

  if (!getProjectId()) {
    return {
      ok: false,
      reason: 'Projeto Expo sem projectId. Rode: npx eas init em apps/mobile.',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted: true,
    };
  }

  if (expoGo) {
    return {
      ok: true,
      reason:
        'Expo Go (iOS): token pode registrar; push na barra é limitado — use build EAS para produção.',
      isExpoGo: expoGo,
      isPhysicalDevice,
      permissionGranted: true,
    };
  }

  return {
    ok: true,
    reason: 'Pronto para registrar push.',
    isExpoGo: expoGo,
    isPhysicalDevice,
    permissionGranted: true,
  };
}

export async function getExpoPushTokenAsync(): Promise<string | null> {
  const status = await getPushSetupStatus(true);
  if (!status.ok && !(status.isExpoGo && Platform.OS === 'ios')) {
    if (__DEV__) {
      console.warn('[push]', status.reason);
    }
    return null;
  }

  if (!status.permissionGranted) {
    return null;
  }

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
