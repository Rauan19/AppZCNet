import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/LoginScreen';
import { colors, typography } from '../theme/tokens';
import { PushProvider } from '../context/PushContext';
import { AuthedNavigator } from './AuthedNavigator';

export type RootStackParamList = {
  Login: undefined;
  App: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function AuthBootScreen() {
  return (
    <View style={styles.boot}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.bootTxt}>Entrando…</Text>
    </View>
  );
}

export function RootNavigator() {
  const { token, isReady } = useAuth();

  if (!isReady) {
    return <AuthBootScreen />;
  }

  return (
    <Stack.Navigator
      key={token ? 'app' : 'auth'}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    >
      {token == null ? (
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ contentStyle: { backgroundColor: '#050508' } }}
        />
      ) : (
        <Stack.Screen
          name="App"
          options={{ contentStyle: { backgroundColor: colors.background } }}
        >
          {() => (
            <PushProvider>
              <AuthedNavigator />
            </PushProvider>
          )}
        </Stack.Screen>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  bootTxt: {
    fontFamily: typography.fontFamily,
    fontSize: 15,
    color: colors.onSurfaceVariant,
  },
});
