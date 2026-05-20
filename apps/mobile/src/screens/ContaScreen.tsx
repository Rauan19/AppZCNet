import { MaterialIcons } from '@expo/vector-icons';
import type { NavigationProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { usePush } from '../context/PushContext';
import {
  openNotificationSettings,
  requestPushPermissions,
} from '../lib/pushNotifications';
import type { AuthedStackParamList } from '../navigation/AuthedNavigator';
import { CURVED_TAB_BAR_EXTRA_TOP } from '../navigation/CurvedTabBar';
import { colors, radius, spacing, typography } from '../theme/tokens';

function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (p.length === 0) return '?';
  if (p.length === 1) return p[0].charAt(0).toUpperCase();
  return (p[0].charAt(0) + p[p.length - 1].charAt(0)).toUpperCase();
}

export function ContaScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user, signOut } = useAuth();
  const { status: pushStatus, lastError: pushError, retryRegister } = usePush();

  const abrirRelatorio = (tipo: 'acessos') => {
    const parent = navigation.getParent() as
      | NavigationProp<AuthedStackParamList>
      | undefined;
    parent?.navigate('Relatorio', { tipo });
  };

  const abrirServicoDados = (tela: 'internetStatus') => {
    const parent = navigation.getParent() as
      | NavigationProp<AuthedStackParamList>
      | undefined;
    parent?.navigate('ServicoDados', { tela });
  };

  const abrirIndiqueGanhe = () => {
    const parent = navigation.getParent() as
      | NavigationProp<AuthedStackParamList>
      | undefined;
    parent?.navigate('IndiqueGanhe');
  };
  const nome = user?.nome ?? 'Cliente';
  const endereco = user?.endereco?.trim();
  const tabPad = Math.max(insets.bottom, 10) + 56 + CURVED_TAB_BAR_EXTRA_TOP + 16;

  return (
    <ScrollView
      style={[styles.root, { paddingTop: insets.top + 12 }]}
      contentContainerStyle={{ paddingBottom: tabPad }}
    >
      <Text style={styles.title}>Conta</Text>

      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Text style={styles.avatarTxt}>{iniciais(nome)}</Text>
        </View>
        <View style={styles.profileText}>
          <Text style={styles.nome}>{nome}</Text>
        </View>
      </View>

      <View style={styles.enderecoCard}>
        <MaterialIcons name="place" size={22} color={colors.primary} />
        <View style={styles.enderecoBody}>
          <Text style={styles.enderecoLabel}>Endereço</Text>
          <Text style={styles.enderecoTxt}>
            {endereco
              ? endereco
              : 'Não encontramos endereço nos dados da operadora. Se algo estiver errado, fale com o suporte.'}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Indique e ganhe</Text>
      <Pressable
        style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
        onPress={() => abrirIndiqueGanhe()}
      >
        <MaterialIcons name="card-giftcard" size={22} color={colors.primary} />
        <Text style={styles.linkLabel}>Indicar alguém e acompanhar</Text>
        <MaterialIcons name="chevron-right" size={22} color={colors.outline} />
      </Pressable>

      <Text style={styles.sectionTitle}>Relatórios</Text>
      <Pressable
        style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
        onPress={() => abrirRelatorio('acessos')}
      >
        <MaterialIcons name="history" size={22} color={colors.primary} />
        <Text style={styles.linkLabel}>Relatório de acessos</Text>
        <MaterialIcons name="chevron-right" size={22} color={colors.outline} />
      </Pressable>

      <Text style={styles.sectionTitle}>Notificações push</Text>
      <View style={styles.pushCard}>
        <MaterialIcons
          name={pushError ? 'notifications-off' : 'notifications-active'}
          size={22}
          color={pushError ? colors.error : colors.primary}
        />
        <View style={styles.pushBody}>
          <Text style={styles.pushLabel}>Status no aparelho</Text>
          <Text style={styles.pushTxt}>
            {pushStatus?.reason ??
              'Aguardando permissão e registro na operadora…'}
          </Text>
          {pushError ? (
            <Text style={styles.pushErr}>{pushError}</Text>
          ) : null}
        </View>
      </View>
      {pushStatus && !pushStatus.permissionGranted ? (
        <Pressable
          style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
          onPress={() => {
            void (async () => {
              await requestPushPermissions();
              await retryRegister();
            })();
          }}
        >
          <MaterialIcons name="notifications" size={22} color={colors.primary} />
          <Text style={styles.linkLabel}>Ativar notificações</Text>
          <MaterialIcons name="chevron-right" size={22} color={colors.outline} />
        </Pressable>
      ) : null}
      <Pressable
        style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
        onPress={() => void retryRegister()}
      >
        <MaterialIcons name="refresh" size={22} color={colors.primary} />
        <Text style={styles.linkLabel}>Registrar notificações novamente</Text>
        <MaterialIcons name="chevron-right" size={22} color={colors.outline} />
      </Pressable>
      {pushStatus && !pushStatus.permissionGranted ? (
        <Pressable
          style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
          onPress={() => void openNotificationSettings()}
        >
          <MaterialIcons name="settings" size={22} color={colors.primary} />
          <Text style={styles.linkLabel}>Abrir configurações do celular</Text>
          <MaterialIcons name="chevron-right" size={22} color={colors.outline} />
        </Pressable>
      ) : null}

      <Text style={styles.sectionTitle}>Internet e móvel</Text>
      <Pressable
        style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
        onPress={() => abrirServicoDados('internetStatus')}
      >
        <MaterialIcons name="wifi-tethering" size={22} color={colors.primary} />
        <Text style={styles.linkLabel}>Status da internet</Text>
        <MaterialIcons name="chevron-right" size={22} color={colors.outline} />
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.sair, pressed && { opacity: 0.9 }]}
        onPress={() => signOut()}
      >
        <MaterialIcons name="logout" size={22} color={colors.error} />
        <Text style={styles.sairTxt}>Sair da conta</Text>
      </Pressable>

      <Text style={styles.footer}>Zcnet Cliente</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.containerMargin },
  title: { fontFamily: typography.fontFamilyBold, fontSize: 26, color: colors.onSurface, marginBottom: 20 },
  profile: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 16 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { fontFamily: typography.fontFamilyBold, fontSize: 20, color: colors.onPrimaryFixedVariant },
  profileText: { flex: 1 },
  nome: { fontFamily: typography.fontFamilyBold, fontSize: 20, color: colors.onSurface },
  enderecoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.cardPadding,
    marginBottom: 24,
  },
  enderecoBody: { flex: 1 },
  enderecoLabel: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 12,
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  enderecoTxt: {
    ...typography.bodyMd,
    color: colors.onSurface,
    lineHeight: 22,
  },
  sectionTitle: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 13,
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
    marginTop: 4,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  linkRowPressed: { opacity: 0.88 },
  linkLabel: {
    flex: 1,
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 16,
    color: colors.onSurface,
  },
  pushCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.cardPadding,
    marginBottom: 10,
  },
  pushBody: { flex: 1 },
  pushLabel: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 12,
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  pushTxt: { ...typography.bodySm, color: colors.onSurface, lineHeight: 20 },
  pushErr: {
    marginTop: 8,
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 12,
    color: colors.error,
  },
  sair: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.error,
  },
  sairTxt: { fontFamily: typography.fontFamilyBold, fontSize: 16, color: colors.error },
  footer: { textAlign: 'center', marginTop: 24, ...typography.bodySm, color: colors.outline },
});
