import React from 'react';

import { render, screen, within } from '@testing-library/react';
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event';

import Confirm from '.';

test('blocks disabled confirmation and keeps confirm and cancel callbacks separate', async () => {
  const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never });
  const onClose = rstest.fn();
  const onConfirm = rstest.fn();
  const props = {
    title: 'Remove draft?',
    message: 'This action cannot be undone.',
    closeButtonText: 'Cancel',
    confirmButtonText: 'Remove',
    onClose,
    onConfirm,
  };
  const { rerender } = render(<Confirm {...props} confirmButtonDisabled />);
  const dialog = within(screen.getByRole('dialog', { name: 'Remove draft?' }));
  const confirm = dialog.getByRole('button', { name: 'Remove' });

  expect(confirm).toBeDisabled();
  await user.click(confirm);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();

  await user.click(dialog.getByRole('button', { name: 'Cancel' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();

  rerender(<Confirm {...props} />);
  await user.click(confirm);
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
});
