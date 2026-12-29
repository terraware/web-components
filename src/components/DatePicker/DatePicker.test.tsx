import { act, fireEvent, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

const pasteIntoSection = (field: HTMLElement, text: string, section = 'Year', types?: string[]) => {
  const target = within(field).getByRole('spinbutton', { name: section });
  act(() => target.focus());
  fireEvent.paste(target, { clipboardData: { types, getData: () => text } });
};

test.each([false, true])('describes the input with its error when showTime is %s', (showTime) => {
  const { getByRole } = render(
    <DatePicker aria-label='date' id='date' label='Date' errorText='Invalid date' showTime={showTime} />
  );

  expect(getByRole('group', { name: 'Date' })).toHaveAccessibleDescription('Invalid date');
});

test.each(['2025-12-31 17:52', '2025-12-31  17:52'])('aligns the year-first hint and accepts a paste of %s', (text) => {
  const onDateChange = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      showTime
      placeholder='yyyy-mm-dd  hh:mm'
      onDateChange={onDateChange}
    />
  );
  const field = getByRole('group', { name: 'Date' });
  const sections = within(field).getAllByRole('spinbutton');

  expect(sections).toHaveLength(5);
  expect(sections[0]).toHaveAccessibleName('Year');
  expect(sections[0]).toHaveTextContent('yyyy');
  expect(sections[4]).toHaveAccessibleName('Minutes');
  expect(sections[4]).toHaveTextContent('mm');

  act(() => sections[0].focus());
  fireEvent.keyDown(sections[0], { key: 'a', ctrlKey: true });
  fireEvent.paste(field.querySelector('[contenteditable="true"]')!, {
    clipboardData: { getData: () => text },
  });

  expect(onDateChange).toHaveBeenCalledWith(
    expect.objectContaining({ year: 2025, month: 12, day: 31, hour: 17, minute: 52 })
  );
});

test.each([false, true])('shows the default date-section hints when showTime is %s', (showTime) => {
  const { getByRole } = render(<DatePicker aria-label='date' id='date' label='Date' showTime={showTime} />);
  const field = within(getByRole('group', { name: 'Date' }));
  expect(field.getByRole('spinbutton', { name: 'Year' })).toHaveTextContent(/yyyy/i);
  expect(field.getByRole('spinbutton', { name: 'Month' })).toHaveTextContent(/mm/i);
  expect(field.getByRole('spinbutton', { name: 'Day' })).toHaveTextContent(/dd/i);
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
  const { container, getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      onDateChange={onDateChange}
      onInvalidDate={onInvalidDate}
      value={value}
    />
  );
  pasteIntoSection(getByRole('group', { name: 'Date' }), '2024-02-30');

  expect(onInvalidDate).toHaveBeenCalledTimes(1);
  expect(onDateChange).not.toHaveBeenCalled();
  expect(container.querySelector('input')).toHaveValue(value ?? '');
});

test('accepts a valid date paste with invalid date handling enabled', () => {
  const onInvalidDate = rstest.fn();
  const { container, getByRole } = render(
    <DatePicker aria-label='date' id='date' label='Date' onInvalidDate={onInvalidDate} />
  );
  const field = getByRole('group', { name: 'Date' });
  const year = within(field).getByRole('spinbutton', { name: 'Year' });
  act(() => year.focus());
  fireEvent.keyDown(year, { key: 'a', ctrlKey: true });
  const selection = field.querySelector('[contenteditable="true"]')!;
  fireEvent.paste(selection, { clipboardData: { getData: () => '2024-02-29' } });

  expect(onInvalidDate).not.toHaveBeenCalled();
  expect(container.querySelector('input')).toHaveValue('2024-02-29');
});

test.each([
  { text: '20261340', expected: '2024-01-01', invalid: true },
  { text: '02', expected: '2024-02-01', invalid: false },
])('handles a paste of $text into the month section', ({ text, expected, invalid }) => {
  const onDateChange = rstest.fn();
  const onInvalidDate = rstest.fn();
  const { container, getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      onDateChange={onDateChange}
      onInvalidDate={onInvalidDate}
      value='2024-01-01'
    />
  );
  const field = getByRole('group', { name: 'Date' });
  expect(within(field).getByRole('spinbutton', { name: 'Month' })).toHaveTextContent('01');
  pasteIntoSection(field, text, 'Month');

  expect(onDateChange).toHaveBeenCalledTimes(invalid ? 0 : 1);
  expect(onInvalidDate).toHaveBeenCalledTimes(invalid ? 1 : 0);
  expect(container.querySelector('input')).toHaveValue(expected);
});

test('rejects an image-only paste without clearing the date', () => {
  const onDateChange = rstest.fn();
  const onInvalidDate = rstest.fn();
  const { container, getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      onDateChange={onDateChange}
      onInvalidDate={onInvalidDate}
      value='2024-01-01'
    />
  );
  pasteIntoSection(getByRole('group', { name: 'Date' }), '', 'Year', ['Files']);

  expect(onDateChange).not.toHaveBeenCalled();
  expect(onInvalidDate).toHaveBeenCalledTimes(1);
  expect(container.querySelector('input')).toHaveValue('2024-01-01');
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

  pasteIntoSection(getByRole('group', { name: 'Date' }), '٢٠٢٤-٠٢-٢٩');

  expect(onInvalidDate).not.toHaveBeenCalled();
  expect(onDateChange).toHaveBeenCalledTimes(1);
  expect(onDateChange).toHaveBeenCalledWith(expect.objectContaining({ year: 2024, month: 2, day: 29 }));
});

