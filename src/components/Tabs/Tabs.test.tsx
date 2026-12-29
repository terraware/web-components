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

test('navigates tabs with the keyboard while skipping disabled tabs', async () => {
  const user = userEvent.setup();
  render(
    <Tabs
      tabs={[
        { id: 'one', label: 'One', children: 'First' },
        { id: 'two', label: 'Two', children: 'Second', disabled: true },
        { id: 'three', label: 'Three', children: 'Third' },
      ]}
    />
  );
  const first = screen.getByRole('tab', { name: 'One', selected: true });
  const third = screen.getByRole('tab', { name: 'Three', selected: false });
  expect(screen.getByRole('tab', { name: 'Two' })).toBeDisabled();
  first.focus();
  await user.keyboard('{ArrowRight}');
  expect(third).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(third).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tabpanel', { name: 'Three' })).toHaveTextContent('Third');
});

test('calls onChangeTab and follows the activeTab supplied by the parent', async () => {
  const user = userEvent.setup();
  const onChangeTab = rstest.fn();
  const tabs = [
    { id: 'one', label: 'One', children: 'First' },
    { id: 'two', label: 'Two', children: 'Second' },
  ];
  const { rerender } = render(<Tabs tabs={tabs} activeTab='one' onChangeTab={onChangeTab} />);
  await user.click(screen.getByRole('tab', { name: 'Two' }));
  expect(onChangeTab).toHaveBeenCalledWith('two');
  expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-selected', 'true');
  rerender(<Tabs tabs={tabs} activeTab='two' onChangeTab={onChangeTab} />);
  expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('tabpanel', { name: 'Two' })).toHaveTextContent('Second');
});
