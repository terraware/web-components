import React, { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Checkbox from './Checkbox';

test('selects a named checkbox with Space and exposes its checked state', async () => {
  const user = userEvent.setup();
  const Example = () => {
    const [checked, setChecked] = useState(false);
    return <Checkbox id='agree' name='agree' label='Agree' value={checked} onChange={setChecked} />;
  };
  render(<Example />);
  const checkbox = screen.getByRole('checkbox', { name: 'Agree' });
  await user.tab();
  expect(checkbox).toHaveFocus();
  await user.keyboard(' ');
  expect(checkbox).toBeChecked();
  await user.keyboard(' ');
  expect(checkbox).not.toBeChecked();
});

test('skips a disabled checkbox during keyboard navigation', async () => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  render(
    <>
      <Checkbox id='agree' name='agree' label='Agree' disabled onChange={onChange} />
      <button>Next</button>
    </>
  );
  expect(screen.getByRole('checkbox', { name: 'Agree' })).toBeDisabled();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  expect(onChange).not.toHaveBeenCalled();
});
