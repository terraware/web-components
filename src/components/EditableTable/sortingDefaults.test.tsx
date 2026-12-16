import React from 'react';

import { fireEvent, render, screen } from '@testing-library/react';

import EditableTable from '.';
import type { EditableTableColumn } from './types';

test('inherits default sorting permissions while preserving explicit column overrides', () => {
  const columns = [
    { id: 'name', header: 'Name', accessorKey: 'name' as const },
    { id: 'value', header: 'Value', accessorKey: 'value' as const, enableSorting: true },
    { id: 'fixed', header: 'Fixed', accessorKey: 'fixed' as const, enableSorting: false },
  ];
  const data = [{ name: 'Alpha', value: 1, fixed: 'Fixed' }];
  const table = (enabled: boolean) => (
    <EditableTable
      clearAllFiltersLabel='Clear'
      columns={columns}
      data={data}
      tableOptions={{ defaultColumn: { enableSorting: enabled } }}
    />
  );
  const { rerender } = render(table(false));
  expect(screen.queryByRole('button', { name: 'Name' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Value' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Fixed' })).not.toBeInTheDocument();

  rerender(table(true));
  expect(screen.getByRole('button', { name: 'Name' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Value' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Fixed' })).not.toBeInTheDocument();
});

test.each([
  { tableDefault: 'last', columnOverride: undefined },
  { tableDefault: 'first', columnOverride: 'last' },
] as const)('keeps missing values last in both directions with %o', ({ tableDefault, columnOverride }) => {
  const columns: EditableTableColumn<{ name: string; count?: number }>[] = [
    { id: 'name', header: 'Name', accessorKey: 'name' },
    { id: 'count', header: 'Count', accessorKey: 'count', sortUndefined: columnOverride },
  ];

  render(
    <EditableTable
      clearAllFiltersLabel='Clear'
      columns={columns}
      data={[{ name: 'Missing' }, { name: 'Five', count: 5 }, { name: 'One', count: 1 }]}
      tableOptions={{ defaultColumn: { sortUndefined: tableDefault } }}
    />
  );

  const sort = screen.getByRole('button', { name: 'Count' });
  const rowNames = () =>
    screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.firstElementChild?.textContent);
  fireEvent.click(sort);
  expect(rowNames()).toEqual(['One', 'Five', 'Missing']);
  fireEvent.click(sort);
  expect(rowNames()).toEqual(['Five', 'One', 'Missing']);
});
