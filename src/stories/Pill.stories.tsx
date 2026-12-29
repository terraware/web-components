import { Story } from '@storybook/react';
import { action } from 'storybook/actions';

import Pill from '../components/Pill';
import { PillListItem } from '../components/PillList';

export default {
  title: 'Pill',
  component: Pill,
};

const Template: Story<PillListItem<string>> = (args) => (
  <div style={{ display: 'inline-flex', maxWidth: '320px' }}>
    <Pill {...args} />
  </div>
);

export const Removable = Template.bind({});
Removable.args = { id: 'banana', label: 'Fruit', value: 'Banana', onRemove: action('remove') };

export const NonRemovable = Template.bind({});
NonRemovable.args = { id: 'oak', label: 'Tree', value: 'Oak' };

export const Clickable = Template.bind({});
Clickable.args = { id: 'apple', label: 'Fruit', value: 'Apple', onClick: action('click'), onRemove: action('remove') };

export const WithoutLabel = Template.bind({});
WithoutLabel.args = { id: 'mango', value: 'Mango', onRemove: action('remove') };

export const LongText = Template.bind({});
LongText.args = {
  id: 'long',
  label: 'Species',
  value: 'A long species name that wraps when space is limited',
  onRemove: action('remove'),
};
