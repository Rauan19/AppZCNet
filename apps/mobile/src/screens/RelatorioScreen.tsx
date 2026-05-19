import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { AuthedStackParamList } from '../navigation/AuthedNavigator';
import { colors, radius, spacing, typography } from '../theme/tokens';

export type RelatorioTipo = 'acessos';

const API_PATH: Record<RelatorioTipo, string> = {
  acessos: '/cliente/relatorios/acessos',
};

const TITLES: Record<RelatorioTipo, string> = {
  acessos: 'Relatório de acessos',
};

type Props = NativeStackScreenProps<AuthedStackParamList, 'Relatorio'>;

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function humanizeKey(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'string') return v.trim() ? v : '—';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.length ? `${v.length} itens` : '—';
  if (typeof v === 'object') return '—';
  return String(v);
}

function rowEntries(item: unknown): { k: string; v: string }[] {
  if (!isRecord(item)) return [{ k: 'Valor', v: formatValue(item) }];
  return Object.entries(item)
    .filter(([_, v]) => v !== undefined && v !== null && `${v}`.trim() !== '')
    .map(([k, v]) => ({ k: humanizeKey(k), v: formatValue(v) }));
}

export function RelatorioScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { tipo } = route.params;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<unknown>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: TITLES[tipo] });
  }, [navigation, tipo]);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch(API_PATH[tipo], { token });
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(
          typeof body.message === 'string' ? body.message : `Erro ${res.status}`,
        );
        setPayload(null);
        return;
      }
      setPayload(body);
    } catch {
      setError('Não foi possível carregar.');
      setPayload(null);
    } finally {
      setLoading(false);
    }
  }, [token, tipo]);

  useEffect(() => {
    void load();
  }, [load]);

  const vazio =
    payload &&
    isRecord(payload) &&
    payload.vazio === true &&
    typeof payload.mensagem === 'string';

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + 16 }]}>
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingTxt}>Carregando…</Text>
        </View>
      ) : error ? (
        <View style={styles.card}>
          <Text style={styles.err}>{error}</Text>
          <Pressable style={styles.retry} onPress={() => void load()}>
            <Text style={styles.retryTxt}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : vazio ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            {(payload as { mensagem: string }).mensagem}
          </Text>
        </View>
      ) : Array.isArray(payload) ? (
        <FlatList
          data={payload as Record<string, unknown>[]}
          keyExtractor={(_, i) => `r-${i}`}
          contentContainerStyle={styles.listPad}
          renderItem={({ item, index }) => (
            <View style={styles.rowCard}>
              {rowEntries(item).map((e, i) => (
                <View
                  key={`${e.k}-${i}`}
                  style={[styles.pairRow, i === 0 && styles.pairRowFirst]}
                >
                  <Text style={styles.pairK} numberOfLines={2}>
                    {e.k}
                  </Text>
                  <Text style={styles.pairV} selectable>
                    {e.v}
                  </Text>
                </View>
              ))}
            </View>
          )}
          ListFooterComponent={
            <Pressable style={styles.refreshBtn} onPress={() => void load()}>
              <Text style={styles.refreshTxt}>Atualizar</Text>
            </Pressable>
          }
        />
      ) : isRecord(payload) ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.listPad}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.rowCard}>
            <View style={styles.rowHeader}>
              <Text style={styles.rowIdx}>Resumo</Text>
            </View>
            {Object.entries(payload)
              .filter(([_, v]) => v !== undefined && v !== null && `${v}`.trim() !== '')
              .map(([k, v], i) => (
                <View
                  key={k}
                  style={[styles.pairRow, i === 0 && styles.pairRowFirst]}
                >
                  <Text style={styles.pairK} numberOfLines={2}>
                    {humanizeKey(k)}
                  </Text>
                  <Text style={styles.pairV} selectable>
                    {formatValue(v)}
                  </Text>
                </View>
              ))}
          </View>
          <Pressable style={styles.refreshBtn} onPress={() => void load()}>
            <Text style={styles.refreshTxt}>Atualizar</Text>
          </Pressable>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.listPad}>
          <Text style={styles.raw} selectable>
            {typeof payload === 'string'
              ? payload
              : JSON.stringify(payload, null, 2)}
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingTxt: {
    marginTop: 12,
    fontFamily: typography.fontFamily,
    color: colors.onSurfaceVariant,
  },
  card: {
    margin: spacing.containerMargin,
    padding: spacing.cardPadding,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  err: { ...typography.bodyMd, color: colors.error },
  retry: { marginTop: 12, alignSelf: 'flex-start' },
  retryTxt: { fontFamily: typography.fontFamilyBold, color: colors.primary },
  muted: { ...typography.bodyMd, color: colors.onSurfaceVariant },
  listPad: { padding: spacing.containerMargin, paddingBottom: 32 },
  scroll: { flex: 1 },
  rowCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  rowIdx: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 12,
    color: colors.primary,
    marginBottom: 8,
  },
  rowJson: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: colors.onSurface,
    lineHeight: 18,
  },
  rowHeader: {
    marginBottom: 6,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  pairRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.outlineVariant,
  },
  pairRowFirst: {
    borderTopWidth: 0,
  },
  pairK: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 13,
    color: colors.onSurfaceVariant,
    flex: 1,
  },
  pairV: {
    fontFamily: typography.fontFamily,
    fontSize: 15,
    color: colors.onSurface,
    lineHeight: 22,
    flex: 1,
    textAlign: 'right',
  },
  kv: {
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.outlineVariant,
  },
  k: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 13,
    color: colors.primary,
    marginBottom: 4,
  },
  v: {
    fontFamily: typography.fontFamily,
    fontSize: 14,
    color: colors.onSurface,
    lineHeight: 22,
  },
  raw: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: colors.onSurface,
    lineHeight: 18,
  },
  refreshBtn: {
    alignSelf: 'center',
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  refreshTxt: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 16,
    color: colors.primary,
  },
});
