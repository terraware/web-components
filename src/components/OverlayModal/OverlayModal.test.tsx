import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import OverlayModal from './OverlayModal';

test.each([
  { onEscapeClose: true, onClickOutClose: false },
  { onEscapeClose: false, onClickOutClose: true },
])('honors the close policies (Escape: $onEscapeClose, backdrop: $onClickOutClose)', async (props) => {
  const user = userEvent.setup();
  const onClose = rstest.fn();
  const { container } = render(
    <OverlayModal {...props} open onClose={onClose}>
      <p>Draft details</p>
    </OverlayModal>
  );
  const backdrop = container.querySelector('.overlay-modal-backdrop')!;

  await user.click(screen.getByText('Draft details'));
  expect(onClose).not.toHaveBeenCalled();

  await user.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(props.onEscapeClose ? 1 : 0);
  onClose.mockClear();

  await user.click(backdrop);
  expect(onClose).toHaveBeenCalledTimes(props.onClickOutClose ? 1 : 0);
  onClose.mockClear();

  await user.click(screen.getByRole('button', { name: '' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
