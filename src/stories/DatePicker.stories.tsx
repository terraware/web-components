import React, { ReactElement, useState } from 'react';

import { Box, useTheme } from '@mui/material';
import { Story as StoryBook } from '@storybook/react';
import { DateTime } from 'luxon';
import { action } from 'storybook/actions';

import DatePicker, { DatePickerDateType, Props as DatePickerProps } from '../components/DatePicker/DatePicker';

export default {
  title: 'DatePicker',
  component: DatePicker,
  decorators: [
    (Story: typeof React.Component): ReactElement<any> => {
      return <Story />;
    },
  ],
};

const onError = (reason: any, value: any) => {
  action(`Invalid date ${value?.toString()}, ${reason?.toString()}`);
};

const Template: StoryBook<DatePickerProps> = (args) => {
  const [value, setValue] = useState<DatePickerDateType | undefined>(args.value);
  const theme = useTheme();

  return (
    <Box
      sx={{
        width: '200px',
        padding: 2,
        backgroundColor: theme.palette.gray[200],
      }}
    >
      <DatePicker
        {...args}
        value={value}
        onChange={(v) => {
          action('onChange')(v);
        }}
        onDateChange={(v) => {
          action('onDateChange')(v);
          setValue(v);
        }}
        onError={onError}
      />
    </Box>
  );
};

export const Default = Template.bind({});

Default.args = {
  autoFocus: false,
  defaultTimeZone: undefined,
  errorText: '',
  helperText: '',
  id: '1',
  label: 'Datepicker',
  locale: undefined,
  maxDate: undefined,
  minDate: undefined,
};

export const InvalidDatePaste = Template.bind({});

InvalidDatePaste.args = {
  ...Default.args,
  helperText: 'Paste an invalid date to see the callback in Actions.',
  onInvalidDate: action('onInvalidDate'),
  value: '2024-01-01',
};
InvalidDatePaste.tags = ['no-screenshot'];

export const StringValueInitializedDate = Template.bind({});

StringValueInitializedDate.args = {
  autoFocus: false,
  defaultTimeZone: undefined,
  errorText: '',
  helperText: '',
  id: '1',
  label: 'Datepicker',
  locale: undefined,
  maxDate: Date.now(),
  minDate: undefined,
  value: new Date().toISOString(),
};

export const YYMMDDInitializedDate = Template.bind({});

YYMMDDInitializedDate.args = {
  autoFocus: false,
  defaultTimeZone: 'Asia/Omsk',
  errorText: '',
  helperText: '',
  id: '1',
  label: 'Datepicker',
  locale: undefined,
  maxDate: new Date(),
  minDate: undefined,
  value: '2024-04-10',
};

export const NumericValueInitializedDate = Template.bind({});

NumericValueInitializedDate.args = {
  autoFocus: false,
  defaultTimeZone: undefined,
  errorText: '',
  helperText: '',
  id: '1',
  label: 'Datepicker',
  locale: undefined,
  maxDate: Date.now(),
  minDate: undefined,
  value: Date.now(),
};

export const LuxonValueInitializedDate = Template.bind({});

const luxonNow = DateTime.now().setZone('Asia/Calcutta');

LuxonValueInitializedDate.args = {
  autoFocus: false,
  defaultTimeZone: 'Asia/Calcutta',
  errorText: '',
  helperText: '',
  id: '1',
  label: 'Datepicker',
  locale: undefined,
  maxDate: luxonNow.plus({ days: 7 }),
  minDate: luxonNow.minus({ months: 1 }),
  value: luxonNow.minus({ days: 7 }),
};

export const DateTimePicker = Template.bind({});

DateTimePicker.args = {
  autoFocus: false,
  defaultTimeZone: undefined,
  errorText: '',
  helperText: '',
  id: '1',
  label: 'DateTimepicker',
  locale: undefined,
  maxDate: undefined,
  minDate: undefined,
  showTime: true,
  placeholder: 'yyyy-mm-dd hh:mm',
};

export const OnTintedBackground: StoryBook<DatePickerProps> = (args) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        width: '250px',
        padding: 2,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        backgroundColor: theme.palette.TwClrBgInfoTertiary,
      }}
    >
      <DatePicker {...args} id='date' label='Date' />
      <DatePicker {...args} id='date-time' label='Date and time' showTime={true} />
      <DatePicker {...args} id='error' label='Error' errorText='Error text' />
      <DatePicker {...args} id='disabled' label='Disabled' disabled={true} />
    </Box>
  );
};

OnTintedBackground.args = {
  defaultTimeZone: 'UTC',
  onError,
  value: '2024-04-10',
};
