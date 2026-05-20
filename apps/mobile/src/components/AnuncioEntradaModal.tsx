import { MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import {
  fetchAnunciosEntrada,
  type AnuncioEntrada,
} from '../lib/anuncioEntrada';
import { openAppLink } from '../lib/deepLink';
import { resolveMediaUrl } from '../lib/mediaUrl';
import { colors, radius, typography } from '../theme/tokens';

function calcImageLayout(
  contentWidth: number,
  maxHeight: number,
  srcW: number,
  srcH: number,
): { width: number; height: number } {
  if (srcW <= 0 || srcH <= 0) {
    return { width: contentWidth, height: Math.min(200, maxHeight) };
  }
  const ratio = srcH / srcW;
  let height = contentWidth * ratio;
  let width = contentWidth;
  if (height > maxHeight) {
    height = maxHeight;
    width = maxHeight / ratio;
  }
  return { width: Math.round(width), height: Math.round(height) };
}

function AnuncioImagem({
  uri,
  titulo,
  contentWidth,
  maxImageHeight,
  onPress,
}: {
  uri: string;
  titulo: string;
  contentWidth: number;
  maxImageHeight: number;
  onPress?: () => void;
}) {
  const [srcSize, setSrcSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    setSrcSize(null);
    Image.getSize(
      uri,
      (w, h) => setSrcSize({ w, h }),
      () => setSrcSize(null),
    );
  }, [uri]);

  const layout = srcSize
    ? calcImageLayout(contentWidth, maxImageHeight, srcSize.w, srcSize.h)
    : { width: contentWidth, height: Math.min(220, maxImageHeight) };

  const img = (
    <View
      style={[
        styles.imagemWrap,
        { width: contentWidth, height: layout.height, minHeight: layout.height },
      ]}
    >
      <Image
        source={{ uri }}
        style={{ width: layout.width, height: layout.height }}
        resizeMode="contain"
        accessibilityLabel={titulo}
      />
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${titulo}, abrir link`}
      >
        {img}
      </Pressable>
    );
  }
  return img;
}

function AnuncioSlide({
  anuncio,
  slideWidth,
  bodyMaxHeight,
  maxImageHeight,
}: {
  anuncio: AnuncioEntrada;
  slideWidth: number;
  bodyMaxHeight: number;
  maxImageHeight: number;
}) {
  const abrirLink = () => {
    openAppLink(anuncio.linkUrl);
  };

  const imageUri = anuncio.imageUrl ? resolveMediaUrl(anuncio.imageUrl) : null;
  const temLink = Boolean(anuncio.linkUrl?.trim());

  return (
    <View style={{ width: slideWidth, flex: 1 }}>
      <ScrollView
        showsVerticalScrollIndicator={true}
        bounces={false}
        style={{ flex: 1, maxHeight: bodyMaxHeight }}
        contentContainerStyle={styles.scrollInner}
      >
        {imageUri ? (
          <AnuncioImagem
            uri={imageUri}
            titulo={anuncio.titulo}
            contentWidth={slideWidth}
            maxImageHeight={maxImageHeight}
            onPress={temLink ? () => void abrirLink() : undefined}
          />
        ) : null}

        <Text style={styles.titulo}>{anuncio.titulo}</Text>
        <Text style={styles.mensagem}>{anuncio.mensagem}</Text>

        {temLink ? (
          <Pressable
            style={({ pressed }) => [
              styles.linkBtn,
              pressed && styles.linkBtnPressed,
            ]}
            onPress={() => void abrirLink()}
          >
            <Text style={styles.linkBtnText}>Saiba mais</Text>
            <MaterialIcons name="open-in-new" size={18} color={colors.onPrimary} />
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

export function AnuncioEntradaModal() {
  const { token, isReady } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();

  const padH = 12;
  const cardW = winW;
  const slideW = cardW - padH * 2;
  const availH = winH - insets.top - insets.bottom;
  const cardH = Math.round(availH * 0.76);
  const footerBlockH = 88;
  const headerBlockH = 40;
  const bodyMaxHeight = cardH - headerBlockH - footerBlockH;
  const maxImageHeight = Math.max(200, Math.round(bodyMaxHeight * 0.94));

  const [anuncios, setAnuncios] = useState<AnuncioEntrada[]>([]);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const loadingRef = useRef(false);
  /** Só nesta vez que o app está aberto; ao voltar do fundo, mostra de novo. */
  const dismissedRef = useRef<Set<string>>(new Set());

  const load = useCallback(async (resetDismissed = false) => {
    if (!token || loadingRef.current) return;
    loadingRef.current = true;
    try {
      if (resetDismissed) dismissedRef.current.clear();
      const todos = await fetchAnunciosEntrada(token);
      const pendentes = todos.filter((a) => !dismissedRef.current.has(a.id));
      if (__DEV__) {
        console.log(
          `[anuncio] recebidos=${todos.length} pendentes=${pendentes.length} dispensados=${dismissedRef.current.size}`,
        );
      }
      if (!pendentes.length) {
        setVisible(false);
        setAnuncios([]);
        setIndex(0);
        return;
      }
      setAnuncios(pendentes);
      setIndex(0);
      setVisible(true);
      scrollRef.current?.scrollTo({ x: 0, animated: false });
    } finally {
      loadingRef.current = false;
    }
  }, [token]);

  useEffect(() => {
    if (!isReady) return;
    if (token) {
      void load(true);
    } else {
      setVisible(false);
      setAnuncios([]);
      setIndex(0);
      dismissedRef.current.clear();
    }
  }, [token, isReady, load]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && token) void load(true);
    });
    return () => sub.remove();
  }, [token, load]);

  const fecharTodos = useCallback(() => {
    for (const a of anuncios) dismissedRef.current.add(a.id);
    setVisible(false);
    setAnuncios([]);
    setIndex(0);
  }, [anuncios]);

  const onScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.round(e.nativeEvent.contentOffset.x / slideW);
      if (i >= 0 && i < anuncios.length) setIndex(i);
    },
    [slideW, anuncios.length],
  );

  const irPara = useCallback(
    (next: number) => {
      setIndex(next);
      scrollRef.current?.scrollTo({ x: next * slideW, animated: true });
    },
    [slideW],
  );

  const avancar = useCallback(() => {
    const atual = anuncios[index];
    if (!atual) return;

    if (index < anuncios.length - 1) {
      dismissedRef.current.add(atual.id);
      irPara(index + 1);
      return;
    }
    dismissedRef.current.add(atual.id);
    setVisible(false);
    setAnuncios([]);
    setIndex(0);
  }, [anuncios, index, irPara]);

  const ultimo = anuncios.length <= 1 || index >= anuncios.length - 1;
  const contador =
    anuncios.length > 1 ? `${index + 1} de ${anuncios.length}` : null;

  return (
    <Modal
      visible={visible && anuncios.length > 0}
      transparent
      animationType="fade"
      onRequestClose={fecharTodos}
      statusBarTranslucent
    >
      <View
        style={[
          styles.shell,
          {
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom + 12,
          },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={fecharTodos}
          accessibilityLabel="Fechar anúncios"
        />
        <View style={[styles.card, { width: cardW, height: cardH }]}>
          <View style={styles.headerRow}>
            {contador ? (
              <Text style={styles.contador}>{contador}</Text>
            ) : (
              <View style={styles.contadorSpacer} />
            )}
            <Pressable
              onPress={fecharTodos}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closePressed]}
              accessibilityLabel="Fechar"
              accessibilityRole="button"
              hitSlop={8}
            >
              <MaterialIcons name="close" size={24} color={colors.onSurface} />
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onScrollEnd}
            scrollEventThrottle={16}
            bounces={anuncios.length > 1}
            style={styles.bodyScroll}
          >
            {anuncios.map((a) => (
              <AnuncioSlide
                key={a.id}
                anuncio={a}
                slideWidth={slideW}
                bodyMaxHeight={bodyMaxHeight}
                maxImageHeight={maxImageHeight}
              />
            ))}
          </ScrollView>

          {anuncios.length > 1 ? (
            <View style={styles.dots}>
              {anuncios.map((a, i) => (
                <View
                  key={a.id}
                  style={[styles.dot, i === index && styles.dotActive]}
                />
              ))}
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.entendiBtn,
              pressed && styles.entendiBtnPressed,
            ]}
            onPress={avancar}
            accessibilityRole="button"
            accessibilityLabel={ultimo ? 'Entendi, fechar' : 'Próximo anúncio'}
            hitSlop={8}
          >
            <Text style={styles.entendiBtnText}>{ultimo ? 'Entendi' : 'Próximo'}</Text>
            {!ultimo ? (
              <MaterialIcons name="chevron-right" size={22} color={colors.onPrimary} />
            ) : null}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    zIndex: 1,
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.card,
    paddingTop: 4,
    paddingHorizontal: 12,
    paddingBottom: 8,
    overflow: 'hidden',
  },
  bodyScroll: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  contador: {
    fontFamily: typography.fontFamilySemiBold,
    fontSize: 14,
    color: colors.onSurfaceVariant,
  },
  contadorSpacer: { flex: 1 },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLow,
  },
  closePressed: { opacity: 0.75 },
  scrollInner: { paddingBottom: 4 },
  titulo: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 18,
    color: colors.onSurface,
    marginBottom: 4,
    paddingRight: 4,
  },
  mensagem: {
    fontFamily: typography.fontFamily,
    fontSize: 15,
    lineHeight: 21,
    color: colors.onSurfaceVariant,
    marginBottom: 6,
  },
  imagemWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    borderRadius: radius.button,
    backgroundColor: colors.surfaceContainerLow,
    overflow: 'hidden',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: radius.pill,
    marginBottom: 2,
  },
  linkBtnPressed: { opacity: 0.9 },
  linkBtnText: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 16,
    color: colors.onPrimary,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.outlineVariant,
  },
  dotActive: {
    backgroundColor: colors.primary,
    width: 20,
  },
  entendiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  entendiBtnPressed: { opacity: 0.85 },
  entendiBtnText: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 17,
    color: colors.onPrimary,
  },
});
