import { DesignSystemColor } from '@weco/common/views/themes/config';

export type ColorSelection = Extract<
  DesignSystemColor,
  'teal.40' | 'neutral.50' | 'orange.40' | 'indigo.60'
>;
