import type { NavigationProp } from '@react-navigation/native';
import type { AuthedStackParamList } from './AuthedNavigator';

let stackNav: NavigationProp<AuthedStackParamList> | undefined;

export function registerAuthedStackNav(
  nav: NavigationProp<AuthedStackParamList>,
): void {
  stackNav = nav;
}

export function getAuthedStackNav(): NavigationProp<AuthedStackParamList> | undefined {
  return stackNav;
}
