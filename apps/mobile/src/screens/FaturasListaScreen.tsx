import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatMoeda } from '../lib/formatMoeda';
import { CURVED_TAB_BAR_EXTRA_TOP } from '../navigation/CurvedTabBar';
import type { FaturaItem } from '../types/fatura';
import { colors, radius, spacing, typography } from '../theme/tokens';

export function FaturasListaScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [faturas, setFaturas] = useState<FaturaItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const res = await apiFetch('/cliente/faturas', { token });
      const body = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (!res.ok) {
        setError(
          typeof body.message === 'string' ? body.message : `Erro ${res.status}`,
        );
        setFaturas([]);
        return;
      }
      const list = Array.isArray(body.faturas) ? (body.faturas as FaturaItem[]) : [];
      setFaturas(list);
    } catch {
      setError('Não foi possível carregar.');
      setFaturas([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const pagarUma = (f: FaturaItem) => {
    // A tela Faturas está dentro do TabBar; pagamento fica no stack acima.
    const parent = navigation.getParent();
    (parent as unknown as { navigate?: (name: string, params: unknown) => void })?.navigate?.(
      'Pagamento',
      { fatura: f },
    );
  };

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const listBottomPad = insets.bottom + 56 + CURVED_TAB_BAR_EXTRA_TOP + 28;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.pageHead, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.pageTitle}>Faturas em aberto</Text>
        <Text style={styles.pageSub}>Apenas faturas ainda não quitadas</Text>
      </View>
      {error ? (
        <View style={styles.bannerErr}>
          <Text style={styles.errText}>{error}</Text>
          <Pressable onPress={() => void load()}>
            <Text style={styles.retry}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={faturas}
        keyExtractor={(item, i) => (item.id ? String(item.id) : `f-${i}`)}
        contentContainerStyle={[
          styles.listPad,
          { paddingBottom: listBottomPad },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialIcons name="verified" size={40} color={colors.primary} />
            <Text style={styles.emptyTitle}>Nenhuma fatura em aberto</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.cardMain}>
                <Text style={styles.titulo} numberOfLines={2}>
                  {item.titulo || `Fatura ${item.id}`}
                </Text>
                {item.situacao ? (
                  <Text style={styles.situacao}>{item.situacao}</Text>
                ) : null}
                <Text style={styles.valor}>{formatMoeda(item.valor) || '—'}</Text>
                {item.vencimento ? (
                  <Text style={styles.venc}>Venc. {item.vencimento}</Text>
                ) : null}
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.btnPagar,
                  pressed && styles.btnPagarPressed,
                ]}
                onPress={() => pagarUma(item)}
              >
                <Text style={styles.btnPagarTxt}>Pagar</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pageHead: {
    paddingHorizontal: spacing.containerMargin,
    paddingBottom: 12,
  },
  pageTitle: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 22,
    color: colors.onSurface,
  },
  pageSub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
    marginTop: 4,
  },
  listPad: { paddingHorizontal: spacing.containerMargin, paddingTop: 8 },
  bannerErr: {
    marginHorizontal: spacing.containerMargin,
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#ffdad6',
  },
  errText: { color: colors.error, fontFamily: typography.fontFamily },
  retry: {
    marginTop: 8,
    fontFamily: typography.fontFamilyBold,
    color: colors.primary,
  },
  empty: { alignItems: 'center', paddingTop: 48, gap: 12 },
  emptyTitle: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    padding: spacing.cardPadding,
    marginBottom: spacing.stackGapMd,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardMain: { flex: 1 },
  titulo: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 15,
    color: colors.onSurface,
  },
  situacao: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
    marginTop: 4,
  },
  valor: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 18,
    color: colors.primary,
    marginTop: 8,
  },
  venc: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
    marginTop: 4,
  },
  btnPagar: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
  },
  btnPagarPressed: { opacity: 0.88 },
  btnPagarTxt: {
    fontFamily: typography.fontFamilyBold,
    color: colors.onPrimary,
    fontSize: 14,
  },
});
