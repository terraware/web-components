import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import TextField from './Textfield';
import TruncatedTextArea from './TruncatedTextArea';

test.each(['text', 'textarea'] as const)('associates the %s field with its label and error', (type) => {
  const { rerender } = render(<TextField id='name' label='Name' type={type} errorText='Name is required' />);
  const field = screen.getByRole('textbox', { name: 'Name' });
  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(field).toHaveAccessibleDescription('Name is required');
  expect(field).not.toHaveAttribute('inputmode');
  expect(field).not.toHaveAttribute('pattern');

  rerender(<TextField id='name' label='Name' type={type} />);
  expect(field).toHaveAttribute('aria-invalid', 'false');
  expect(field).not.toHaveAccessibleDescription();
});

test('exposes disabled fields to assistive technology', () => {
  render(<TextField id='name' label='Name' type='text' disabled />);
  expect(screen.getByRole('textbox', { name: 'Name' })).toBeDisabled();
});

test('exposes the unit and validation message without changing the input value', () => {
  render(
    <TextField
      id='limit'
      label='Stalled after'
      type='text'
      value='7'
      endAdornment='days'
      errorText='Enter a whole number'
      ariaLabel='Processing stalled after'
      numeric
    />
  );

  const field = screen.getByRole('textbox', { name: 'Processing stalled after' });
  expect(field).toHaveValue('7');
  expect(field).toHaveAttribute('inputmode', 'numeric');
  expect(field).toHaveAttribute('pattern', '[0-9]*');
  expect(screen.getByText('days')).toBeVisible();
  expect(field).toHaveAccessibleDescription('Enter a whole number days');
});

test('requests a numeric keyboard for a textarea without adding a pattern', () => {
  render(<TextField id='codes' label='Codes' type='textarea' ariaLabel='Seed codes' numeric />);

  const field = screen.getByRole('textbox', { name: 'Seed codes' });
  expect(field).toHaveAttribute('inputmode', 'numeric');
  expect(field).not.toHaveAttribute('pattern');
});

test('toggles the expanded state using the keyboard', async () => {
  const user = userEvent.setup();
  const height = rstest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
  const previousObserver = global.ResizeObserver;
  global.ResizeObserver = class {
    observe = rstest.fn();
    disconnect = rstest.fn();
    unobserve = rstest.fn();
  };

  try {
    render(
      <TruncatedTextArea truncateConfig={{ maxHeight: 20, showMoreText: 'Show more', showLessText: 'Show less' }}>
        Long text
      </TruncatedTextArea>
    );
    const toggle = screen.getByRole('button', { name: 'Show more', expanded: false });
    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Show less', expanded: true })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Show more', expanded: false })).toHaveFocus();
  } finally {
    height.mockRestore();
    global.ResizeObserver = previousObserver;
  }
});
