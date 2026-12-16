import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Select from './Select';

const options = ['Oak', 'Pine'];

test('reports the chosen option and reflects external changes and validation', async () => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  const { rerender } = render(<Select options={options} selectedValue='Oak' onChange={onChange} />);
  const input = screen.getByRole('textbox');

  await user.click(input);
  await user.click(screen.getByText('Pine'));
  expect(onChange).toHaveBeenCalledExactlyOnceWith('Pine');
  expect(input).toHaveValue('Oak');

  rerender(<Select options={options} selectedValue='Pine' onChange={onChange} errorText='Select a native species' />);
  expect(input).toHaveValue('Pine');
  expect(screen.getByText('Select a native species')).toBeVisible();
});

test('reports clearing an editable select but refuses typing and selection when read-only', async () => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  const props = { editable: true, options, selectedValue: 'Oak', onChange };
  const { rerender } = render(<Select {...props} />);
  const input = screen.getByRole('textbox');

  await user.clear(input);
  expect(onChange).toHaveBeenCalledExactlyOnceWith('');

  rerender(<Select {...props} readonly />);
  onChange.mockClear();
  await user.type(input, 's', { skipClick: true });
  await user.click(screen.getByText('Pine'));

  expect(input).toHaveValue('Oak');
  expect(onChange).not.toHaveBeenCalled();
});
