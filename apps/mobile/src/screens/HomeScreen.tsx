import { MaterialIcons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NavigationProp } from '@react-navigation/native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomePromoCarousel } from '../components/HomePromoCarousel';
import { zcnetLogoPng } from '../assets/zcnetLogo';
import { fetchPromocoesHome, type HomePromoSlide } from '../lib/homePromocoes';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatMoeda } from '../lib/formatMoeda';
import { openAppLink } from '../lib/deepLink';
import { CURVED_TAB_BAR_EXTRA_TOP } from '../navigation/CurvedTabBar';
import type { AuthedStackParamList } from '../navigation/AuthedNavigator';
import type { MainTabParamList } from '../navigation/tabTypes';
import type { FaturaItem } from '../types/fatura';
import { colors, radius, spacing, typography } from '../theme/tokens';

type Nav = BottomTabNavigationProp<MainTabParamList, 'Inicio'>;

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return '?';
  if (p.length === 1) return p[0].charAt(0).toUpperCase();
  return (p[0].charAt(0) + p[p.length - 1].charAt(0)).toUpperCase();
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nomePlano, setNomePlano] = useState<string | null>(null);
  const [destaque, setDestaque] = useState<FaturaItem | null>(null);
  const [totalPendentes, setTotalPendentes] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [naoLidas, setNaoLidas] = useState(0);
  const [promoSlides, setPromoSlides] = useState<HomePromoSlide[]>([]);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const [resFat, resNot, promos] = await Promise.all([
        apiFetch('/cliente/faturas', { token }),
        apiFetch('/cliente/notificacoes', { token }),
        fetchPromocoesHome(token),
      ]);
      setPromoSlides(promos);
      const fat = (await resFat.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (!resFat.ok) {
        setError(
          typeof fat.message === 'string' ? fat.message : `Erro ${resFat.status}`,
        );
        setDestaque(null);
        setTotalPendentes(0);
        setNomePlano(null);
      } else {
        setNomePlano((fat.nomePlano as string) ?? null);
        setDestaque((fat.faturaDestaque as FaturaItem) ?? null);
        const n = typeof fat.totalPendentes === 'number' ? fat.totalPendentes : 0;
        const list = Array.isArray(fat.faturas) ? (fat.faturas as FaturaItem[]) : [];
        setTotalPendentes(n > 0 ? n : list.length);
      }

      const not = (await resNot.json().catch(() => ({}))) as Record<string, unknown>;
      if (resNot.ok) {
        setNaoLidas(0);
      } else {
        setNaoLidas(typeof not.naoLidas === 'number' ? not.naoLidas : 0);
      }
    } catch {
      setError('Não foi possível carregar os dados.');
      setDestaque(null);
      setTotalPendentes(0);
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

  const onRefresh = () => {
    setRefreshing(true);
    void load();
  };

  const onPromoPress = useCallback(
    (slide: HomePromoSlide) => {
      const stack = navigation.getParent() as
        | NavigationProp<AuthedStackParamList>
        | undefined;
      openAppLink(slide.linkUrl, stack);
    },
    [navigation],
  );

  const pagarDestaque = () => {
    if (!destaque) return;
    const parent = navigation.getParent();
    if (parent) {
      // Stack acima do TabBar (AuthedNavigator)
      (parent as unknown as { navigate: (name: string, params: unknown) => void }).navigate(
        'Pagamento',
        { fatura: destaque },
      );
      return;
    }
    Alert.alert('Pagamento', 'Não foi possível abrir a tela de pagamento.');
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Carregando…</Text>
      </View>
    );
  }

  const nome = user?.nome ?? 'Cliente';

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerLogoWrap}>
          <Image
            source={zcnetLogoPng}
            style={styles.headerLogo}
            resizeMode="contain"
            accessibilityLabel="ZCnet"
          />
        </View>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Início</Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Avisos')}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
          accessibilityLabel="Notificações"
        >
          <MaterialIcons
            name="notifications-none"
            size={26}
            color={colors.onPrimary}
          />
          {naoLidas > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {naoLidas > 9 ? '9+' : String(naoLidas)}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollInner,
          {
            paddingBottom: insets.bottom + 56 + CURVED_TAB_BAR_EXTRA_TOP + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{iniciais(nome)}</Text>
          </View>
          <View style={styles.heroText}>
            <Text style={styles.heroHi}>Olá,</Text>
            <Text style={styles.heroNome} numberOfLines={2}>
              {nome}
            </Text>
            {nomePlano ? (
              <View style={styles.planoPill}>
                <MaterialIcons name="wifi" size={14} color={colors.primary} />
                <Text style={styles.planoPillText} numberOfLines={1}>
                  {nomePlano}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <HomePromoCarousel slides={promoSlides} onPressSlide={onPromoPress} />

        {error ? (
          <View style={styles.card}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.primaryBtn} onPress={() => void load()}>
              <Text style={styles.primaryBtnText}>Tentar de novo</Text>
            </Pressable>
          </View>
        ) : null}

        {!error && !destaque ? (
          <View style={styles.emptyCard}>
            <MaterialIcons name="verified" size={48} color={colors.primary} />
            <Text style={styles.emptyTitle}>Tudo certo</Text>
            <Text style={styles.emptySub}>
              Não há faturas em aberto no momento.
            </Text>
          </View>
        ) : null}

        {!error && destaque ? (
          <>
            <Text style={styles.sectionLabel}>Próxima fatura</Text>
            <View style={styles.destaqueCard}>
              <View style={styles.destaqueAccent} />
              <View style={styles.destaqueBody}>
                <Text style={styles.destaqueTitulo} numberOfLines={2}>
                  {destaque.titulo || `Fatura ${destaque.id}`}
                </Text>
                {destaque.situacao ? (
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>{destaque.situacao}</Text>
                  </View>
                ) : null}
                <Text style={styles.destaqueValor}>
                  {formatMoeda(destaque.valor) || '—'}
                </Text>
                {destaque.vencimento ? (
                  <View style={styles.vencRow}>
                    <MaterialIcons
                      name="event"
                      size={18}
                      color={colors.amount}
                    />
                    <Text style={styles.venc}>
                      Vencimento {destaque.vencimento}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  style={({ pressed }) => [
                    styles.btnPagarTudo,
                    pressed && styles.btnPagarTudoPressed,
                  ]}
                  onPress={pagarDestaque}
                >
                  <MaterialIcons
                    name="payments"
                    size={22}
                    color={colors.onPrimary}
                  />
                  <Text style={styles.btnPagarTudoText}>Pagar fatura</Text>
                </Pressable>

                {totalPendentes > 1 ? (
                  <Text style={styles.maisUma}>
                    +{totalPendentes - 1} outra(s) fatura(s) em aberto
                  </Text>
                ) : null}
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.linkTodas,
                pressed && styles.linkTodasPressed,
              ]}
              onPress={() => navigation.navigate('Faturas')}
            >
              <Text style={styles.linkTodasText}>Ver todas as faturas</Text>
              <MaterialIcons
                name="arrow-forward-ios"
                size={14}
                color={colors.primary}
              />
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.containerMargin - 4,
    paddingBottom: 16,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    ...Platform.select({
      ios: {
        shadowColor: '#1b1b1f',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.12,
        shadowRadius: 16,
      },
      android: { elevation: 6 },
    }),
  },
  headerLogoWrap: {
    flexShrink: 1,
    maxWidth: '54%',
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingRight: 6,
  },
  headerLogo: {
    height: 44,
    width: 182,
    maxWidth: '100%',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 20,
    color: colors.onPrimary,
    letterSpacing: -0.2,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  iconBtnPressed: { backgroundColor: 'rgba(255,255,255,0.22)' },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: typography.fontFamilyBold,
  },
  scroll: { flex: 1 },
  scrollInner: {
    paddingHorizontal: spacing.containerMargin,
    paddingTop: 14,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontFamily: typography.fontFamily,
    color: colors.onSurfaceVariant,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    marginBottom: spacing.stackGapMd,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 14,
      },
      android: { elevation: 2 },
    }),
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 16,
    color: colors.onPrimaryFixedVariant,
  },
  heroText: { flex: 1 },
  heroHi: {
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onSurfaceVariant,
  },
  heroNome: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 17,
    color: colors.onSurface,
    marginTop: 1,
    lineHeight: 22,
  },
  planoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.surfaceContainerLow,
  },
  planoPillText: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 12,
    color: colors.primary,
    maxWidth: 220,
  },
  sectionLabel: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 13,
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  destaqueCard: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
      },
      android: { elevation: 4 },
    }),
  },
  destaqueAccent: { width: 5, backgroundColor: colors.primary },
  destaqueBody: { flex: 1, padding: spacing.cardPadding },
  destaqueTitulo: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 17,
    color: colors.onSurface,
    lineHeight: 24,
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryFixed,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 8,
  },
  chipText: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 11,
    color: colors.onPrimaryFixedVariant,
    textTransform: 'uppercase',
  },
  destaqueValor: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 28,
    color: colors.amount,
    marginTop: 14,
  },
  vencRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  venc: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.amount,
  },
  btnPagarTudo: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: radius.pill,
  },
  btnPagarTudoPressed: { opacity: 0.9 },
  btnPagarTudoText: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 17,
    color: colors.onPrimary,
  },
  maisUma: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 12,
  },
  linkTodas: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
  },
  linkTodasPressed: { opacity: 0.7 },
  linkTodasText: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 15,
    color: colors.primary,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    padding: spacing.cardPadding,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  errorText: {
    ...typography.bodyMd,
    color: colors.error,
    marginBottom: 12,
  },
  primaryBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
  },
  primaryBtnText: {
    fontFamily: typography.fontFamilyBold,
    color: colors.onPrimary,
  },
  emptyCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    paddingVertical: 36,
    paddingHorizontal: spacing.cardPadding,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 20,
    color: colors.onSurface,
    marginTop: 12,
  },
  emptySub: {
    ...typography.bodyMd,
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 22,
  },
});
