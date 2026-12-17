import { ColorSelection } from '@weco/content/types/color-selections';

const seriesColors = {
  'accent.green': 'teal.40',
  'accent.purple': 'neutral.50',
  'accent.salmon': 'orange.40',
  'accent.blue': 'indigo.60',
} as const satisfies Record<string, ColorSelection>;

export const getSeriesColor = (
  prismicColor: keyof typeof seriesColors | undefined
): ColorSelection => seriesColors[prismicColor ?? 'accent.purple'];
