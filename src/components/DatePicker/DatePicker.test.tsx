import { act, fireEvent, render } from '@testing-library/react';
import { Settings } from 'luxon';

import DatePicker from './DatePicker';

const renderDatePicker = (defaultTimeZone?: string) =>
  render(
    <DatePicker
      aria-label='date'
      defaultTimeZone={defaultTimeZone}
      id='date'
      label='Date'
      value={Date.parse('2024-01-01T03:00:00Z')}
    />
  );

test.each([false, true])('describes the input with its error when showTime is %s', (showTime) => {
  const { getByRole } = render(
    <DatePicker aria-label='date' id='date' label='Date' errorText='Invalid date' showTime={showTime} />
  );

  expect(getByRole('textbox')).toHaveAccessibleDescription('Invalid date');
});

test.each([false, true])('shows the default format or custom placeholder when showTime is %s', (showTime) => {
  const { getByRole, rerender } = render(<DatePicker aria-label='date' id='date' label='Date' showTime={showTime} />);
  expect(getByRole('textbox')).toHaveAttribute('placeholder', expect.stringMatching(/YYYY.*MM.*DD|MM.*DD.*YYYY/));

  rerender(<DatePicker aria-label='date' id='date' label='Date' showTime={showTime} placeholder='Enter a date' />);
  expect(getByRole('textbox')).toHaveAttribute('placeholder', 'Enter a date');
});

test('leaves the Luxon default zone unchanged', () => {
  const originalZone = Settings.defaultZone;

  renderDatePicker('America/Los_Angeles');

  expect(Settings.defaultZone).toBe(originalZone);
});

test('shows the date in the default time zone', () => {
  const { container } = renderDatePicker('America/Los_Angeles');

  expect(container.querySelector('input')).toHaveValue('2023-12-31');
});

test('shows the date in UTC without a default time zone', () => {
  const { container } = renderDatePicker();

  expect(container.querySelector('input')).toHaveValue('2024-01-01');
});

test.each([undefined, '2024-01-01'])('rejects an invalid date paste without changing %s', (value) => {
  const onDateChange = rstest.fn();
  const onInvalidDate = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      onDateChange={onDateChange}
      onInvalidDate={onInvalidDate}
      value={value}
    />
  );
  const input = getByRole('textbox');

  fireEvent.paste(input, { clipboardData: { getData: () => '2024-02-30' } });

  expect(onInvalidDate).toHaveBeenCalledTimes(1);
  expect(onDateChange).not.toHaveBeenCalled();
  expect(input).toHaveValue(value ?? '');
});

test('accepts a valid date paste with invalid date handling enabled', () => {
  const onInvalidDate = rstest.fn();
  const { getByRole } = render(<DatePicker aria-label='date' id='date' label='Date' onInvalidDate={onInvalidDate} />);
  const input = getByRole('textbox');

  fireEvent.paste(input, { clipboardData: { getData: () => '2024-02-29' } });

  expect(onInvalidDate).not.toHaveBeenCalled();
  expect(input).toHaveValue('2024-02-29');
});

test.each([
  { text: '20261340', expected: '2024-01-01', invalid: true },
  { text: '02', expected: '2024-02-01', invalid: false },
])('handles a paste of $text into the month section', ({ text, expected, invalid }) => {
  const onDateChange = rstest.fn();
  const onInvalidDate = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      onDateChange={onDateChange}
      onInvalidDate={onInvalidDate}
      value='2024-01-01'
    />
  );
  const input = getByRole('textbox');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('DatePicker textbox must be an input');
  }
  act(() => input.focus());
  const monthStart = input.value.indexOf('-') + 1;
  input.setSelectionRange(monthStart, monthStart);
  fireEvent.click(input);
  expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe('01');

  fireEvent.paste(input, { clipboardData: { getData: () => text } });

  expect(onDateChange).toHaveBeenCalledTimes(invalid ? 0 : 1);
  expect(onInvalidDate).toHaveBeenCalledTimes(invalid ? 1 : 0);
  expect(input).toHaveValue(expected);
});

test('rejects an image-only paste without clearing the date', () => {
  const onDateChange = rstest.fn();
  const onInvalidDate = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      onDateChange={onDateChange}
      onInvalidDate={onInvalidDate}
      value='2024-01-01'
    />
  );
  const input = getByRole('textbox');

  fireEvent.paste(input, { clipboardData: { types: ['Files'], getData: () => '' } });

  expect(onDateChange).not.toHaveBeenCalled();
  expect(onInvalidDate).toHaveBeenCalledTimes(1);
  expect(input).toHaveValue('2024-01-01');
});

test('accepts a valid paste using the configured numbering system', () => {
  const onDateChange = rstest.fn();
  const onInvalidDate = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      locale='ar-u-nu-arab'
      onDateChange={onDateChange}
      onInvalidDate={onInvalidDate}
    />
  );

  fireEvent.paste(getByRole('textbox'), { clipboardData: { getData: () => '٢٠٢٤-٠٢-٢٩' } });

  expect(onInvalidDate).not.toHaveBeenCalled();
  expect(onDateChange).toHaveBeenCalledTimes(1);
  expect(onDateChange).toHaveBeenCalledWith(expect.objectContaining({ year: 2024, month: 2, day: 29 }));
});
