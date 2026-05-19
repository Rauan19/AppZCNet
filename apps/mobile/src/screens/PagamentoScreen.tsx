import QRCode from 'react-native-qrcode-svg';
import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  cacheDirectory,
  documentDirectory,
  EncodingType,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatMoeda } from '../lib/formatMoeda';
import type { AuthedStackParamList } from '../navigation/AuthedNavigator';
import { colors, radius, spacing, typography } from '../theme/tokens';

type Props = NativeStackScreenProps<AuthedStackParamList, 'Pagamento'>;

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

/** Link de impressão do boleto vem no GET da cobrança (`cobrancasBoletoLink`). */
function extrairLinkBoletoDoDetalhe(d: unknown): string | null {
  if (!isRecord(d)) return null;
  const u =
    pickString(d, [
      'cobrancasBoletoLink',
      'cobrancas_boleto_link',
      'boletoLink',
      'linkBoleto',
      'urlBoleto',
    ]) ?? null;
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) return null;
  return u;
}

async function fetchBoletoLinkFromDetalheApi(
  token: string,
  cobrancaId: string,
): Promise<string | null> {
  try {
    const res = await apiFetch(`/cliente/cobrancas/${encodeURIComponent(cobrancaId)}/detalhe`, {
      token,
    });
    const body = (await res.json().catch(() => ({}))) as unknown;
    if (!res.ok || !isRecord(body)) return null;
    return extrairLinkBoletoDoDetalhe(body.detalhe);
  } catch {
    return null;
  }
}

