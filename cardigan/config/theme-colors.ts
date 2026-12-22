import theme from '@weco/common/views/themes/default';

export const themeColors = Object.entries(theme.colors).map(([key, value]) => ({
  name: key,
  value,
}));
