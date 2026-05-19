import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { FaturaItem } from '../types/fatura';
import { RelatorioScreen } from '../screens/RelatorioScreen';
import { ServicoDadosScreen } from '../screens/ServicoDadosScreen';
import { PagamentoScreen } from '../screens/PagamentoScreen';
import { colors, typography } from '../theme/tokens';
import { MainTabNavigator } from './MainTabNavigator';

export type RelatorioTipoParam = 'acessos';

export type ServicoDadosTelaParam = 'internetStatus';

export type AuthedStackParamList = {
  TabBar: undefined;
  Relatorio: { tipo: RelatorioTipoParam };
  ServicoDados: { tela: ServicoDadosTelaParam };
  Pagamento: { fatura: FaturaItem };
};

const Stack = createNativeStackNavigator<AuthedStackParamList>();

export function AuthedNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="TabBar" component={MainTabNavigator} />
      <Stack.Screen
        name="Relatorio"
        component={RelatorioScreen}
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.onPrimary,
          headerBackTitle: 'Voltar',
          headerTitleStyle: {
            fontFamily: typography.fontFamilyBold,
            fontSize: 17,
            color: colors.onPrimary,
          },
        }}
      />
      <Stack.Screen
        name="ServicoDados"
        component={ServicoDadosScreen}
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.onPrimary,
          headerBackTitle: 'Voltar',
          headerTitleStyle: {
            fontFamily: typography.fontFamilyBold,
            fontSize: 17,
            color: colors.onPrimary,
          },
        }}
      />
      <Stack.Screen
        name="Pagamento"
        component={PagamentoScreen}
        options={{
          headerShown: true,
          title: 'Pagamento',
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.onPrimary,
          headerBackTitle: 'Voltar',
          headerTitleStyle: {
            fontFamily: typography.fontFamilyBold,
            fontSize: 17,
            color: colors.onPrimary,
          },
        }}
      />
    </Stack.Navigator>
  );
}