export function PagamentoScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { token } = useAuth();
  const { fatura } = route.params;

  const [pixLoading, setPixLoading] = useState(false);
  const [pixError, setPixError] = useState<string | null>(null);
  const [pixPayload, setPixPayload] = useState<string | null>(null);
  const [pixCopied, setPixCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [boletoLoading, setBoletoLoading] = useState(false);
  const [boletoError, setBoletoError] = useState<string | null>(null);
  const [boletoLink, setBoletoLink] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Pagamento' });
  }, [navigation]);

  const carregarDetalheCobranca = useCallback(async () => {
    if (!token) return;
    const link = await fetchBoletoLinkFromDetalheApi(token, fatura.id);
    if (link) setBoletoLink(link);
  }, [token, fatura.id]);

  useEffect(() => {
    void carregarDetalheCobranca();
  }, [carregarDetalheCobranca]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const gerarPix = useCallback(async () => {
    if (!token) return;
    setPixError(null);
    setPixPayload(null);
    setPixCopied(false);
    setPixLoading(true);
    try {
      const res = await apiFetch(
        `/cliente/cobrancas/${encodeURIComponent(fatura.id)}/pagamento/qrcode?tipo=PIX`,
        {
          token,
          method: 'POST',
        },
      );
      const body = (await res.json().catch(() => ({}))) as unknown;
      if (!res.ok) {
        const msg =
          isRecord(body) && typeof body.message === 'string'
            ? body.message
            : `Erro ${res.status}`;
        setPixError(msg);
        return;
      }
      if (!isRecord(body)) {
        setPixError('Resposta inválida ao gerar o QR Code.');
        return;
      }
      const payload =
        pickString(body, ['payload', 'emv', 'copiaECola', 'pixCopiaECola']) ??
        pickString(body, ['codigo', 'codigoPix', 'qrCode', 'qrcode']);
      if (!payload) {
        setPixError('QR Code não veio no retorno.');
        return;
      }
      setPixPayload(payload);
    } catch {
      setPixError('Não foi possível gerar o QR Code.');
    } finally {
      setPixLoading(false);
    }
  }, [token, fatura.id]);

  const copiarPix = useCallback(async () => {
    if (!pixPayload) return;
    try {
      await Clipboard.setStringAsync(pixPayload);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      setPixCopied(true);
      copyTimeoutRef.current = setTimeout(() => setPixCopied(false), 2500);
    } catch {
      Alert.alert('Copiar', 'Não foi possível copiar o código.');
    }
  }, [pixPayload]);

  const abrirBoletoNoNavegador = useCallback(async () => {
    if (!token) return;
    setBoletoError(null);
    const link = boletoLink ?? (await fetchBoletoLinkFromDetalheApi(token, fatura.id));
    if (link) setBoletoLink(link);
    if (!link) {
      setBoletoError('Link do boleto não disponível no momento.');
      return;
    }
    try {
      await Linking.openURL(link);
    } catch {
      setBoletoError('Não foi possível abrir o boleto no navegador.');
    }
  }, [boletoLink, token, fatura.id]);

  const gerarBoletoPdf = useCallback(async () => {
    if (!token) return;
    setBoletoError(null);
    setBoletoLoading(true);
    try {
      const res = await apiFetch(
        `/cliente/cobrancas/${encodeURIComponent(fatura.id)}/pagamento/pdf`,
        { token },
      );
      const body = (await res.json().catch(() => ({}))) as unknown;
      if (!res.ok) {
        const link =
          boletoLink ?? (await fetchBoletoLinkFromDetalheApi(token, fatura.id));
        if (link) {
          if (!boletoLink) setBoletoLink(link);
          await Linking.openURL(link);
          return;
        }
        const msg =
          isRecord(body) && typeof body.message === 'string'
            ? body.message
            : `Erro ${res.status}`;
        setBoletoError(msg);
        return;
      }
      if (!isRecord(body) || typeof body.base64 !== 'string' || !body.base64.trim()) {
        const link =
          boletoLink ?? (await fetchBoletoLinkFromDetalheApi(token, fatura.id));
        if (link) {
          if (!boletoLink) setBoletoLink(link);
          await Linking.openURL(link);
          return;
        }
        setBoletoError('PDF do boleto não veio no retorno.');
        return;
      }

      const filename = `boleto-${String(body.cobrancaId ?? fatura.id)}.pdf`;
      const uri = `${cacheDirectory ?? documentDirectory ?? ''}${filename}`;
      if (!uri) {
        setBoletoError('Não foi possível preparar o arquivo do boleto.');
        return;
      }
      await writeAsStringAsync(uri, body.base64.trim(), {
        encoding: EncodingType.Base64,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Boleto' });
      } else {
        setBoletoError('Compartilhamento não disponível neste dispositivo.');
      }
    } catch {
      const link =
        boletoLink ?? (await fetchBoletoLinkFromDetalheApi(token, fatura.id));
      if (link) {
        if (!boletoLink) setBoletoLink(link);
        try {
          await Linking.openURL(link);
          return;
        } catch {
          /* segue */
        }
      }
      setBoletoError('Não foi possível baixar o boleto.');
    } finally {
      setBoletoLoading(false);
    }
  }, [token, fatura.id, boletoLink]);

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + 16 }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.pad}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.title}>{fatura.titulo || `Fatura ${fatura.id}`}</Text>
          {fatura.situacao ? <Text style={styles.sub}>{fatura.situacao}</Text> : null}
          <Text style={styles.valor}>{formatMoeda(fatura.valor) || '—'}</Text>
          {fatura.vencimento ? (
            <Text style={styles.sub}>Vencimento {fatura.vencimento}</Text>
          ) : null}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.secondaryBtn,
            pressed && { opacity: 0.92 },
            boletoLoading && { opacity: 0.7 },
          ]}
          onPress={() => void gerarBoletoPdf()}
          disabled={boletoLoading}
          accessibilityLabel="Gerar boleto em PDF"
        >
          {boletoLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginRight: 8 }} />
          ) : (
            <MaterialIcons name="picture-as-pdf" size={22} color={colors.primary} />
          )}
          <Text style={styles.secondaryBtnTxt}>
            {boletoLoading ? 'Gerando boleto…' : 'Gerar boleto (PDF)'}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.outlineBtn, pressed && { opacity: 0.92 }]}
          onPress={() => void abrirBoletoNoNavegador()}
          accessibilityLabel="Abrir boleto no navegador"
        >
          <MaterialIcons name="open-in-new" size={20} color={colors.onSurface} />
          <Text style={styles.outlineBtnTxt}>Abrir boleto no navegador</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.92 }]}
          onPress={() => void gerarPix()}
          disabled={pixLoading}
          accessibilityLabel="Carregar PIX"
        >
          {pixLoading ? (
            <ActivityIndicator color={colors.onPrimary} style={{ marginRight: 8 }} />
          ) : (
            <MaterialIcons name="qr-code-2" size={22} color={colors.onPrimary} />
          )}
          <Text style={styles.primaryBtnTxt}>
            {pixLoading ? 'Carregando PIX…' : 'Carregar QR Code PIX'}
          </Text>
        </Pressable>

        {pixError ? (
          <View style={styles.card}>
            <Text style={styles.err}>{pixError}</Text>
          </View>
        ) : null}

        {boletoError ? (
          <View style={styles.card}>
            <Text style={styles.err}>{boletoError}</Text>
          </View>
        ) : null}

        {pixPayload ? (
          <View style={styles.card}>
            <Text style={styles.sectionInside}>QR Code PIX</Text>
            <View style={styles.qrWrap}>
              <QRCode value={pixPayload} size={210} />
            </View>
            <View style={styles.copyHeaderRow}>
              <Text style={[styles.muted, styles.copyLabel]}>Código copia e cola</Text>
              <Pressable
                style={({ pressed }) => [
                  styles.copyBtn,
                  pressed && styles.copyBtnPressed,
                ]}
                onPress={() => void copiarPix()}
                accessibilityLabel="Copiar código PIX"
              >
                <MaterialIcons name="content-copy" size={18} color={colors.primary} />
                <Text style={styles.copyBtnTxt}>Copiar</Text>
              </Pressable>
            </View>
            {pixCopied ? (
              <Text style={styles.copiedHint}>Copiado para a área de transferência.</Text>
            ) : null}
            <Text style={styles.code} selectable>
              {pixPayload}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  pad: { padding: spacing.containerMargin, paddingBottom: 32 },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: spacing.cardPadding,
    marginBottom: spacing.stackGapMd,
  },
  title: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 18,
    color: colors.onSurface,
  },
  valor: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 28,
    color: colors.primary,
    marginTop: 10,
  },
  sub: { ...typography.bodySm, color: colors.onSurfaceVariant, marginTop: 6 },
  muted: { ...typography.bodySm, color: colors.onSurfaceVariant, marginTop: 6 },
  err: { ...typography.bodyMd, color: colors.error },
  sectionInside: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 15,
    color: colors.primary,
    marginBottom: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 16,
    marginTop: 4,
    marginBottom: spacing.stackGapMd,
  },
  primaryBtnTxt: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 16,
    color: colors.onPrimary,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.pill,
    paddingVertical: 14,
    marginBottom: spacing.stackGapMd,
  },
  secondaryBtnTxt: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 16,
    color: colors.primary,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radius.pill,
    paddingVertical: 14,
    marginBottom: spacing.stackGapMd,
  },
  outlineBtnTxt: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 15,
    color: colors.onSurface,
  },
  qrWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
  },
  copyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 4,
  },
  copyLabel: { flex: 1, marginTop: 0 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: 'rgba(59, 89, 217, 0.12)',
  },
  copyBtnPressed: { opacity: 0.85 },
  copyBtnTxt: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 14,
    color: colors.primary,
  },
  copiedHint: {
    ...typography.bodySm,
    color: '#34d399',
    marginTop: 8,
  },
  code: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: colors.onSurface,
    lineHeight: 18,
    marginTop: 8,
  },
});
