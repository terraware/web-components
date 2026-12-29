import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import NavItem from './NavItem';
import SubNavbar from './SubNavbar';

test('opens and closes child navigation and reports each change', async () => {
  const user = userEvent.setup();
  const onClick = rstest.fn();
  render(
    <NavItem label='Projects' onClick={onClick}>
      <SubNavbar>
        <NavItem label='Overview' />
      </SubNavbar>
    </NavItem>
  );
  expect(screen.queryByRole('button', { name: 'Overview' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Projects' }));
  expect(onClick).toHaveBeenLastCalledWith(true);
  expect(screen.getByRole('button', { name: 'Overview' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Projects' }));
  expect(onClick).toHaveBeenLastCalledWith(false);
  expect(screen.queryByRole('button', { name: 'Overview' })).not.toBeInTheDocument();
});

test('opens the parent of a selected item and ignores disabled activation', async () => {
  const user = userEvent.setup();
  const onClick = rstest.fn();
  render(
    <NavItem label='Projects'>
      <SubNavbar>
        <NavItem label='Overview' selected disabled onClick={onClick} />
      </SubNavbar>
    </NavItem>
  );
  const selected = screen.getByRole('button', { name: 'Overview' });
  expect(selected.parentElement).toHaveClass('nav-item--selected');
  await user.click(selected);
  expect(onClick).not.toHaveBeenCalled();
});
