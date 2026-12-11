import React, { useState } from 'react';

import { ThemeProvider } from '@mui/material';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import EnhancedTable, { Props } from '.';
import theme from '../../theme';
import { TableColumnType } from './types';

const rows = [{ name: 'Pine' }, { name: 'Cedar' }, { name: 'Alder' }];
type Species = (typeof rows)[number];
const columns: TableColumnType[] = [{ key: 'name', name: 'Name', type: 'string' }];
const props: Props<Species> = {
  booleanFalseText: 'No',
  booleanTrueText: 'Yes',
  editText: 'Edit',
  orderBy: 'name',
  columns,
  rows,
  renderPaginationText: (from, to, total) => `${from}–${to} of ${total}`,
};

const visibleSpecies = () => screen.getAllByRole('cell').map((cell) => cell.textContent);

test('sorts the full table before choosing the rows for each page', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider theme={theme}>
      <EnhancedTable {...props} maxItemsPerPage={2} />
    </ThemeProvider>
  );
  expect(visibleSpecies()).toEqual(['Alder', 'Cedar']);

  await user.click(within(screen.getByRole('columnheader', { name: 'Name' })).getByRole('button'));
  expect(visibleSpecies()).toEqual(['Pine', 'Cedar']);
  expect(screen.getByText('1–2 of 3')).toBeVisible();

  await user.click(screen.getByRole('button', { name: 'Go to page 2' }));
  expect(visibleSpecies()).toEqual(['Alder']);
  expect(screen.getByText('3–3 of 3')).toBeVisible();
});

const SelectableTable = () => {
  const [selectedRows, setSelectedRows] = useState<Species[]>([]);

  return (
    <ThemeProvider theme={theme}>
      <EnhancedTable
        {...props}
        maxItemsPerPage={1}
        showCheckbox
        selectedRows={selectedRows}
        setSelectedRows={setSelectedRows}
      />
    </ThemeProvider>
  );
};

const checkboxFor = (name: string) => within(screen.getByRole('row', { name })).getByRole('checkbox');

test('keeps each selected row checked on its own page', async () => {
  const user = userEvent.setup();
  render(<SelectableTable />);
  await user.click(checkboxFor('Alder'));
  expect(checkboxFor('Alder')).toBeChecked();

  await user.click(screen.getByRole('button', { name: 'Go to page 2' }));
  expect(checkboxFor('Cedar')).not.toBeChecked();
  await user.click(checkboxFor('Cedar'));
  expect(checkboxFor('Cedar')).toBeChecked();

  await user.click(screen.getByRole('button', { name: 'Go to page 1' }));
  expect(checkboxFor('Alder')).toBeChecked();
  await user.click(checkboxFor('Alder'));
  expect(checkboxFor('Alder')).not.toBeChecked();

  await user.click(screen.getByRole('button', { name: 'Go to page 2' }));
  expect(checkboxFor('Cedar')).toBeChecked();
});
