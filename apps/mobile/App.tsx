import {
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from '@expo-google-fonts/manrope';
import {
  NavigationContainer,
  useNavigationContainerRef,
} from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PushNotificationHandler } from './src/components/PushNotificationHandler';
import { AuthProvider } from './src/context/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import type { RootStackParamList } from './src/navigation/RootNavigator';

const splashAsset = require('./assets/splash-icon.png');

export default function App() {
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.boot}>
        <Image
          source={splashAsset}
          style={styles.bootImg}
          resizeMode="cover"
          accessibilityLabel="Carregando"
        />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer ref={navigationRef}>
          <PushNotificationHandler navigationRef={navigationRef} />
          <RootNavigator />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  bootImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
});
