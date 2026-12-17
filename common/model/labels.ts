import { DesignSystemColor } from '@weco/common/views/themes/config';

export type LabelColor =
  | DesignSystemColor
  | 'accent.salmon'
  | 'yellow'
  | 'warmNeutral.300'
  | 'white'
  | 'transparent';

type TextColor = DesignSystemColor | 'yellow' | 'white';

export type Label = {
  text: string;
  labelColor?: LabelColor;
  textColor?: TextColor;
};