test('selects a date from the calendar and clears it with the keyboard', async () => {
  const user = userEvent.setup();
  const onDateChange = rstest.fn();
  const onChange = rstest.fn();
  const { getByRole, container } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      value='2024-02-15'
      onDateChange={onDateChange}
      onChange={onChange}
    />
  );
  await user.click(getByRole('button', { name: /choose date/i }));
  await user.click(getByRole('gridcell', { name: '20' }));
  expect(onDateChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: 2024, month: 2, day: 20 }));
  expect(onChange).toHaveBeenLastCalledWith(new Date('2024-02-20T00:00:00Z'));
  expect(container.querySelector('input')).toHaveValue('2024-02-20');
  const year = within(getByRole('group', { name: 'Date' })).getByRole('spinbutton', { name: 'Year' });
  await user.click(year);
  await user.keyboard('{Control>}a{/Control}{Backspace}');
  expect(onDateChange).toHaveBeenLastCalledWith(undefined);
  expect(onChange).toHaveBeenLastCalledWith(null);
});

test('accepts typed date sections and reports the selected date', async () => {
  const user = userEvent.setup();
  const onDateChange = rstest.fn();
  const { getByRole, container } = render(
    <DatePicker aria-label='date' id='date' label='Date' value='2024-01-15' onDateChange={onDateChange} />
  );
  const month = within(getByRole('group', { name: 'Date' })).getByRole('spinbutton', { name: 'Month' });
  await user.click(month);
  await user.keyboard('02');
  expect(container.querySelector('input')).toHaveValue('2024-02-15');
  expect(onDateChange).toHaveBeenLastCalledWith(expect.objectContaining({ year: 2024, month: 2, day: 15 }));
});

test('disables dates outside the configured bounds in the calendar', async () => {
  const user = userEvent.setup();
  const onDateChange = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      value='2024-02-15'
      minDate='2024-02-10'
      maxDate='2024-02-20'
      onDateChange={onDateChange}
    />
  );
  await user.click(getByRole('button', { name: /choose date/i }));
  expect(getByRole('gridcell', { name: '9' })).toBeDisabled();
  expect(getByRole('gridcell', { name: '10' })).toBeEnabled();
  expect(getByRole('gridcell', { name: '20' })).toBeEnabled();
  expect(getByRole('gridcell', { name: '21' })).toBeDisabled();
  expect(onDateChange).not.toHaveBeenCalled();
});

test('prevents interaction with a disabled picker', () => {
  const { getByRole } = render(<DatePicker aria-label='date' id='date' label='Date' disabled value='2024-02-15' />);
  expect(getByRole('button', { name: /choose date/i })).toBeDisabled();
  expect(within(getByRole('group', { name: 'Date' })).getByRole('spinbutton', { name: 'Year' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
});

test('selects a calendar date in the configured timezone and locale', async () => {
  const user = userEvent.setup();
  const onDateChange = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      locale='fr'
      defaultTimeZone='America/Los_Angeles'
      value='2024-02-15'
      onDateChange={onDateChange}
    />
  );
  await user.click(getByRole('button', { name: /choose date/i }));
  expect(getByRole('grid', { name: 'février 2024' })).toBeInTheDocument();
  await user.click(getByRole('gridcell', { name: '20' }));
  const selected = onDateChange.mock.lastCall?.[0];
  expect(selected.zoneName).toBe('America/Los_Angeles');
  expect(selected.toISO()).toBe('2024-02-20T00:00:00.000-08:00');
});

test('edits the time through the date-time picker in the configured timezone', async () => {
  const user = userEvent.setup();
  const onDateChange = rstest.fn();
  const { getByRole } = render(
    <DatePicker
      aria-label='date'
      id='date'
      label='Date'
      showTime
      placeholder='yyyy-mm-dd hh:mm'
      defaultTimeZone='America/Los_Angeles'
      value='2024-02-15T10:30:00'
      onDateChange={onDateChange}
    />
  );
  const hours = within(getByRole('group', { name: 'Date' })).getByRole('spinbutton', { name: 'Hours' });
  await user.click(hours);
  await user.keyboard('17');
  const selected = onDateChange.mock.lastCall?.[0];
  expect(selected.zoneName).toBe('America/Los_Angeles');
  expect(selected.toISO()).toBe('2024-02-15T17:30:00.000-08:00');
});

test('reports a typed date outside the minimum bound', async () => {
  const user = userEvent.setup();
  const onError = rstest.fn();
  const { getByRole } = render(
    <DatePicker aria-label='date' id='date' label='Date' value='2024-02-15' minDate='2024-02-10' onError={onError} />
  );
  const day = within(getByRole('group', { name: 'Date' })).getByRole('spinbutton', { name: 'Day' });
  await user.click(day);
  await user.keyboard('05');
  expect(onError).toHaveBeenLastCalledWith('minDate', expect.objectContaining({ year: 2024, month: 2, day: 5 }));
});
