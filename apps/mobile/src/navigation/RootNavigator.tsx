import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';

import { LoginScreen } from '../screens/LoginScreen';

import { colors } from '../theme/tokens';

import { PushProvider } from '../context/PushContext';
import { AuthedNavigator } from './AuthedNavigator';



export type RootStackParamList = {

  Login: undefined;

  App: undefined;

};



const Stack = createNativeStackNavigator<RootStackParamList>();



export function RootNavigator() {

  const { token } = useAuth();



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

        <Stack.Screen name="App" options={{ contentStyle: { backgroundColor: colors.background } }}>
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

