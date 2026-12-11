import React from 'react';

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PopoverMenu from '.';

test('dismisses without applying an action on Escape and restores focus to the trigger', async () => {
  const user = userEvent.setup();
  const onClick = rstest.fn();
  const edit = { label: 'Edit record', value: 'edit' };
  const addNote = { label: 'Add note', value: 'add-note', onClick: rstest.fn() };
  render(<PopoverMenu anchor='Record actions' menuSections={[[edit, addNote]]} onClick={onClick} />);
  const trigger = screen.getByRole('button', { name: 'Record actions' });
  rstest.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 100, 20));

  await user.click(trigger);
  expect(await screen.findByRole('menu')).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
  expect(onClick).not.toHaveBeenCalled();
  expect(addNote.onClick).not.toHaveBeenCalled();

  await user.click(trigger);
  const menu = await screen.findByRole('menu');
  await user.click(within(menu).getByRole('menuitem', { name: 'Add note' }));
  expect(onClick).toHaveBeenCalledExactlyOnceWith(addNote);
  expect(addNote.onClick).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  expect(trigger).toHaveFocus();
});
