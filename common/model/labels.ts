import { DesignSystemColor } from '@weco/common/views/themes/config';

export type LabelColor = DesignSystemColor | 'transparent';

type TextColor = DesignSystemColor;

export type Label = {
  text: string;
  labelColor?: LabelColor;
  textColor?: TextColor;
};
