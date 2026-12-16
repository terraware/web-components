import React, { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PopoverMultiSelect, { PopoverMultiSelectProps } from '.';

const SelectionMenu = ({ onChange }: Pick<PopoverMultiSelectProps, 'onChange'>) => {
  const [anchorElement, setAnchorElement] = useState<HTMLElement | null>(null);

  return (
    <>
      <button onClick={(event) => setAnchorElement(event.currentTarget)}>Select species</button>
      <PopoverMultiSelect
        anchorElement={anchorElement}
        setAnchorElement={setAnchorElement}
        initialSelection={[1]}
        onChange={onChange}
        sections={[
          [
            { label: 'Oak', value: 1 },
            { label: 'Pine', value: 2 },
            { label: 'Maple', value: 3, disabled: true },
          ],
        ]}
      />
    </>
  );
};

test('toggles option IDs without closing the menu and exposes unavailable options as disabled', async () => {
  const user = userEvent.setup();
  const onChange = rstest.fn();
  render(<SelectionMenu onChange={onChange} />);
  const trigger = screen.getByRole('button', { name: 'Select species' });
  rstest.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 100, 20));
  await user.click(trigger);

  await user.click(await screen.findByRole('menuitem', { name: 'Pine' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith([1, 2]);

  await user.click(screen.getByRole('menuitem', { name: 'Oak' }));
  expect(onChange).toHaveBeenNthCalledWith(2, [2]);
  expect(screen.getByRole('menuitem', { name: 'Maple' })).toHaveAttribute('aria-disabled', 'true');
});
