import { Meta, StoryObj } from '@storybook/react';
import { ComponentProps, useEffect, useState } from 'react';

import CheckboxRadio from '@weco/common/views/components/CheckboxRadio';

const meta: Meta<typeof CheckboxRadio> = {
  title: 'Components/Inputs/CheckboxRadio',
  component: CheckboxRadio,
  args: {
    type: 'checkbox',
    text: 'Manuscripts',
    disabled: false,
    checked: false,
    hasErrorBorder: false,
  },
  argTypes: {
    text: {
      name: 'Text',
      control: 'text',
    },
    type: {
      name: 'Type',
      options: ['checkbox', 'radio'],
      control: { type: 'radio' },
    },
    checked: { name: 'Is checked', control: 'boolean' },
    disabled: { name: 'Is disabled', control: 'boolean' },
    hasErrorBorder: { name: 'Has error border', control: 'boolean' },
    id: { table: { disable: true } },
    onChange: { table: { disable: true } },
    ariaLabel: { table: { disable: true } },
    form: { table: { disable: true } },
    value: { table: { disable: true } },
    name: { table: { disable: true } },
  },
};

export default meta;

type Story = StoryObj<typeof CheckboxRadio>;

const Template = (args: ComponentProps<typeof CheckboxRadio>) => {
  const [isSelected, setIsSelected] = useState(args.checked);

  useEffect(() => {
    setIsSelected(args.checked);
  }, [args.checked]);

  return (
    <CheckboxRadio
      {...args}
      id="checkboxRadio"
      ariaLabel="Cardigan checkbox/radio example"
      onChange={() => setIsSelected(!isSelected)}
      checked={isSelected}
    />
  );
};

export const Basic: Story = {
  name: 'CheckboxRadio',
  render: Template,
};
