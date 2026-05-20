import { MaterialIcons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AvisosScreen } from '../screens/AvisosScreen';
import { ContaScreen } from '../screens/ContaScreen';
import { FaturasListaScreen } from '../screens/FaturasListaScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { colors, typography } from '../theme/tokens';
import { AuthedNavRegistrar } from './AuthedNavRegistrar';
import { CURVED_TAB_BAR_EXTRA_TOP, CurvedTabBar } from './CurvedTabBar';
import type { MainTabParamList } from './tabTypes';

const Tab = createBottomTabNavigator<MainTabParamList>();

type IconName = ComponentProps<typeof MaterialIcons>['name'];

function tabIcon(name: IconName) {
  return function TabBarIcon({
    color,
    size,
  }: {
    color: string;
    size: number;
  }) {
    return <MaterialIcons name={name} size={size} color={color} />;
  };
}

export function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const padBottom = Math.max(insets.bottom, 10);
  const tabH = 56 + padBottom + CURVED_TAB_BAR_EXTRA_TOP;

  return (
    <>
    <AuthedNavRegistrar />
    <Tab.Navigator
      tabBar={(props) => <CurvedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: 'rgba(255,255,255,0.48)',
        tabBarStyle: {
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          paddingTop: CURVED_TAB_BAR_EXTRA_TOP + 2,
          paddingBottom: padBottom,
          height: tabH,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: typography.fontFamilySemiBold,
          marginBottom: 2,
        },
      }}
    >
      <Tab.Screen
        name="Inicio"
        component={HomeScreen}
        options={{
          title: 'Início',
          tabBarLabel: 'Início',
          tabBarIcon: tabIcon('home'),
        }}
      />
      <Tab.Screen
        name="Faturas"
        component={FaturasListaScreen}
        options={{
          title: 'Faturas',
          tabBarLabel: 'Faturas',
          tabBarIcon: tabIcon('receipt-long'),
        }}
      />
      <Tab.Screen
        name="Avisos"
        component={AvisosScreen}
        options={{
          title: 'Avisos',
          tabBarLabel: 'Avisos',
          tabBarIcon: tabIcon('notifications-none'),
        }}
      />
      <Tab.Screen
        name="Conta"
        component={ContaScreen}
        options={{
          title: 'Conta',
          tabBarLabel: 'Conta',
          tabBarIcon: tabIcon('person-outline'),
        }}
      />
    </Tab.Navigator>
    </>
  );
}
