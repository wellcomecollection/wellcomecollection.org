import { DesignSystemColor } from '@weco/common/views/themes/config';

export type LabelColor =
  | DesignSystemColor
  | 'orange.40'
  | 'yellow.30'
  | 'neutral.10'
  | 'white'
  | 'transparent';

type TextColor = DesignSystemColor | 'yellow.30' | 'white';

export type Label = {
  text: string;
  labelColor?: LabelColor;
  textColor?: TextColor;
};
