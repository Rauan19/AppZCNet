import type { NavigationProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { useEffect } from 'react';
import type { AuthedStackParamList } from './AuthedNavigator';
import { registerAuthedStackNav } from './authedStackNavigation';

/** Registra o stack autenticado para modais/links fora das telas. */
export function AuthedNavRegistrar() {
  const tabNav = useNavigation();
  const stackNav = tabNav.getParent() as
    | NavigationProp<AuthedStackParamList>
    | undefined;

  useEffect(() => {
    if (stackNav) registerAuthedStackNav(stackNav);
  }, [stackNav]);

  return null;
}
