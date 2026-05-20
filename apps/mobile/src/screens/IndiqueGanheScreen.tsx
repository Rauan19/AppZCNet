import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { digitsOnly, formatCpfMask } from '../lib/cpf';
import {
  enviarIndicacao,
  fetchMinhasIndicacoes,
  type IndicacaoItem,
} from '../lib/indicacoes';
import { formatPhoneMask } from '../lib/phone';
import type { AuthedStackParamList } from '../navigation/AuthedNavigator';
import { colors, radius, spacing, typography } from '../theme/tokens';

type Props = NativeStackScreenProps<AuthedStackParamList, 'IndiqueGanhe'>;

function statusColor(status: string): string {
  if (status === 'CONVERTED' || status === 'REWARDED') return '#34d399';
  if (status === 'REJECTED') return colors.error;
  if (status === 'CONTACTED') return colors.primary;
  return colors.onSurfaceVariant;
}

export function IndiqueGanheScreen({ route }: Props) {
  const insets = useSafeAreaInsets();
  const { token, user } = useAuth();
  const campaignTag = route.params?.campaignTag ?? null;

  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [telefone, setTelefone] = useState('');
  const [obs, setObs] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [lista, setLista] = useState<IndicacaoItem[]>([]);
  const [loadingLista, setLoadingLista] = useState(true);

  const carregarLista = useCallback(async () => {
    if (!token) return;
    setLoadingLista(true);
    try {
      setLista(await fetchMinhasIndicacoes(token));
    } finally {
      setLoadingLista(false);
    }
  }, [token]);

  useEffect(() => {
    void carregarLista();
  }, [carregarLista]);

  const onEnviar = async () => {
    if (!token) return;
    const cpfDigits = digitsOnly(cpf);
    if (nome.trim().length < 3) {
      Alert.alert('Indicação', 'Informe o nome completo da pessoa indicada.');
      return;
    }
    if (cpfDigits.length !== 11) {
      Alert.alert('Indicação', 'Informe o CPF do indicado com 11 dígitos.');
      return;
    }
    setEnviando(true);
    try {
      const res = await enviarIndicacao(token, {
        indicatedName: nome.trim(),
        indicatedCpf: cpfDigits,
        indicatedPhone: digitsOnly(telefone) || null,
        note: obs.trim() || null,
        campaignTag,
      });
      if (!res.ok) {
        Alert.alert('Indicação', res.message);
        return;
      }
      setNome('');
      setCpf('');
      setTelefone('');
      setObs('');
      Alert.alert(
        'Indicação enviada',
        'Nossa equipe recebeu os dados. Você aparece como quem indicou.',
      );
      await carregarLista();
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: 16,
        paddingBottom: insets.bottom + 24,
        paddingHorizontal: spacing.containerMargin,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.hero}>
        <MaterialIcons name="card-giftcard" size={32} color={colors.primary} />
        <Text style={styles.heroTitle}>Indique e ganhe</Text>
        <Text style={styles.heroSub}>
          Cadastre amigos ou familiares interessados na Zcnet. Você (
          <Text style={styles.heroNome}>{user?.nome ?? 'Cliente'}</Text>
          ) fica registrado como indicador.
        </Text>
        {user?.clienteId ? (
          <Text style={styles.heroId}>Seu ID na operadora: {user.clienteId}</Text>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>Nova indicação</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Nome completo do indicado</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex.: Maria Silva"
          placeholderTextColor={colors.outline}
          value={nome}
          onChangeText={setNome}
          autoCapitalize="words"
        />
        <Text style={styles.label}>CPF do indicado</Text>
        <TextInput
          style={styles.input}
          placeholder="000.000.000-00"
          placeholderTextColor={colors.outline}
          keyboardType="number-pad"
          value={cpf}
          onChangeText={(t) => setCpf(formatCpfMask(t))}
          maxLength={14}
        />
        <Text style={styles.label}>WhatsApp / telefone (opcional)</Text>
        <TextInput
          style={styles.input}
          placeholder="(00) 00000-0000"
          placeholderTextColor={colors.outline}
          keyboardType="phone-pad"
          value={telefone}
          onChangeText={(t) => setTelefone(formatPhoneMask(t))}
          maxLength={16}
        />
        <Text style={styles.label}>Observação (opcional)</Text>
        <TextInput
          style={[styles.input, styles.inputArea]}
          placeholder="Ex.: mora no mesmo prédio, quer plano 500 Mega"
          placeholderTextColor={colors.outline}
          value={obs}
          onChangeText={setObs}
          multiline
        />
        <Pressable
          style={({ pressed }) => [
            styles.btnPrimary,
            (enviando || pressed) && styles.btnPressed,
          ]}
          onPress={() => void onEnviar()}
          disabled={enviando}
        >
          {enviando ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.btnPrimaryTxt}>Enviar indicação</Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Suas indicações</Text>
      {loadingLista ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
      ) : lista.length === 0 ? (
        <Text style={styles.empty}>
          Você ainda não enviou indicações. Preencha o formulário acima.
        </Text>
      ) : (
        lista.map((item) => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.itemHead}>
              <Text style={styles.itemNome}>{item.indicatedName}</Text>
              <Text style={[styles.itemStatus, { color: statusColor(item.status) }]}>
                {item.statusLabel}
              </Text>
            </View>
            <Text style={styles.itemMeta}>
              CPF {item.indicatedCpfMasked}
              {item.indicatedPhone ? ` · ${item.indicatedPhone}` : ''}
            </Text>
            {item.note ? (
              <Text style={styles.itemNote}>{item.note}</Text>
            ) : null}
            <Text style={styles.itemData}>
              {new Date(item.createdAt).toLocaleDateString('pt-BR')}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  hero: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.cardPadding,
    marginBottom: 24,
    gap: 8,
  },
  heroTitle: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 22,
    color: colors.onSurface,
  },
  heroSub: {
    fontFamily: typography.fontFamily,
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
  },
  heroNome: { fontFamily: typography.fontFamilyBold, color: colors.onSurface },
  heroId: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 12,
    color: colors.primary,
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 13,
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.cardPadding,
    marginBottom: 24,
  },
  label: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 13,
    color: colors.onSurfaceVariant,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    fontFamily: typography.fontFamily,
    fontSize: 16,
    color: colors.onSurface,
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputArea: { minHeight: 72, textAlignVertical: 'top' },
  btnPrimary: {
    marginTop: 20,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnPressed: { opacity: 0.9 },
  btnPrimaryTxt: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 16,
    color: colors.onPrimary,
  },
  empty: {
    fontFamily: typography.fontFamily,
    fontSize: 14,
    color: colors.onSurfaceVariant,
    marginBottom: 16,
  },
  itemCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 16,
    marginBottom: 10,
  },
  itemHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  itemNome: {
    flex: 1,
    fontFamily: typography.fontFamilyBold,
    fontSize: 16,
    color: colors.onSurface,
  },
  itemStatus: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 12,
  },
  itemMeta: {
    fontFamily: typography.fontFamily,
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
  itemNote: {
    marginTop: 6,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    color: colors.onSurface,
    lineHeight: 18,
  },
  itemData: {
    marginTop: 8,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    color: colors.outline,
  },
});
