import { Linking } from 'react-native';
import type { NavigationProp } from '@react-navigation/native';
import type { AuthedStackParamList } from '../navigation/AuthedNavigator';
import { getAuthedStackNav } from '../navigation/authedStackNavigation';

/** Use no link do anúncio/promo no painel: `indique-ganhe` ou `zcnet://indique-ganhe` */
export function isIndiqueGanheLink(url: string | null | undefined): boolean {
  const u = (url ?? '').trim().toLowerCase();
  if (!u) return false;
  return (
    u.includes('indique-ganhe') ||
    u.includes('indique_e_ganhe') ||
    u === 'indique' ||
    u.endsWith('/indique-ganhe')
  );
}

export function openAppLink(
  url: string | null | undefined,
  stackNav?: NavigationProp<AuthedStackParamList>,
): boolean {
  const nav = stackNav ?? getAuthedStackNav();
  if (isIndiqueGanheLink(url)) {
    nav?.navigate('IndiqueGanhe', { campaignTag: 'indique-ganhe' });
    return true;
  }
  const raw = (url ?? '').trim();
  if (/^https?:\/\//i.test(raw)) {
    void Linking.openURL(raw).catch(() => undefined);
    return true;
  }
  return false;
}
