import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { NotificacaoItem, NotificacaoKind } from '../lib/notificacoesTypes';
import { CURVED_TAB_BAR_EXTRA_TOP } from '../navigation/CurvedTabBar';
import { colors, radius, spacing, typography } from '../theme/tokens';

function formatarData(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function inferirKind(n: NotificacaoItem): NotificacaoKind {
  if (n.kind) return n.kind;
  const t = n.titulo.toLowerCase();
  if (/promo|desconto|oferta|mega|plano/i.test(t)) return 'promo';
  if (/manuten|rede|instabil|técnica|tecnica/i.test(t)) return 'manutencao';
  if (/fatura|boleto|pix|pagamento|venc/i.test(t)) return 'pagamento';
  return 'geral';
}

const kindMeta: Record<
  NotificacaoKind,
  { label: string; color: string; icon: keyof typeof MaterialIcons.glyphMap }
> = {
  promo: { label: 'Oferta', color: '#7C4DFF', icon: 'local-offer' },
  manutencao: { label: 'Rede', color: '#FFB74D', icon: 'build' },
  pagamento: { label: 'Pagamento', color: '#4CAF50', icon: 'payments' },
  geral: { label: 'Aviso', color: colors.primary, icon: 'info' },
};

export function AvisosScreen() {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [itens, setItens] = useState<NotificacaoItem[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiFetch('/cliente/notificacoes', { token });
      const body = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (res.ok) {
        setItens(
          Array.isArray(body.itens) ? (body.itens as NotificacaoItem[]) : [],
        );
        setNaoLidas(typeof body.naoLidas === 'number' ? body.naoLidas : 0);
      } else {
        setItens([]);
        setNaoLidas(0);
      }
    } catch {
      setItens([]);
      setNaoLidas(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  const appState = useRef(AppState.currentState);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        void load();
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, [load]);

  const exibir = itens;

  const marcarLida = useCallback(
    async (id: string) => {
      if (!token) return;
      try {
        await apiFetch(`/cliente/notificacoes/${encodeURIComponent(id)}/lida`, {
          token,
          method: 'PATCH',
        });
        setItens((prev) =>
          prev.map((n) => (n.id === id ? { ...n, lido: true } : n)),
        );
        setNaoLidas((c) => Math.max(0, c - 1));
      } catch {
        /* silencioso */
      }
    },
    [token],
  );

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top + 24 }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <View style={styles.head}>
        <Text style={styles.title}>Avisos</Text>
        {naoLidas > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeTxt}>
              {naoLidas > 99 ? '99+' : String(naoLidas)} nova
              {naoLidas === 1 ? '' : 's'}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.sub}>
        Promoções, manutenção na rede e recados da equipe aparecem aqui.
      </Text>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingBottom: insets.bottom + 56 + CURVED_TAB_BAR_EXTRA_TOP + 24,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {exibir.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIconWrap}>
              <MaterialIcons name="campaign" size={40} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Nenhum aviso</Text>
            <Text style={styles.emptySub}>
              Quando a equipe publicar algo, você verá aqui e um número no sino na
              tela inicial.
            </Text>
          </View>
        ) : (
          exibir.map((n) => {
            const kind = inferirKind(n);
            const meta = kindMeta[kind];
            const unread = !n.lido;
            return (
              <Pressable
                key={n.id}
                onPress={() => {
                  if (unread) void marcarLida(n.id);
                }}
                style={({ pressed }) => [
                  styles.card,
                  { borderLeftColor: meta.color },
                  unread ? styles.cardUnread : styles.cardRead,
                  pressed && { opacity: 0.92 },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={[styles.kindPill, { backgroundColor: `${meta.color}22` }]}>
                    <MaterialIcons name={meta.icon} size={14} color={meta.color} />
                    <Text style={[styles.kindPillTxt, { color: meta.color }]}>
                      {meta.label}
                    </Text>
                  </View>
                  {unread ? <View style={styles.dot} /> : null}
                </View>
                <Text style={[styles.cardTit, unread && styles.cardTitUnread]}>
                  {n.titulo}
                </Text>
                <Text style={styles.cardCorpo}>{n.corpo}</Text>
                <Text style={styles.cardData}>{formatarData(n.criadoEm)}</Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.containerMargin,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 26,
    color: colors.onSurface,
  },
  badge: {
    backgroundColor: colors.primaryFixed,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  badgeTxt: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 12,
    color: colors.onPrimaryFixedVariant,
  },
  sub: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
    marginBottom: 12,
    lineHeight: 20,
  },
  devBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.primaryFixed,
    borderRadius: radius.card,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  devBannerTxt: {
    flex: 1,
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 13,
    color: colors.onPrimaryFixedVariant,
    lineHeight: 18,
  },
  scroll: { flex: 1 },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 8, gap: 12 },
  emptyIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  emptyTitle: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 20,
    color: colors.onSurface,
  },
  emptySub: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 320,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    padding: spacing.cardPadding,
    marginBottom: spacing.stackGapMd,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderLeftWidth: 4,
  },
  cardUnread: {
    backgroundColor: colors.surfaceContainerLow,
    borderColor: `${colors.primary}44`,
  },
  cardRead: { opacity: 0.92 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  kindPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  kindPillTxt: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 11,
    letterSpacing: 0.3,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  cardTit: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 18,
    color: colors.onSurfaceVariant,
    lineHeight: 24,
  },
  cardTitUnread: {
    fontFamily: typography.fontFamilyBold,
    color: colors.onSurface,
  },
  cardCorpo: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    marginTop: 8,
    lineHeight: 23,
  },
  cardData: {
    ...typography.bodySm,
    color: colors.outline,
    marginTop: 12,
  },
});
