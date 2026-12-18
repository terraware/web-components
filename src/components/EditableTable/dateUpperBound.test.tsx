import { fireEvent, render, screen, within } from '@testing-library/react';

import EditableTable from '.';

const renderUpperBound = (max: string) =>
  render(
    <EditableTable
      clearAllFiltersLabel='Clear'
      enableColumnFilters
      showColumnFilters
      columns={[
        { id: 'name', header: 'Name', accessorKey: 'name' },
        { id: 'date', header: 'Date', accessorKey: 'date', filterVariant: 'date-range' },
      ]}
      data={[
        { name: 'Start', date: '2025-01-02T00:00:00Z' },
        { name: 'Noon', date: '2025-01-02T12:00:00Z' },
        { name: 'Late', date: '2025-01-02T23:59:59.999Z' },
        { name: 'Next', date: '2025-01-03T00:00:00Z' },
        { name: 'Undated', date: '' },
      ]}
      tableOptions={{ initialState: { columnFilters: [{ id: 'date', value: [undefined, max] }] } }}
    />
  );

test.each(['2025-01-02', '2025-01-02T12:00:00Z'])('applies the date upper bound %s precisely', (max) => {
  renderUpperBound(max);
  const maxField = screen.getByRole('group', { name: 'Filter: Date Max' });
  expect(within(maxField).getByRole('spinbutton', { name: 'Month' })).toHaveTextContent('01');
  expect(within(maxField).getByRole('spinbutton', { name: 'Day' })).toHaveTextContent('02');
  expect(within(maxField).getByRole('spinbutton', { name: 'Year' })).toHaveTextContent('2025');
  expect(screen.getByText('Start')).toBeInTheDocument();
  expect(screen.getByText('Noon')).toBeInTheDocument();
  if (max === '2025-01-02') {
    expect(screen.getByText('Late')).toBeInTheDocument();
  } else {
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
  }
  expect(screen.queryByText('Next')).not.toBeInTheDocument();
  expect(screen.queryByText('Undated')).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Clear filter: Date Max'));
  expect(screen.getByText('Undated')).toBeInTheDocument();
});

test('restores a precise saved upper bound when the mobile calendar is cancelled', () => {
  // eslint-disable-next-line @typescript-eslint/unbound-method -- Save the original for restoration, not invocation.
  const matchMedia = window.matchMedia;
  window.matchMedia = (media) => ({
    matches: false,
    media,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => true,
  });
  try {
    renderUpperBound('2025-01-02T12:00:00Z');
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Choose date, selected date is Jan 2/ }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByRole('gridcell', { name: '3' }));
    expect(screen.getByText('Late')).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Noon')).toBeInTheDocument();
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
  } finally {
    window.matchMedia = matchMedia;
  }
});
