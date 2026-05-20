/**
 * Tokens — app logado em tema escuro (login usa fundo próprio).
 * Primary alinhado ao azul dos círculos da logo ZCnet (azul médio da marca).
 */
export const colors = {
  background: '#08080e',
  surface: '#12121a',
  /** Cartões e barra de abas */
  surfaceCard: '#16161f',
  surfaceContainerLow: '#1c1c28',
  onSurface: '#ececf4',
  onSurfaceVariant: '#9a9aae',
  /** Azul médio do cluster gráfico da logo (próximo de #3B59D9) */
  primary: '#3B59D9',
  onPrimary: '#ffffff',
  outline: '#5c5c70',
  outlineVariant: '#2c2c3a',
  error: '#ff6b6b',
  /** Valores de fatura em aberto (destaque na home e listas) */
  amount: '#FF9A4D',
  /** Tom mais escuro da logo (chips / superfícies fixas) */
  primaryFixed: '#243066',
  onPrimaryFixedVariant: '#B8C9FF',
} as const;

export const spacing = {
  containerMargin: 24,
  stackGapSm: 8,
  stackGapMd: 16,
  stackGapLg: 32,
  cardPadding: 24,
} as const;

export const radius = {
  card: 16,
  pill: 9999,
  input: 12,
} as const;

export const typography = {
  fontFamily: 'Manrope_400Regular',
  fontFamilySemiBold: 'Manrope_600SemiBold',
  fontFamilyBold: 'Manrope_700Bold',
  displayLg: { fontSize: 32, lineHeight: 40, fontFamily: 'Manrope_700Bold' as const },
  headlineMd: { fontSize: 24, lineHeight: 32, fontFamily: 'Manrope_600SemiBold' as const },
  bodyMd: { fontSize: 16, lineHeight: 24, fontFamily: 'Manrope_400Regular' as const },
  bodySm: { fontSize: 14, lineHeight: 20, fontFamily: 'Manrope_400Regular' as const },
  labelCaps: { fontSize: 12, lineHeight: 16, fontFamily: 'Manrope_700Bold' as const },
  titleSm: { fontSize: 18, lineHeight: 24, fontFamily: 'Manrope_600SemiBold' as const },
} as const;
