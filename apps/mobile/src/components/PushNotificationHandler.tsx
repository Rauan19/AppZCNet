import {
  CommonActions,
  type NavigationContainerRef,
} from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import type { RootStackParamList } from '../navigation/RootNavigator';

function navigateFromPush(
  ref: NavigationContainerRef<RootStackParamList>,
  tab: 'Avisos' | 'Faturas',
): void {
  if (!ref.isReady()) return;
  ref.dispatch(
    CommonActions.navigate({
      name: 'App',
      params: {
        screen: 'TabBar',
        params: { screen: tab },
      },
    }),
  );
}

type Props = {
  navigationRef: NavigationContainerRef<RootStackParamList>;
};

function tabFromPushData(data: unknown): 'Avisos' | 'Faturas' | null {
  if (!data || typeof data !== 'object') return null;
  const screen = (data as { screen?: string }).screen;
  if (screen === 'Faturas') return 'Faturas';
  if (screen === 'Avisos') return 'Avisos';
  return null;
}

/** Abre a aba indicada no payload quando o usuário toca no push. */
export function PushNotificationHandler({ navigationRef }: Props) {
  useEffect(() => {
    void Notifications.getLastNotificationResponseAsync().then((last) => {
      const tab = tabFromPushData(last?.notification.request.content.data);
      if (tab) navigateFromPush(navigationRef, tab);
    });

    const sub = Notifications.addNotificationResponseReceivedListener((res) => {
      const tab =
        tabFromPushData(res.notification.request.content.data) ?? 'Avisos';
      navigateFromPush(navigationRef, tab);
    });

    return () => sub.remove();
  }, [navigationRef]);

  return null;
}
