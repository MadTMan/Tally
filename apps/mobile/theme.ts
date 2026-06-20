import { Platform } from 'react-native'

export const Colors = {
  bg:      '#ECEAE6',
  card:    '#FFFFFF',
  text:    '#111111',
  muted:   '#888888',
  green:   '#16A34A',
  red:     '#DC2626',
  border:  '#E8E6E1',
  divider: '#F0EDE8',
  line:    '#E8E6E1',
}

export const Fonts = {
  serif:      'InstrumentSerif-Italic',
  sans:       'Geist-Regular',
  sansMedium: 'Geist-Medium',
  sansBold:   'Geist-SemiBold',
  mono:       Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
}

export const Shadow = {
  shadowColor:   '#000000',
  shadowOffset:  { width: 0, height: 1 },
  shadowOpacity: 0.06,
  shadowRadius:  3,
  elevation:     2,
}

// Category icon background tints, keyed by parent category id.
// Children look up their parentId first: CategoryColors[cat.parentId ?? cat.id] ?? CAT_COLOR_FALLBACK
export const CategoryColors: Record<string, string> = {
  c1: '#FEF3C7',  // Food & Drink — amber
  c2: '#DBEAFE',  // Transport    — blue
  c3: '#FCE7F3',  // Shopping     — pink
  c4: '#E0E7FF',  // Bills        — indigo
  c5: '#D1FAE5',  // Fun          — emerald
  c6: '#FEE2E2',  // Health       — rose
  i1: '#F0FDF4',  // Salary       — green
  i2: '#EFF6FF',  // Freelance    — sky
  i3: '#F5F3FF',  // Investment   — violet
}
export const CAT_COLOR_FALLBACK = '#F0EDE8'
