import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Textfield from './Textfield';

test.each(['text', 'textarea'] as const)(
  'reports %s edits and clearing, and reflects the parent value and error',
  async (type) => {
    const user = userEvent.setup();
    const onChange = rstest.fn();
    const props = { id: 'notes', label: 'Notes', type, onChange };
    const { rerender } = render(<Textfield {...props} value='Oak' />);
    const input = screen.getByRole('textbox');

    await user.type(input, 's');
    expect(onChange).toHaveBeenLastCalledWith('Oaks');
    expect(input).toHaveValue('Oak');

    rerender(<Textfield {...props} value='Pine' errorText='These notes need more detail' />);
    expect(input).toHaveValue('Pine');
    expect(screen.getByText('These notes need more detail')).toBeVisible();

    await user.clear(input);
    expect(onChange).toHaveBeenLastCalledWith('');
  }
);

test.each(['disabled', 'readonly'] as const)('does not edit or notify when %s', async (mode) => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  render(<Textfield id='notes' label='Notes' type='textarea' value='Oak' onChange={onChange} {...{ [mode]: true }} />);
  const input = screen.getByRole('textbox');

  await user.type(input, 's');

  expect(input).toHaveValue('Oak');
  expect(onChange).not.toHaveBeenCalled();
});
