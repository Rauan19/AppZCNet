import { MaterialIcons } from '@expo/vector-icons';
import { BottomTabBar, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors } from '../theme/tokens';

/**
 * Espaço extra no topo da barra (área do botão central).
 */
export const CURVED_TAB_BAR_EXTRA_TOP = 26;

const FAB_SIZE = 56;

export function CurvedTabBar(props: BottomTabBarProps) {
  const { width: w } = useWindowDimensions();
  const inset = Math.max(props.insets.bottom, 10);
  const baseBar = 56;
  const totalH = CURVED_TAB_BAR_EXTRA_TOP + baseBar + inset;

  const goFaturas = () => {
    props.navigation.navigate('Faturas');
  };

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.barBg,
          {
            width: w,
            height: totalH,
            ...Platform.select({
              ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: -4 },
                shadowOpacity: 0.45,
                shadowRadius: 16,
              },
              android: { elevation: 18 },
              default: {},
            }),
          },
        ]}
        pointerEvents="none"
      />
      <BottomTabBar
        {...props}
        style={{
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
          shadowOffset: { width: 0, height: 0 },
          shadowRadius: 0,
          shadowColor: 'transparent',
        }}
      />
      <Pressable
        onPress={goFaturas}
        style={({ pressed }) => [
          styles.fab,
          {
            left: w / 2 - FAB_SIZE / 2,
            bottom: totalH - 28,
          },
          pressed && styles.fabPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Faturas e pagamentos"
      >
        <MaterialIcons name="payments" size={26} color={colors.onPrimary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: 'transparent',
    overflow: 'visible',
  },
  barBg: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surfaceCard,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.outlineVariant,
  },
  fab: {
    position: 'absolute',
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.45,
        shadowRadius: 12,
      },
      android: { elevation: 12 },
      default: {},
    }),
  },
  fabPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.96 }],
  },
});
