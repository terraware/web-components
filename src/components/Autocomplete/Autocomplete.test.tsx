import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Autocomplete from './Autocomplete';

const oak = { label: 'Oak', value: 'oak-id' };
const pine = { label: 'Pine', value: 'pine-id' };
const options = [oak, pine];

test('reports the chosen option object and clearing while displaying the controlled selection', async () => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  const { rerender } = render(
    <Autocomplete id='species' label='Species' onChange={onChange} options={options} selected={oak} />
  );
  const input = screen.getByRole('combobox', { name: 'Species' });
  expect(input).toHaveValue('Oak');

  await user.click(input);
  await user.click(screen.getByRole('option', { name: 'Pine' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(pine);

  rerender(<Autocomplete id='species' label='Species' onChange={onChange} options={options} selected={pine} />);
  expect(input).toHaveValue('Pine');
  await user.click(screen.getByRole('button', { name: 'Clear' }));
  expect(onChange).toHaveBeenLastCalledWith('');
});

test('does not open or change the selected option when disabled', async () => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  render(<Autocomplete disabled onChange={onChange} options={options} selected={oak} />);
  const input = screen.getByRole('combobox');

  await user.click(input);
  await user.keyboard('{ArrowDown}{Enter}');

  expect(input).toBeDisabled();
  expect(input).toHaveValue('Oak');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});
