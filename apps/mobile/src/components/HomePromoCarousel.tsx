import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import type { HomePromoSlide } from '../lib/homePromocoes';
import { colors, radius, spacing, typography } from '../theme/tokens';

const AUTO_MS = 5500;
/** Proporção largura:altura típica de banner na home */
const BANNER_RATIO = 2.35;

type Props = {
  slides: HomePromoSlide[];
  onPressSlide?: (slide: HomePromoSlide) => void;
};

export function HomePromoCarousel({ slides, onPressSlide }: Props) {
  const { width: winW } = useWindowDimensions();
  const slideW = winW - spacing.containerMargin * 2;
  const slideH = Math.round(slideW / BANNER_RATIO);
  const scrollRef = useRef<ScrollView>(null);
  const indexRef = useRef(0);
  const [active, setActive] = useState(0);
  const [broken, setBroken] = useState<Record<string, true>>({});

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = e.nativeEvent.contentOffset.x;
      const i = Math.round(x / slideW);
      if (i >= 0 && i < slides.length) {
        indexRef.current = i;
        setActive(i);
      }
    },
    [slideW, slides.length],
  );

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = setInterval(() => {
      const next = (indexRef.current + 1) % slides.length;
      indexRef.current = next;
      scrollRef.current?.scrollTo({ x: next * slideW, animated: true });
      setActive(next);
    }, AUTO_MS);
    return () => clearInterval(id);
  }, [slideW, slides.length]);

  if (slides.length === 0) return null;

  return (
    <View style={styles.wrap} accessibilityLabel="Promoções">
      <Text style={styles.sectionLabel}>Promoções</Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onScroll}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
      >
        {slides.map((item) => {
          const inner = broken[item.id] ? (
            <View style={[styles.fallback, { height: slideH }]}>
              <MaterialIcons
                name="image-not-supported"
                size={40}
                color={colors.onSurfaceVariant}
              />
              <Text style={styles.fallbackText}>Imagem indisponível</Text>
            </View>
          ) : (
            <Image
              source={item.source}
              style={[styles.image, { height: slideH }]}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
              onError={() => setBroken((b) => ({ ...b, [item.id]: true }))}
            />
          );
          const wrap = (
            <View style={[styles.slide, { width: slideW }]}>
              {inner}
            </View>
          );
          if (!item.linkUrl?.trim() || !onPressSlide) {
            return (
              <View
                key={item.id}
                accessibilityRole="image"
                accessibilityLabel={item.accessibilityLabel ?? 'Promoção'}
              >
                {wrap}
              </View>
            );
          }
          return (
            <Pressable
              key={item.id}
              onPress={() => onPressSlide(item)}
              accessibilityRole="button"
              accessibilityLabel={item.accessibilityLabel ?? 'Promoção'}
            >
              {wrap}
            </Pressable>
          );
        })}
      </ScrollView>
      {slides.length > 1 ? (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View
              key={s.id}
              style={[styles.dot, i === active && styles.dotActive]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.stackGapLg },
  sectionLabel: {
    fontFamily: typography.fontFamilyBold,
    fontSize: 13,
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  slide: {
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  image: {
    width: '100%',
    borderRadius: radius.card,
  },
  fallback: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fallbackText: {
    ...typography.bodySm,
    color: colors.onSurfaceVariant,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.outline,
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.primary,
  },
});
