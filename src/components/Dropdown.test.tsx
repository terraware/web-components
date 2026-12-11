import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Dropdown from './Dropdown';

const options = [
  { label: 'Oak', value: 'oak-id' },
  { label: 'Pine', value: 'pine-id' },
];

test.each([false, true])('reports the selected ID rather than its label (autocomplete: %s)', async (autocomplete) => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  const props = { options, onChange, autocomplete };
  const { rerender } = render(<Dropdown {...props} selectedValue='oak-id' />);
  const input = screen.getByRole(autocomplete ? 'combobox' : 'textbox');
  expect(input).toHaveValue('Oak');

  await user.click(input);
  await user.click(autocomplete ? screen.getByRole('option', { name: 'Pine' }) : screen.getByText('Pine'));

  expect(onChange).toHaveBeenCalledExactlyOnceWith('pine-id');
  rerender(<Dropdown {...props} selectedValue='pine-id' />);
  expect(input).toHaveValue('Pine');
});
