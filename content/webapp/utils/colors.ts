import { ColorSelection } from '@weco/content/types/color-selections';

// The keys are the options in the series `color` select in Prismic
// (common/customtypes/series/index.json), stored on each series document under
// the old palette names, so they have to keep matching it.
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
