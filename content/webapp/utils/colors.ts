import { ColorSelection } from '@weco/content/types/color-selections';

const seriesColors = {
  'accent.green': 'teal.40',
  'accent.purple': 'neutral.50',
  'accent.salmon': 'orange.40',
  'accent.blue': 'indigo.60',
} as const satisfies Record<string, ColorSelection>;

const isSeriesColor = (
  prismicColor?: string
): prismicColor is keyof typeof seriesColors =>
  !!prismicColor && Object.hasOwn(seriesColors, prismicColor);

export const getSeriesColor = (prismicColor?: string): ColorSelection =>
  isSeriesColor(prismicColor)
    ? seriesColors[prismicColor]
    : seriesColors['accent.purple'];
