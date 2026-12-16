import React from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import Tabs from '.';

test('links tabs to their panels and unmounts the previously selected content', async () => {
  const user = userEvent.setup();
  render(
    <Tabs
      tabs={[
        { id: 'one', label: 'One', children: 'First content' },
        { id: 'two', label: 'Two', children: 'Second content' },
      ]}
    />
  );

  const firstTab = screen.getByRole('tab', { name: 'One' });
  const firstPanel = screen.getByRole('tabpanel', { name: 'One' });
  const secondTab = screen.getByRole('tab', { name: 'Two' });
  expect(firstTab).toHaveAttribute('aria-controls', firstPanel.id);
  expect(screen.queryByText('Second content')).not.toBeInTheDocument();

  await user.click(secondTab);

  const secondPanel = screen.getByRole('tabpanel', { name: 'Two' });
  expect(secondTab).toHaveAttribute('aria-controls', secondPanel.id);
  expect(secondPanel).toHaveTextContent('Second content');
  expect(firstPanel).toHaveAttribute('hidden');
  expect(screen.queryByText('First content')).not.toBeInTheDocument();
});
