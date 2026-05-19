import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { apiBaseUrl, digitsOnly, formatCpfMask } from '../lib/cpf';
import { zcnetLogoPng } from '../assets/zcnetLogo';
import { colors, radius, spacing, typography } from '../theme/tokens';

export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();
  const [cpf, setCpf] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [cpfFocused, setCpfFocused] = useState(false);
  const [pinFocused, setPinFocused] = useState(false);

  async function onContinuar() {
    const cpfDigits = digitsOnly(cpf);
    const pinDigits = digitsOnly(pin);

    if (cpfDigits.length !== 11) {
      Alert.alert('CPF', 'Digite os 11 números do CPF.');
      return;
    }
    if (pinDigits.length !== 4) {
      Alert.alert('PIN', 'Digite seu PIN de 4 dígitos.');
      return;
    }

    const base = apiBaseUrl();
    if (!base) {
      Alert.alert(
        'Configuração',
        'API não configurada neste build. Peça suporte ou reinstale o app com as variáveis corretas.',
      );
      return;
    }

    const badLocalhostOnAndroid =
      Platform.OS === 'android' && /localhost|127\.0\.0\.1/i.test(base);
    if (badLocalhostOnAndroid) {
      Alert.alert(
        'Conexão',
        'Não foi possível usar esta rede a partir deste aparelho. Tente outra rede ou fale com o suporte.',
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ cpf: cpfDigits, pin: pinDigits }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;

      if (!res.ok) {
        const raw = data.message;
        let msg = `Erro ${res.status}`;
        if (typeof raw === 'string') msg = raw;
        else if (Array.isArray(raw)) {
          const first = raw[0];
          if (typeof first === 'string') msg = first;
          else if (first && typeof first === 'object' && 'constraints' in first) {
            msg = Object.values(
              (first as { constraints: Record<string, string> }).constraints,
            ).join(' ');
          }
        }
        Alert.alert('Não foi possível entrar', msg);
        return;
      }

      const clienteId = data.clienteId;
      const nome = data.nome;
      const accessToken = data.accessToken;
      const endereco =
        typeof data.endereco === 'string' && data.endereco.trim()
          ? data.endereco.trim()
          : null;
      if (
        typeof clienteId === 'string' &&
        typeof nome === 'string' &&
        typeof accessToken === 'string'
      ) {
        signIn(accessToken, { clienteId, nome, endereco });
      } else {
        Alert.alert('Resposta inválida', 'Tente novamente mais tarde.');
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === 'MISSING_API_URL') {
        Alert.alert(
          'Configuração',
          'API não configurada neste build. Peça suporte ou reinstale o app com as variáveis corretas.',
        );
        return;
      }
      const isNetworkFail =
        msg === 'Network request failed' ||
        msg.includes('Network request failed');
      if (isNetworkFail) {
        Alert.alert(
          'Sem conexão',
          'Não foi possível contatar o servidor. Verifique sua internet e tente de novo.',
        );
        if (__DEV__) {
          console.warn('[login] network', e);
        }
        return;
      }
      Alert.alert('Erro', msg);
    } finally {
      setLoading(false);
    }
  }

  const cpfDone = digitsOnly(cpf).length === 11;
  const pinDone = digitsOnly(pin).length === 4;

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[styles.orb, styles.orbTop]} />
        <View style={[styles.orb, styles.orbBottom]} />
        <View style={styles.vignette} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 20) + 8,
            paddingBottom: Math.max(insets.bottom, 16) + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.logoWrap}>
            <Image
              source={zcnetLogoPng}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="ZCnet"
            />
          </View>

          <Text style={styles.eyebrow}>Área do cliente</Text>
          <Text style={styles.headline}>Bem-vindo de volta</Text>
          <Text style={styles.lead}>
            Use seu CPF e o PIN que você cadastrou com a Zcnet para ver faturas e
            avisos.
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>CPF</Text>
            <TextInput
              style={[
                styles.input,
                cpfFocused && styles.inputFocused,
                cpfDone && styles.inputValid,
              ]}
              placeholder="000.000.000-00"
              placeholderTextColor="rgba(255,255,255,0.35)"
              keyboardType="number-pad"
              value={cpf}
              onChangeText={(t) => setCpf(formatCpfMask(t))}
              maxLength={14}
              autoCorrect={false}
              autoCapitalize="none"
              selectionColor={colors.primary}
              onFocus={() => setCpfFocused(true)}
              onBlur={() => setCpfFocused(false)}
              textContentType="none"
              autoComplete="off"
              accessibilityLabel="CPF"
              returnKeyType="next"
            />
          </View>

          <View style={[styles.field, styles.fieldGap]}>
            <Text style={styles.label}>PIN</Text>
            <TextInput
              style={[
                styles.input,
                styles.inputPin,
                pinFocused && styles.inputFocused,
                pinDone && styles.inputValid,
              ]}
              placeholder="• • • •"
              placeholderTextColor="rgba(255,255,255,0.32)"
              keyboardType="number-pad"
              value={pin}
              onChangeText={(t) => setPin(digitsOnly(t).slice(0, 4))}
              maxLength={4}
              secureTextEntry
              autoCorrect={false}
              autoCapitalize="none"
              selectionColor={colors.primary}
              onFocus={() => setPinFocused(true)}
              onBlur={() => setPinFocused(false)}
              accessibilityLabel="PIN de quatro dígitos"
              returnKeyType="done"
              onSubmitEditing={onContinuar}
            />
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.button,
              loading && styles.buttonDisabled,
              pressed && !loading && styles.buttonPressed,
            ]}
            onPress={onContinuar}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Continuar para entrar"
            accessibilityState={{ busy: loading }}
          >
            {loading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <>
                <Text style={styles.buttonText}>Entrar</Text>
                <MaterialIcons
                  name="arrow-forward"
                  size={20}
                  color={colors.onPrimary}
                  style={styles.buttonIcon}
                />
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.footer}>
          <View style={styles.trustRow}>
            <MaterialIcons name="verified-user" size={18} color="rgba(255,255,255,0.5)" />
            <Text style={styles.trustText}>Conexão segura com a Zcnet</Text>
          </View>
          <Text style={styles.footerLegal}>
            Ao continuar, você confirma que é o titular do CPF informado.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: '#050508',
  },
  orb: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(59, 89, 217, 0.28)',
  },
  orbTop: {
    top: -120,
    right: -100,
  },
  orbBottom: {
    bottom: -40,
    left: -120,
    backgroundColor: 'rgba(59, 89, 217, 0.18)',
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.containerMargin,
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
  },
  logoWrap: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  logo: {
    width: 260,
    height: 96,
    maxWidth: '100%',
  },
  eyebrow: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 13,
    letterSpacing: 1.2,
    color: 'rgba(222, 224, 255, 0.9)',
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  headline: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 28,
    lineHeight: 34,
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  lead: {
    ...typography.bodyMd,
    marginTop: 14,
    color: 'rgba(255,255,255,0.68)',
    textAlign: 'center',
    maxWidth: 340,
    lineHeight: 24,
  },
  card: {
    marginTop: 32,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 20,
    padding: spacing.cardPadding,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.35,
        shadowRadius: 20,
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  field: {},
  fieldGap: {
    marginTop: 22,
  },
  label: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.62)',
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'android' ? 13 : 15,
    fontSize: 17,
    fontFamily: typography.fontFamily,
    color: '#f4f4f8',
    backgroundColor: 'rgba(0,0,0,0.28)',
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : {}),
  },
  inputPin: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 20,
    letterSpacing: 6,
  },
  inputFocused: {
    borderColor: 'rgba(59, 89, 217, 0.95)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
      },
      android: {},
    }),
  },
  inputValid: {
    borderColor: 'rgba(59, 89, 217, 0.55)',
  },
  button: {
    marginTop: 26,
    backgroundColor: colors.primary,
    borderRadius: 14,
    minHeight: 54,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  buttonText: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 17,
    color: colors.onPrimary,
  },
  buttonIcon: {
    marginLeft: 2,
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trustText: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.52)',
  },
  footerLegal: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fontFamily,
    color: 'rgba(255,255,255,0.38)',
    maxWidth: 300,
  },
});
