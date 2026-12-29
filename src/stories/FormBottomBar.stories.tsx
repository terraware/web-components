import { Story } from '@storybook/react';
import { action } from 'storybook/actions';

import FormBottomBar, { Props } from '../components/FormBottomBar';

export default {
  title: 'FormBottomBar',
  component: FormBottomBar,
  parameters: {
    docs: { story: { height: '180px' } },
  },
};

const Template: Story<Props> = (args) => (
  <div style={{ marginLeft: args.desktopOffset ?? '200px' }}>
    <FormBottomBar {...args} />
  </div>
);

const commonArgs: Props = {
  cancelID: 'cancel',
  cancelButtonText: 'Cancel',
  onCancel: action('cancel'),
  saveID: 'save',
  saveButtonText: 'Save',
  onSave: action('save'),
};

export const Mobile = Template.bind({});
Mobile.args = commonArgs;
Mobile.parameters = {
  viewport: {
    options: {
      mobile: { name: 'Mobile (375 × 667)', styles: { width: '375px', height: '667px' } },
    },
  },
};
Mobile.globals = { viewport: { value: 'mobile' } };

export const DisabledSave = Template.bind({});
DisabledSave.args = { ...commonArgs, saveDisabled: true };

export const MultipleActions = Template.bind({});
MultipleActions.parameters = {
  docs: { story: { height: '288px' } },
};
MultipleActions.args = {
  ...commonArgs,
  additionalRightButtons: [
    {
      id: 'save-draft',
      text: 'Save draft',
      disabled: false,
      buttonPriority: 'secondary',
      onClick: action('save draft'),
    },
    {
      id: 'delete',
      text: 'Delete',
      disabled: false,
      buttonPriority: 'secondary',
      buttonType: 'destructive',
      onClick: action('delete'),
    },
  ],
};

export const CustomDesktopOffset = Template.bind({});
CustomDesktopOffset.args = { ...commonArgs, desktopOffset: '320px' };
