export const colors = {
  // Deep obsidian canvas and elevated slate surfaces
  bg: '#090D16',
  bgElevated: '#101624',
  surface: '#141C2E',
  surfaceHover: '#1A243A',
  surfaceSoft: '#0E1422',
  border: '#222D45',
  borderStrong: '#304061',

  // Typography
  textPrimary: '#F3F6FC',
  textSecondary: '#A4B2CC',
  textMuted: '#6E7E9C',
  textInverse: '#090D16',

  // Accents & semantic status
  primary: '#10B981', // Emerald trust / safe quota
  primarySoft: 'rgba(16, 185, 129, 0.14)',
  primaryBorder: 'rgba(16, 185, 129, 0.38)',

  cyan: '#38BDF8', // API live / info
  cyanSoft: 'rgba(56, 189, 248, 0.14)',
  cyanBorder: 'rgba(56, 189, 248, 0.38)',

  violet: '#A78BFA', // Demo / smart timer
  violetSoft: 'rgba(167, 139, 250, 0.14)',
  violetBorder: 'rgba(167, 139, 250, 0.38)',

  amber: '#F59E0B', // Renewing soon / warning quota
  amberSoft: 'rgba(245, 158, 11, 0.14)',
  amberBorder: 'rgba(245, 158, 11, 0.4)',

  danger: '#F43F5E', // Quota exhausted / urgent renewal / revoke
  dangerSoft: 'rgba(244, 63, 94, 0.14)',
  dangerBorder: 'rgba(244, 63, 94, 0.42)',

  // Overlay
  backdrop: 'rgba(4, 7, 13, 0.78)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;
