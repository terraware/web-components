import React, { useState } from 'react';

import { ThemeProvider, createTheme } from '@mui/material/styles';
import { act, render, screen } from '@testing-library/react';

import EditableTable, { EditableTableColumn, EditableTableInstance } from '.';
import { EditableTableColumnPinning, getColumnPinPosition, getColumnPinning, setColumnPinning } from '../../index';

type Item = { name: string; count: number };
const columns: EditableTableColumn<Item>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name' },
  { id: 'count', header: 'Count', accessorKey: 'count' },
];

test.each(['ltr', 'rtl'] as const)('keeps headers aligned with physically left-pinned cells in %s', (direction) => {
  render(
    <ThemeProvider theme={createTheme({ direction })}>
      <EditableTable
        clearAllFiltersLabel='Clear'
        columns={columns}
        data={[{ name: 'Oak', count: 4 }]}
        tableOptions={{ initialState: { columnPinning: { left: ['count'] } } }}
      />
    </ThemeProvider>
  );
  expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(
    direction === 'rtl' ? ['Name', 'Count'] : ['Count', 'Name']
  );
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(
    direction === 'rtl' ? ['Oak', '4'] : ['4', 'Oak']
  );
  expect(screen.getByRole('cell', { name: '4' })).toHaveStyle(
    direction === 'rtl' ? { insetInlineEnd: '0px' } : { insetInlineStart: '0px' }
  );
});

test.each([false, true])('round trips public pinning helpers (controlled=%s)', (controlled) => {
  let table: EditableTableInstance<Item>;
  const Example = () => {
    const [pinning, setPinning] = useState<EditableTableColumnPinning>({ left: ['name'], right: [] });
    return (
      <EditableTable
        columns={columns}
        data={[]}
        clearAllFiltersLabel='Clear'
        tableOptions={
          controlled
            ? { state: { columnPinning: pinning }, onColumnPinningChange: setPinning }
            : { initialState: { columnPinning: pinning } }
        }
        renderToolbarInternalActions={({ table: instance }) => {
          table = instance;
          return null;
        }}
      />
    );
  };
  render(<Example />);
  expect(getColumnPinning(table!)).toEqual({ left: ['name'], right: [] });
  expect(getColumnPinPosition(table!.getColumn('name')!)).toBe('left');
  expect(getColumnPinPosition(table!.getColumn('count')!)).toBe(false);

  act(() => setColumnPinning(table!, (previous) => ({ left: previous.right, right: previous.left })));
  expect(getColumnPinning(table!)).toEqual({ left: [], right: ['name'] });
  expect(table!.store.get().columnPinning).toEqual({ start: [], end: ['name'] });
  expect(getColumnPinPosition(table!.getColumn('name')!)).toBe('right');

  act(() => setColumnPinning(table!, { left: ['count'] }));
  expect(getColumnPinning(table!)).toEqual({ left: ['count'], right: [] });
  act(() => setColumnPinning(table!, {}));
  expect(getColumnPinning(table!)).toEqual({ left: [], right: [] });
  expect(getColumnPinPosition(table!.getColumn('count')!)).toBe(false);
});
