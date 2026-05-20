import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import {
  ensureAndroidNotificationChannel,
  getExpoPushTokenAsync,
  getPushPlatform,
  getPushSetupStatus,
  requestPushPermissions,
  type PushSetupStatus,
} from '../lib/pushNotifications';

/**
 * Registra o token Expo Push na API após login e quando o app volta ao foco.
 */
export function usePushRegistration(): {
  status: PushSetupStatus | null;
  lastError: string | null;
  retryRegister: () => Promise<void>;
} {
  const { token } = useAuth();
  const lastSent = useRef<string | null>(null);
  const permissionPrompted = useRef(false);
  const [status, setStatus] = useState<PushSetupStatus | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const register = useCallback(async () => {
    if (!token) {
      lastSent.current = null;
      setStatus(null);
      setLastError(null);
      return;
    }

    const setup = await getPushSetupStatus();
    setStatus(setup);

    try {
      const expoPushToken = await getExpoPushTokenAsync();
      if (!expoPushToken) {
        setLastError(setup.reason);
        return;
      }
      if (lastSent.current === expoPushToken) {
        setLastError(null);
        return;
      }

      const res = await apiFetch('/cliente/push/register', {
        method: 'POST',
        token,
        body: JSON.stringify({
          expoPushToken,
          platform: getPushPlatform(),
        }),
      });
      if (res.ok) {
        lastSent.current = expoPushToken;
        setLastError(null);
        if (__DEV__) {
          console.log('[push] Token registrado na API.');
        }
      } else {
        const errText = await res.text().catch(() => '');
        const msg = `API ${res.status}: ${errText || 'erro ao registrar'}`;
        setLastError(msg);
        if (__DEV__) {
          console.warn('[push] API recusou registro:', msg);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLastError(msg);
      if (__DEV__) {
        console.warn('[push] Erro ao registrar token:', err);
      }
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      permissionPrompted.current = false;
      return;
    }

    void (async () => {
      await ensureAndroidNotificationChannel();

      if (Platform.OS === 'android' && !permissionPrompted.current) {
        const { status: perm } = await Notifications.getPermissionsAsync();
        if (perm !== 'granted') {
          permissionPrompted.current = true;
          Alert.alert(
            'Ativar notificações',
            'Receba avisos de faturas, vencimentos e promoções da Zcnet no seu celular.',
            [
              {
                text: 'Agora não',
                style: 'cancel',
                onPress: () => void register(),
              },
              {
                text: 'Permitir',
                onPress: () => {
                  void (async () => {
                    await requestPushPermissions();
                    await register();
                  })();
                },
              },
            ],
          );
          return;
        }
      }

      await register();
    })();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void register();
    });

    return () => sub.remove();
  }, [token, register]);

  return { status, lastError, retryRegister: register };
}
