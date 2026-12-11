import React, { StrictMode, useState } from 'react';

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import EditableTableV2, { EditableTableColumnPinningV2, EditableTableColumnV2, EditableTableInstanceV2 } from '.';
import {
  WithColumnDragging,
  WithCustomToolbarOrder,
  WithMrtProps,
  WithTopToolbar,
} from '../../stories/EditableTableV2.stories';
import { getStrings } from '../../strings';
import { EditableTableToolbarContext, isMrtTable } from '../EditableTable/tableSettings';
import { EditableTableToggleDensePaddingButtonV2 } from './ToolbarButtons';

type Item = { id: string; name: string; count: number };

const data: Item[] = [
  { id: 'a', name: 'Zebra', count: 3 },
  { id: 'b', name: 'Acacia', count: 1 },
];
const columns: EditableTableColumnV2<Item>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name', filterVariant: 'text' },
  { id: 'count', header: 'Count', accessorKey: 'count', enableEditing: false },
];
const rowNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

const positionManagerRows = () => {
  within(screen.getByRole('menu'))
    .getAllByRole('menuitem')
    .forEach((row, index) => {
      row.getBoundingClientRect = () => new DOMRect(0, index * 50, 300, 50);
    });
};

test('uses controlled selection and does not activate the row when selecting it', async () => {
  const user = userEvent.setup();
  let opened = false;
  const Table = () => {
    const [rowSelection, onRowSelectionChange] = useState({ b: false } as Record<string, boolean>);
    return (
      <EditableTableV2
        clearAllFiltersLabel='Clear'
        columns={columns}
        data={data}
        onRowClick={() => {
          opened = true;
        }}
        tableOptions={{
          enableRowSelection: (row) => row.original.id === 'a',
          getRowId: (item) => item.id,
          state: { rowSelection },
          onRowSelectionChange,
        }}
      />
    );
  };
  render(<Table />);
  const [eligible, ineligible] = screen.getAllByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW });
  expect(ineligible).toBeDisabled();
  expect(ineligible).not.toBeChecked();
  expect(eligible.closest('tr')).toHaveAttribute('aria-selected', 'false');
  await user.click(eligible);
  expect(eligible).toBeChecked();
  expect(eligible.closest('tr')).toHaveAttribute('aria-selected', 'true');
  expect(ineligible.closest('tr')).not.toHaveAttribute('aria-selected');
  expect(opened).toBe(false);
});

test('selects only the current page and retains selections on other pages', async () => {
  const user = userEvent.setup();
  const strings = getStrings();
  render(
    <EditableTableV2
      columns={columns}
      data={[...data, { id: 'c', name: 'Cedar', count: 2 }, { id: 'd', name: 'Oak', count: 4 }]}
      clearAllFiltersLabel='Clear'
      tableOptions={{
        getRowId: (item) => item.id,
        enableRowSelection: (row) => row.original.id !== 'd',
        initialState: { pagination: { pageIndex: 0, pageSize: 2 } },
      }}
    />
  );
  const selectAll = screen.getByRole('checkbox', { name: strings.TABLE_SELECT_ALL_ROWS });
  const rowCheckbox = (name: string) =>
    within(screen.getByText(name).closest('tr')!).getByRole('checkbox', { name: strings.TABLE_SELECT_ROW });
  await user.click(rowCheckbox('Zebra'));
  expect(selectAll).toBePartiallyChecked();
  await user.click(selectAll);
  expect(rowCheckbox('Acacia')).toBeChecked();
  await user.click(screen.getByLabelText(strings.NEXT_PAGE));
  expect(rowCheckbox('Cedar')).not.toBeChecked();
  await user.click(selectAll);
  expect(rowCheckbox('Cedar')).toBeChecked();
  expect(rowCheckbox('Oak')).toBeDisabled();
  expect(rowCheckbox('Oak')).not.toBeChecked();
  await user.click(selectAll);
  expect(rowCheckbox('Cedar')).not.toBeChecked();
  await user.click(screen.getByLabelText(strings.PREVIOUS_PAGE));
  expect(selectAll).toBeChecked();
  await user.click(rowCheckbox('Zebra'));
  await user.click(rowCheckbox('Zebra'));
  await user.click(selectAll);
  expect(rowCheckbox('Zebra')).not.toBeChecked();
  expect(rowCheckbox('Acacia')).not.toBeChecked();
  await user.keyboard('{Shift>}');
  await user.click(rowCheckbox('Acacia'));
  await user.keyboard('{/Shift}');
  expect(rowCheckbox('Zebra')).not.toBeChecked();
  expect(rowCheckbox('Acacia')).toBeChecked();
});

test.each([
  { manualPagination: false, expected: '1 of 2' },
  { manualPagination: true, rowCount: 10, expected: '3 of 10' },
  { manualPagination: true, pageCount: 5, expected: '3 row(s) selected' },
])('counts selection in the banner: %j', async ({ manualPagination, rowCount, pageCount, expected }) => {
  const user = userEvent.setup();
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableGlobalFilter
      renderTopToolbarCustomActions={() => <button>Export</button>}
      tableOptions={{
        enableRowSelection: true,
        getRowId: (item) => item.id,
        manualPagination,
        initialState: { rowSelection: { a: true, b: true, unloaded: true }, globalFilter: 'Acacia' },
        rowCount,
        pageCount,
      }}
      renderToolbarAlertBannerContent={({ selectedAlert }) => (
        <div>
          {selectedAlert}
          <button>Archive</button>
        </div>
      )}
    />
  );
  const banner = screen.getByRole('alert');
  expect(banner).toHaveTextContent(expected);
  expect(banner.compareDocumentPosition(screen.getByRole('button', { name: 'Export' }))).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING
  );
  expect(screen.getByRole('button', { name: 'Archive' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: getStrings().CLEAR_SELECTION }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: getStrings().TABLE_SELECT_ROW })).not.toBeChecked();
});

test.each(['left', 'right'] as const)(
  'moves columns within the %s pin group without crossing its boundaries',
  async (side) => {
    const user = userEvent.setup();
    render(
      <EditableTableV2
        columns={[...columns, { id: 'id', header: 'ID', accessorKey: 'id' }]}
        data={data}
        clearAllFiltersLabel='Clear'
        enableColumnOrdering
        showColumnsButton
        tableOptions={{ initialState: { columnPinning: { [side]: ['count', 'name'] } } }}
      />
    );
    const expectOrder = (pinned: string[]) => {
      expect(screen.getAllByRole('columnheader', { hidden: true }).map((header) => header.textContent)).toEqual(
        side === 'left' ? [...pinned, 'ID'] : ['ID', ...pinned]
      );
    };
    const dragColumn = async (column: string, id: string, direction: string, targetId: string) => {
      within(screen.getByRole('menu')).getByLabelText(`Drag column: ${column}`).focus();
      await user.keyboard('[Space]');
      await screen.findByText(`Draggable item ${id} was moved over droppable area ${id}.`);
      await user.keyboard(direction);
      await screen.findByText(`Draggable item ${id} was moved over droppable area ${targetId}.`);
      await user.keyboard('[Space]');
      await act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
    };
    expectOrder(['Count', 'Name']);
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    positionManagerRows();
    await dragColumn('Count', 'count', '[ArrowDown]', 'name');
    expectOrder(['Name', 'Count']);
    positionManagerRows();
    await dragColumn('ID', 'id', side === 'left' ? '[ArrowUp]' : '[ArrowDown]', side === 'left' ? 'count' : 'name');
    expectOrder(['Name', 'Count']);
    await dragColumn('Count', 'count', '[ArrowUp]', 'name');
    expectOrder(['Count', 'Name']);
  }
);

test.each(['left', 'right'] as const)(
  'places custom toolbar actions and the %s search in MRT order',
  (positionGlobalFilter) => {
    const custom = rs.fn(({ table }) => <button>Rows: {table.getRowModel().rows.length}</button>);
    render(
      <EditableTableV2
        columns={columns}
        data={data}
        clearAllFiltersLabel='Clear'
        enableGlobalFilter
        positionGlobalFilter={positionGlobalFilter}
        renderTopToolbarCustomActions={custom}
        renderToolbarInternalActions={() => <button>Internal</button>}
      />
    );
    const search = screen.getByRole('textbox', { name: 'Search' });
    const actions = screen.getByRole('button', { name: 'Rows: 2' });
    expect(!!(search.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(
      positionGlobalFilter === 'left'
    );
    expect(
      actions.compareDocumentPosition(screen.getByRole('button', { name: 'Internal' })) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(custom).toHaveBeenCalled();
  }
);

test('removes only the per-column show-all action and avoids a trailing divider', () => {
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableShowAllColumnsMenuItem={false}
      showColumnsButton
    />
  );
  fireEvent.click(screen.getByLabelText('Column actions: Name'));
  expect(screen.queryByText('Show all columns')).not.toBeInTheDocument();
  const items = within(screen.getByRole('menu')).getAllByRole('menuitem');
  expect(items.at(-1)).not.toHaveClass('MuiMenuItem-divider');
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  fireEvent.click(screen.getByLabelText('Columns'));
  expect(screen.getByRole('button', { name: 'Show all' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Hide all' })).toBeInTheDocument();
});

test.each([false, true])('merges cell props and preserves table interactions (function form: %s)', (functionForm) => {
  const headRef = React.createRef<HTMLTableCellElement>();
  const callbackRef = rs.fn((node: HTMLTableCellElement | null) => {
    headRef.current = node;
  });
  const onClick = rs.fn();
  const onDoubleClick = rs.fn();
  const onKeyDown = rs.fn();
  const onRowClick = rs.fn();
  const headProps = {
    id: 'consumer-head-id',
    title: 'Custom head',
    sx: { padding: '3px' },
    onClick,
    ref: functionForm ? callbackRef : headRef,
  };
  const bodyProps = { title: 'Custom body', sx: [{ padding: '5px' }], onClick, onDoubleClick, onKeyDown };
  const head = rs.fn(({ column, table }) => {
    expect(table.getColumn(column.id)).toBe(column);
    return headProps;
  });
  const body = rs.fn(({ cell, column, row, table }) => {
    expect(cell.column).toBe(column);
    expect(cell.row).toBe(row);
    expect(table.getRowModel().rows).toContain(row);
    return bodyProps;
  });
  const view = render(
    <EditableTableV2
      columns={[{ ...columns[0], editConfig: { onSave: rs.fn() } }, columns[1]]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableEditing
      enableColumnPinning
      onRowClick={onRowClick}
      muiTableHeadCellProps={functionForm ? head : headProps}
      muiTableBodyCellProps={functionForm ? body : bodyProps}
      tableOptions={{ initialState: { columnPinning: { left: ['name'], right: [] } } }}
    />
  );
  const headers = screen.getAllByRole('columnheader');
  expect(headRef.current).toBe(headers[1]);
  if (functionForm) {
    expect(callbackRef).toHaveBeenCalledWith(headers[0]);
    expect(callbackRef).toHaveBeenCalledWith(headers[1]);
  }
  expect(headers[0]).toHaveAttribute('id', 'consumer-head-id');
  expect(headers[0]).toHaveAttribute('data-pinned', 'true');
  expect(headers[1]).not.toHaveAttribute('data-pinned');
  expect(headers[0].querySelector('.Mui-TableHeadCell-Content-Wrapper')).toHaveTextContent('Name');
  expect(headers[0]).toHaveStyle({ padding: '3px' });
  fireEvent.click(within(headers[0]).getByRole('button', { name: 'Name' }));
  expect(onClick).toHaveBeenCalled();
  expect(rowNames()).toEqual(['Acacia', 'Zebra']);
  let cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell');
  expect(cells[0]).toHaveAttribute('data-pinned', 'true');
  expect(cells[0]).toHaveAttribute('title', 'Custom body');
  expect(cells[0]).toHaveStyle({ padding: '5px' });
  fireEvent.click(cells[1]);
  expect(onRowClick).toHaveBeenCalledTimes(1);
  fireEvent.click(cells[0]);
  expect(onRowClick).toHaveBeenCalledTimes(1);
  fireEvent.doubleClick(cells[0]);
  expect(onDoubleClick).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Escape' });
  cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell');
  fireEvent.keyDown(cells[0], { key: 'F2' });
  expect(onKeyDown).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument();
  if (functionForm) {
    expect(head).toHaveBeenCalled();
    expect(body).toHaveBeenCalled();
  } else {
    expect(head).not.toHaveBeenCalled();
    expect(body).not.toHaveBeenCalled();
  }
  view.unmount();
  expect(headRef.current).toBeNull();
});

test.each([
  { enableColumnDragging: false, enableColumnOrdering: false, handles: 0 },
  { enableColumnDragging: true, enableColumnOrdering: false, handles: 2 },
  { enableColumnDragging: false, enableColumnOrdering: true, handles: 2 },
  { enableColumnDragging: false, enableColumnOrdering: true, enableHeaderColumnDragging: false, handles: 0 },
])('gates header and manager dragging: %j', (props) => {
  render(<EditableTableV2 columns={columns} data={[]} clearAllFiltersLabel='Clear' showColumnsButton {...props} />);
  expect(screen.queryAllByLabelText(/^Drag column:/)).toHaveLength(props.handles);
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  expect(within(screen.getByRole('menu')).queryAllByLabelText(/^Drag column:/)).toHaveLength(
    props.enableColumnOrdering ? 2 : 0
  );
});

test.each([
  { start: [], reordered: true, controlled: false, cancel: false },
  { start: ['name', 'count'], reordered: true, controlled: false, cancel: false },
  { start: ['name'], reordered: false, controlled: false, cancel: false },
  { start: [], reordered: false, controlled: true, cancel: false },
  { start: [], reordered: false, controlled: false, cancel: true },
])('handles keyboard column drops: %j', async ({ start, reordered, controlled, cancel }) => {
  const user = userEvent.setup();
  const onColumnOrderChange = rs.fn((updater: string[] | ((previous: string[]) => string[])) =>
    typeof updater === 'function' ? updater(['name', 'count']) : updater
  );
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableColumnDragging
      enableColumnPinning
      tableOptions={{
        initialState: { columnPinning: { left: start, right: [] } },
        ...(controlled && { state: { columnOrder: ['name', 'count'] }, onColumnOrderChange }),
      }}
    />
  );
  const headers = screen.getAllByRole('columnheader');
  headers.forEach((header, index) => {
    header.getBoundingClientRect = () => ({
      x: index * 200,
      y: 0,
      left: index * 200,
      right: (index + 1) * 200,
      top: 0,
      bottom: 50,
      width: 200,
      height: 50,
      toJSON: () => ({}),
    });
  });
  screen.getByLabelText('Drag column: Name').focus();
  await user.keyboard('[Space]');
  expect(screen.getByTestId('column-drag-overlay')).toHaveTextContent('Name');
  expect(headers[0]).toHaveStyle({ borderLeft: '1px dashed #9e9e9e', borderTop: '1px dashed #9e9e9e' });
  const bodyRows = screen.getAllByRole('row').slice(1);
  bodyRows.forEach((row, index) => {
    const cell = within(row).getAllByRole('cell')[0];
    expect(cell).toHaveStyle({ borderLeft: '1px dashed #9e9e9e', borderRight: '1px dashed #9e9e9e' });
    expect(getComputedStyle(cell).borderBottomStyle).toBe(index === bodyRows.length - 1 ? 'dashed' : 'none');
    expect(getComputedStyle(cell).transform).not.toMatch(/translate/);
  });
  await user.keyboard('[ArrowRight]');
  await user.keyboard(cancel ? '[Escape]' : '[Space]');
  expect(screen.queryByTestId('column-drag-overlay')).not.toBeInTheDocument();
  screen.getAllByRole('cell').forEach((cell) => expect(getComputedStyle(cell).borderLeftStyle).not.toBe('dashed'));
  await waitFor(() => expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent(reordered ? 'Count' : 'Name'));
  expect(within(screen.getAllByRole('row')[1]).getAllByRole('cell')[0]).toHaveTextContent(reordered ? '3' : 'Zebra');
  if (controlled) {
    expect(onColumnOrderChange.mock.results[0].value).toEqual(['count', 'name']);
  }
});

test('keeps the first data column in place when dragged toward the selection column', async () => {
  const user = userEvent.setup();
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableColumnDragging
      tableOptions={{
        enableRowSelection: true,
        initialState: { columnOrder: ['name', 'count'] },
      }}
    />
  );
  screen.getAllByRole('columnheader').forEach((header, index) => {
    header.getBoundingClientRect = () => new DOMRect(index * 200, 0, 200, 50);
  });
  screen.getByLabelText('Drag column: Name').focus();
  await user.keyboard('[Space][ArrowLeft][Space]');
  expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('Name');
});

test('uses switches and bulk visibility controls while respecting non-hideable columns', () => {
  render(
    <EditableTableV2
      columns={[{ ...columns[0], enableHiding: false }, columns[1], { id: 'id', header: '', accessorKey: 'id' }]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableColumnActions
      showColumnsButton
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  expect(screen.getAllByRole('switch')).toHaveLength(2);
  expect(screen.getByRole('switch', { name: 'Name' })).toBeDisabled();
  expect(screen.getByRole('switch', { name: 'Count' }).closest('.MuiSwitch-root')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Show all' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Hide all' }));
  expect(screen.getByRole('switch', { name: 'Name' })).toBeChecked();
  expect(screen.getByRole('switch', { name: 'Count' })).not.toBeChecked();
  expect(screen.getAllByRole('columnheader', { hidden: true })).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Hide all' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
  expect(screen.getByRole('switch', { name: 'Count' })).toBeChecked();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Column actions:' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Hide\s+column/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  expect(screen.getByRole('button', { name: 'Show all' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
  expect(screen.getAllByRole('columnheader', { hidden: true })).toHaveLength(3);
});

test('can hide and restore all columns from the toolbar manager', () => {
  render(<EditableTableV2 columns={columns} data={data} clearAllFiltersLabel='Clear' showColumnsButton />);
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  fireEvent.click(screen.getByRole('button', { name: 'Hide all' }));
  expect(screen.queryByRole('columnheader', { hidden: true })).not.toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
  expect(screen.getAllByRole('columnheader', { hidden: true })).toHaveLength(2);
});

test('keeps the default internal toolbar button order', () => {
  const view = render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableGlobalFilter
      enableColumnFilters
      showGlobalFilterButton
      showColumnFiltersButton
      showColumnsButton
      showDensityButton
      showFullScreenButton
    />
  );
  const toolbar = within(view.container.querySelector('.MuiToolbar-root')!);
  expect(toolbar.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
    'Clear search',
    'Show/Hide search',
    'Show/Hide filters',
    'Columns',
    'Toggle density',
    'Toggle full screen',
  ]);
});

test.each([false, true])('custom internal actions replace defaults and preserve clear-all (empty: %s)', (empty) => {
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableGlobalFilter
      enableColumnFilters
      showGlobalFilterButton
      showColumnFiltersButton
      showColumnsButton
      showDensityButton
      showFullScreenButton
      tableOptions={{ initialState: { globalFilter: 'Zebra' } }}
      renderToolbarInternalActions={() => (empty ? null : <button>Only mine</button>)}
    />
  );
  for (const name of ['Show/Hide search', 'Show/Hide filters', 'Columns', 'Toggle density', 'Toggle full screen']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  }
  expect(!!screen.queryByRole('button', { name: 'Only mine' })).toBe(!empty);
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(rowNames()).toEqual(['Zebra', 'Acacia']);
});

test('keeps a column visible when custom actions replace the columns button', () => {
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      showColumnsButton
      renderToolbarInternalActions={() => <button>Only mine</button>}
    />
  );
  expect(screen.getByRole('button', { name: 'Only mine' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Columns' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Column actions: Name'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Hide Name column' }));
  expect(screen.getAllByRole('columnheader', { hidden: true })).toHaveLength(1);
  fireEvent.click(screen.getByLabelText('Column actions: Count'));
  const hideLastColumn = screen.getByRole('menuitem', { name: 'Hide Count column' });
  expect(hideLastColumn).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Show all columns' }));
  expect(screen.getAllByRole('columnheader', { hidden: true })).toHaveLength(2);
});

test('composes exported toolbar buttons in consumer order and drives shared table state', async () => {
  const view = render(<WithCustomToolbarOrder />);
  const wrapper = view.container.firstElementChild!;
  const toolbar = within(view.container.querySelector('.MuiToolbar-root')!);
  expect(
    toolbar.getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent)
  ).toEqual([
    'Clear search',
    'Show/Hide filters',
    'Reset filters',
    'Columns',
    'Toggle density',
    'Toggle full screen',
    'Show/Hide search',
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide search' }));
  await waitFor(() => expect(screen.queryByLabelText('Search')).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide search' }));
  expect(screen.getByLabelText('Search')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
  fireEvent.change(screen.getByLabelText('Filter: Name'), { target: { value: 'Carlos' } });
  expect(rowNames()).toEqual(['Carlos_3']);
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(rowNames()).toHaveLength(5);
  fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Occupation' }));
  expect(screen.queryByRole('columnheader', { name: /Occupation/, hidden: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('switch', { name: 'Name' }));
  expect(screen.queryByRole('columnheader', { hidden: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
  const cell = screen.getByText('Carlos_3').closest('td')!;
  for (const padding of ['4px', '24px', '16px']) {
    fireEvent.click(screen.getByRole('button', { name: 'Toggle density' }));
    expect(getComputedStyle(cell).paddingTop).toBe(padding);
  }
  fireEvent.click(screen.getByRole('button', { name: 'Toggle full screen' }));
  expect(getComputedStyle(wrapper).position).toBe('fixed');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(getComputedStyle(wrapper).position).not.toBe('fixed');
});

test('custom density control cycles all padding sizes without the default-button flag', () => {
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      muiTableBodyCellProps={{ sx: { py: '12px' } }}
      renderToolbarInternalActions={({ table }) =>
        !isMrtTable(table) && <EditableTableToggleDensePaddingButtonV2 table={table} />
      }
    />
  );
  const cell = screen.getByText('Zebra');
  expect(getComputedStyle(cell).paddingTop).toBe('12px');
  for (const padding of ['4px', '24px', '16px']) {
    fireEvent.click(screen.getByRole('button', { name: 'Toggle density' }));
    expect(getComputedStyle(cell).paddingTop).toBe(padding);
  }
});

test('opens and focuses a controlled column filter from the column menu', async () => {
  const ControlledTable = () => {
    const [showColumnFilters, setShowColumnFilters] = useState(false);
    const [showGlobalFilter, setShowGlobalFilter] = useState(false);
    return (
      <EditableTableV2
        columns={columns}
        data={data}
        clearAllFiltersLabel='Clear'
        enableColumnFilters
        enableFilterByColumnMenuItem
        enableGlobalFilter
        showColumnFilters={showColumnFilters}
        onShowColumnFiltersChange={setShowColumnFilters}
        showGlobalFilter={showGlobalFilter}
        onShowGlobalFilterChange={setShowGlobalFilter}
        showGlobalFilterButton
      />
    );
  };
  render(<ControlledTable />);
  expect(screen.queryByRole('textbox', { name: 'Search' })).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Filter: Name' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide search' }));
  expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Column actions: Name'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Filter by Name' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Filter: Name' })).toHaveFocus());
});

test.each([false, true])('keeps scroll locked until the last fullscreen table exits (reverse: %s)', (reverse) => {
  const overflow = document.body.style.overflow;
  document.body.style.overflow = 'scroll';
  const table = (
    <StrictMode>
      <EditableTableV2 columns={columns} data={data} clearAllFiltersLabel='Clear' showFullScreenButton />
    </StrictMode>
  );
  const first = render(table);
  const second = render(table);
  const toggle = (view: typeof first) =>
    fireEvent.click(within(view.container).getByRole('button', { name: 'Toggle full screen' }));
  try {
    toggle(first);
    toggle(second);
    expect(document.body.style.overflow).toBe('hidden');
    const [earlier, later] = reverse ? [second, first] : [first, second];
    earlier.unmount();
    expect(document.body.style.overflow).toBe('hidden');
    toggle(later);
    expect(document.body.style.overflow).toBe('scroll');
  } finally {
    first.unmount();
    second.unmount();
    document.body.style.overflow = overflow;
  }
});

test('toggles search, column filters, density, and fullscreen in the full V2 toolbar story', async () => {
  const view = render(<WithTopToolbar />);
  const wrapper = view.container.firstElementChild!;
  expect(getComputedStyle(wrapper).padding).toBe('16px');
  expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  const searchToggle = screen.getByRole('button', { name: 'Show/Hide search' });
  expect(within(searchToggle).getByTestId('SearchOffIcon')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide search' }));
  await waitFor(() => expect(screen.queryByPlaceholderText('Search')).not.toBeInTheDocument());
  expect(within(searchToggle).getByTestId('SearchIcon')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide search' }));
  expect(screen.getByPlaceholderText('Search')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('Search')).toHaveFocus();
  expect(within(searchToggle).getByTestId('SearchOffIcon')).toBeInTheDocument();
  expect(screen.queryByLabelText('Filter: Name')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
  fireEvent.change(screen.getByLabelText('Filter: Name'), { target: { value: 'Carlos_3' } });
  expect(rowNames().every((name) => name?.startsWith('Carlos_3'))).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
  expect(screen.queryByLabelText('Filter: Name')).not.toBeInTheDocument();
  const cell = screen.getByRole('cell', { name: 'Carlos_3' });
  expect(getComputedStyle(cell).paddingTop).toBe('16px');
  fireEvent.click(screen.getByRole('button', { name: 'Toggle density' }));
  expect(getComputedStyle(cell).paddingTop).toBe('4px');
  fireEvent.click(screen.getByRole('button', { name: 'Toggle density' }));
  expect(getComputedStyle(cell).paddingTop).toBe('24px');
  fireEvent.click(screen.getByRole('button', { name: 'Toggle full screen' }));
  expect(screen.getByRole('button', { name: 'Toggle full screen' })).toHaveAttribute('aria-pressed', 'true');
  expect(document.body.style.overflow).toBe('hidden');
  expect(getComputedStyle(wrapper).padding).toBe('0px');
  expect(getComputedStyle(wrapper).margin).toBe('0px');
  expect(getComputedStyle(wrapper).position).toBe('fixed');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('button', { name: 'Toggle full screen' })).toHaveAttribute('aria-pressed', 'false');
  expect(document.body.style.overflow).not.toBe('hidden');
  expect(getComputedStyle(wrapper).padding).toBe('16px');
  fireEvent.click(screen.getByRole('button', { name: 'Toggle full screen' }));
  view.unmount();
  expect(document.body.style.overflow).not.toBe('hidden');
});

test('sorts and filters rows, and clears global and column filters', () => {
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableGlobalFilter
      enableColumnFilters
      showColumnFiltersButton
      enablePagination={false}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
  fireEvent.click(screen.getByText('Name'));
  expect(rowNames()).toEqual(['Acacia', 'Zebra']);
  fireEvent.change(screen.getByLabelText('Filter: Name'), { target: { value: 'Zeb' } });
  expect(rowNames()).toEqual(['Zebra']);
  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'missing' } });
  expect(screen.getByText('No records to display')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Clear'));
  expect(rowNames()).toHaveLength(2);
});

test.each([false, true])('renders search from the effective global-filter option (%s)', (enabled) => {
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableGlobalFilter={!enabled}
      showGlobalFilterButton
      tableOptions={{ enableGlobalFilter: enabled }}
    />
  );
  if (enabled) {
    expect(screen.getByRole('button', { name: 'Show/Hide search' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'Zebra' } });
    expect(rowNames()).toEqual(['Zebra']);
  } else {
    expect(screen.queryByLabelText('Search')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show/Hide search' })).not.toBeInTheDocument();
  }
});

test('saves text once on Enter and cancels on Escape', async () => {
  const user = userEvent.setup();
  const onSave = rstest.fn();
  render(
    <EditableTableV2
      columns={[{ ...columns[0], editConfig: { onSave } }, columns[1]]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableEditing
    />
  );
  await user.click(screen.getByText('Name'));
  expect(rowNames()).toEqual(['Acacia', 'Zebra']);
  fireEvent.doubleClick(screen.getByText('Zebra'));
  const input = screen.getByLabelText('Name');
  fireEvent.change(input, { target: { value: 'Oak' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  expect(onSave).toHaveBeenCalledWith(data[0], 'Oak', 'name');
  await waitFor(() => expect(screen.queryByLabelText('Name')).not.toBeInTheDocument());
  fireEvent.doubleClick(screen.getByText('Zebra'));
  fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Escape' });
  expect(onSave).toHaveBeenCalledTimes(1);
  fireEvent.doubleClick(screen.getByText('3'));
  expect(screen.queryByLabelText('Count')).not.toBeInTheDocument();
});

test('requires a save handler for built-in editors but permits self-saving custom editors', async () => {
  const user = userEvent.setup();
  const Example = () => {
    const [rows, setRows] = useState(data);
    return (
      <EditableTableV2
        columns={[
          columns[0],
          {
            ...columns[1],
            enableEditing: true,
            editConfig: {
              editVariant: 'custom',
              customEditComponent: ({ row, cancel }) => (
                <button
                  onClick={() => {
                    setRows((current) =>
                      current.map((item) => (item.id === row.original.id ? { ...item, count: 4 } : item))
                    );
                    cancel();
                  }}
                >
                  Save count
                </button>
              ),
            },
          },
        ]}
        data={rows}
        clearAllFiltersLabel='Clear'
        enableEditing
      />
    );
  };
  render(<Example />);
  fireEvent.doubleClick(screen.getByText('Zebra'));
  fireEvent.keyDown(screen.getByText('Zebra').closest('td')!, { key: 'Enter' });
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  await user.dblClick(screen.getByText('3'));
  await user.click(screen.getByRole('button', { name: 'Save count' }));
  expect(screen.getByText('4')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save count' })).not.toBeInTheDocument();
});

test.each([false, true])('keeps the current editor open when an older save resolves (reopen: %s)', async (reopen) => {
  let resolveSave!: () => void;
  const onSave = rstest.fn(
    () =>
      new Promise<void>((resolve) => {
        resolveSave = resolve;
      })
  );
  render(
    <StrictMode>
      <EditableTableV2
        columns={[{ ...columns[0], editConfig: { onSave } }]}
        data={data}
        clearAllFiltersLabel='Clear'
        enableEditing
      />
    </StrictMode>
  );
  fireEvent.doubleClick(screen.getByText('Zebra'));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Oak' } });
  fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
  expect(onSave).toHaveBeenCalledWith(data[0], 'Oak', 'name');
  expect(screen.getByLabelText('Name')).toBeDisabled();
  fireEvent.doubleClick(screen.getByText('Acacia'));
  if (reopen) {
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Escape' });
    fireEvent.doubleClick(screen.getByText('Zebra'));
  }
  const currentInput = screen.getByLabelText('Name');
  fireEvent.change(currentInput, { target: { value: 'Unsaved edit' } });
  await act(async () => resolveSave());
  expect(screen.getByLabelText('Name')).toBe(currentInput);
  expect(currentInput).toHaveValue('Unsaved edit');
  expect(onSave).toHaveBeenCalledTimes(1);
});

test.each([false, true])('clears the edit session when its row leaves view (saving: %s)', async (saving) => {
  let resolveSave!: () => void;
  const onSave = rstest.fn(
    () =>
      new Promise<void>((resolve) => {
        resolveSave = resolve;
      })
  );
  const editableColumns = [{ ...columns[0], editConfig: { onSave } }];
  const table = (rows: Item[]) => (
    <EditableTableV2 columns={editableColumns} data={rows} clearAllFiltersLabel='Clear' enableEditing />
  );
  const { rerender } = render(table(data));
  fireEvent.doubleClick(screen.getByText('Zebra'));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Oak' } });
  if (saving) {
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
    expect(onSave).toHaveBeenCalledTimes(1);
  }
  rerender(table([]));
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  if (saving) {
    await act(async () => resolveSave());
  }
  rerender(table(data));
  expect(screen.getByText('Zebra')).toBeInTheDocument();
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  expect(onSave).toHaveBeenCalledTimes(saving ? 1 : 0);
});

test('discards drafts when a positional row is replaced', async () => {
  const onSave = rstest.fn();
  const editableColumns = [{ ...columns[0], editConfig: { onSave } }];
  const table = (rows: Item[]) => (
    <EditableTableV2 columns={editableColumns} data={rows} clearAllFiltersLabel='Clear' enableEditing />
  );
  const { rerender } = render(table(data));
  fireEvent.doubleClick(screen.getByText('Zebra'));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Old draft' } });
  rerender(table([data[1]]));
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  expect(onSave).not.toHaveBeenCalled();
  fireEvent.doubleClick(screen.getByText('Acacia'));
  expect(screen.getByLabelText('Name')).toHaveValue('Acacia');
  fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
  await waitFor(() => expect(onSave).toHaveBeenCalledWith(data[1], 'Acacia', 'name'));
});

test('sticks pinned headers and body cells at their column offsets', () => {
  render(
    <EditableTableV2
      columns={columns.map((column) => ({ ...column, size: 100 }))}
      data={data}
      clearAllFiltersLabel='Clear'
      tableOptions={{ initialState: { columnPinning: { left: ['name', 'count'] } } }}
    />
  );
  for (const element of [
    screen.getByRole('columnheader', { name: /Name/ }),
    screen.getByRole('cell', { name: 'Zebra' }),
  ]) {
    expect(element).toHaveStyle({ position: 'sticky', insetInlineStart: '0px' });
  }
  for (const element of [
    screen.getByRole('columnheader', { name: /Count/ }),
    screen.getByRole('cell', { name: '3' }),
  ]) {
    expect(element).toHaveStyle({ position: 'sticky', insetInlineStart: '100px' });
  }
});

test('paginates with first, last, next and previous controls', () => {
  const table = (rows: Item[]) => (
    <EditableTableV2
      columns={columns}
      data={rows}
      clearAllFiltersLabel='Clear'
      enableColumnPinning
      tableOptions={{
        initialState: {
          pagination: { pageSize: 1, pageIndex: 0 },
          columnPinning: { left: ['name'], right: ['count'] },
        },
      }}
    />
  );
  const { rerender } = render(table([...data, { id: 'c', name: 'Cedar', count: 2 }]));
  expect(rowNames()).toEqual(['Zebra']);
  expect(screen.getByText('1-1 of 3')).toBeVisible();
  expect(screen.getByLabelText('First page')).toBeDisabled();
  expect(screen.getByLabelText('Last page')).toBeEnabled();
  expect(screen.getByText('Zebra').style.position).toBe('');
  fireEvent.click(screen.getByLabelText('Last page'));
  expect(rowNames()).toEqual(['Cedar']);
  expect(screen.getByText('3-3 of 3')).toBeVisible();
  expect(screen.getByLabelText('Last page')).toBeDisabled();
  expect(screen.getByLabelText('First page')).toBeEnabled();
  expect(getComputedStyle(screen.getByText('Cedar')).position).toBe('sticky');
  fireEvent.click(screen.getByLabelText('First page'));
  expect(rowNames()).toEqual(['Zebra']);
  fireEvent.click(screen.getByLabelText('Next page'));
  expect(rowNames()).toEqual(['Acacia']);
  rerender(table(data));
  expect(screen.queryByLabelText('First page')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Last page')).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Previous page'));
  expect(rowNames()).toEqual(['Zebra']);
});

test('omits disabled header controls without removing the row action', () => {
  render(
    <EditableTableV2
      columns={[
        ...columns,
        {
          id: 'actions',
          header: '',
          accessorFn: () => null,
          enableSorting: false,
          enableColumnDragging: false,
          enableColumnActions: false,
          Cell: () => <button>Row options</button>,
        },
      ]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableColumnOrdering
    />
  );
  const actionHeader = within(screen.getByRole('columnheader', { name: '' }));
  expect(actionHeader.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Drag column: Name')).toBeVisible();
  expect(screen.getByLabelText('Column actions: Name')).toBeVisible();
  expect(screen.getAllByRole('button', { name: 'Row options' })).toHaveLength(data.length);
});

test('persists filters and tolerates corrupt storage', () => {
  const onColumnFiltersChange = rstest.fn();
  localStorage.setItem('table_columnFilters', 'invalid');
  const props = {
    columns,
    data,
    clearAllFiltersLabel: 'Clear',
    enableColumnFilters: true,
    showColumnFiltersButton: true,
    stickyFilters: true,
    storageKey: 'table',
    tableOptions: { onColumnFiltersChange },
  };
  const view = render(<EditableTableV2 {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
  fireEvent.change(screen.getByLabelText('Filter: Name'), { target: { value: 'Zebra' } });
  expect(onColumnFiltersChange).toHaveBeenCalledTimes(1);
  expect(onColumnFiltersChange).toHaveBeenLastCalledWith(expect.any(Function));
  expect(JSON.parse(localStorage.getItem('table_columnFilters')!)).toEqual([{ id: 'name', value: 'Zebra' }]);
  view.unmount();
  const restored = render(<EditableTableV2 {...props} />);
  expect(rowNames()).toEqual(['Zebra']);
  fireEvent.click(screen.getByText('Clear'));
  expect(onColumnFiltersChange).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem('table_columnFilters')).toBe('[]');
  expect(rowNames()).toEqual(['Zebra', 'Acacia']);
  restored.unmount();
  render(<EditableTableV2 {...props} />);
  expect(rowNames()).toEqual(['Zebra', 'Acacia']);
});

test('resets column order and hides columns using the column manager', async () => {
  const user = userEvent.setup();
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableColumnOrdering
      showColumnsButton
    />
  );
  fireEvent.click(screen.getByLabelText('Columns'));
  const reset = screen.getByRole('button', { name: 'Reset order' });
  expect(reset).toBeDisabled();
  positionManagerRows();
  within(screen.getByRole('menu')).getByLabelText('Drag column: Name').focus();
  await user.keyboard('[Space][ArrowDown][Space]');
  expect(screen.getAllByRole('columnheader', { hidden: true }).map((header) => header.textContent)).toEqual([
    'Count',
    'Name',
  ]);
  expect(reset).toBeEnabled();
  fireEvent.click(reset);
  expect(screen.getAllByRole('columnheader', { hidden: true }).map((header) => header.textContent)).toEqual([
    'Name',
    'Count',
  ]);
  expect(reset).toBeDisabled();
  fireEvent.click(screen.getByRole('switch', { name: 'Name' }));
  expect(screen.getAllByRole('columnheader', { hidden: true })).toHaveLength(1);
});

test('does not show the empty message during a load or after results arrive', () => {
  const defaultEmptyMessage = getStrings().NO_RECORDS_TO_DISPLAY;
  const table = (isLoading: boolean, rows: Item[]) => (
    <EditableTableV2
      columns={columns}
      data={rows}
      clearAllFiltersLabel='Clear'
      isLoading={isLoading}
      renderEmptyRowsFallback={() => 'No items found'}
    />
  );
  const view = render(table(true, []));
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  expect(screen.queryByText('No items found')).not.toBeInTheDocument();
  expect(screen.queryByText(defaultEmptyMessage)).not.toBeInTheDocument();
  view.rerender(table(false, []));
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByText('No items found')).toBeInTheDocument();
  expect(screen.queryByText(defaultEmptyMessage)).not.toBeInTheDocument();
  view.rerender(table(false, data));
  expect(screen.queryByText('No items found')).not.toBeInTheDocument();
  expect(screen.getByText('Zebra')).toBeInTheDocument();
});

test('supports custom renderers, custom editors and row clicks', async () => {
  const user = userEvent.setup();
  const onSave = rstest.fn();
  const onRowClick = rstest.fn();
  const onCustomRowClick = rstest.fn();
  render(
    <EditableTableV2
      columns={[
        {
          ...columns[0],
          Cell: ({ cell }) => <strong>{String(cell.getValue())}!</strong>,
          editConfig: {
            onSave,
            editVariant: 'custom',
            customEditComponent: ({ save }) => <button onClick={() => void save('Oak')}>Save custom</button>,
          },
        },
        { ...columns[1], Cell: ({ isEditing, cell }) => (isEditing ? 'Editing row' : String(cell.getValue())) },
      ]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableEditing
      onRowClick={onRowClick}
      muiTableBodyRowProps={({ row }) => ({ 'aria-label': row.original.name, onClick: onCustomRowClick })}
    />
  );
  await user.click(screen.getByText('Zebra!'));
  expect(onRowClick).not.toHaveBeenCalled();
  await user.dblClick(screen.getByText('Zebra!'));
  expect(onRowClick).not.toHaveBeenCalled();
  expect(screen.getByRole('row', { name: 'Zebra' })).toContainElement(screen.getByText('Editing row'));
  await user.click(screen.getByText('Save custom'));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith(data[0], 'Oak', 'name'));
  expect(onRowClick).not.toHaveBeenCalled();
  expect(screen.getByRole('row', { name: 'Zebra' })).toContainElement(screen.getByText('3'));
  await user.click(screen.getByText('3'));
  expect(onRowClick).toHaveBeenCalledWith(data[0]);
  expect(onRowClick).toHaveBeenCalledTimes(1);
  expect(onCustomRowClick).toHaveBeenCalledTimes(1);
});

test.each([false, true])(
  'keeps a customized draft below sorted data and in an empty table (callback: %s)',
  (callback) => {
    const cellProps = { sx: [{ padding: '5px' }] };
    const table = (items: Item[]) => (
      <EditableTableV2
        columns={[
          {
            ...columns[0],
            renderDraftCell: ({ row }) => <input aria-label='Draft name' value={row.original.name} readOnly />,
          },
          { id: 'mrt-row-actions', header: '', Cell: () => <button>Remove</button> },
        ]}
        data={items}
        creatingRow={{ id: 'draft', name: 'Ash', count: 0 }}
        clearAllFiltersLabel='Clear'
        initialSorting={[{ id: 'name', desc: false }]}
        enableColumnPinning
        muiTableBodyCellProps={
          callback
            ? ({ cell, row }) => ({
                ...cellProps,
                title: row.id === 'mrt-row-create' && cell.column.id === 'name' ? String(cell.getValue()) : undefined,
              })
            : { ...cellProps, title: 'Custom body' }
        }
        tableOptions={{ initialState: { columnPinning: { right: ['mrt-row-actions'] } } }}
      />
    );
    const view = render(table(data));
    expect(rowNames()).toEqual(['Acacia', 'Zebra', '']);
    expect(screen.getByRole('textbox', { name: 'Draft name' })).toHaveValue('Ash');
    const draftCell = screen.getByRole('textbox', { name: 'Draft name' }).closest('td');
    expect(draftCell).toHaveAttribute('title', callback ? 'Ash' : 'Custom body');
    expect(draftCell).toHaveStyle({ padding: '5px' });
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2);
    expect(screen.getAllByRole('row').at(-1)?.lastElementChild).toHaveStyle({
      position: 'sticky',
      insetInlineEnd: '0px',
    });
    view.rerender(table([]));
    expect(screen.getByRole('textbox', { name: 'Draft name' })).toBeVisible();
    expect(screen.queryByText(getStrings().NO_RECORDS_TO_DISPLAY)).not.toBeInTheDocument();
  }
);

test('focuses the draft and leaves it available for retry after a failed save', async () => {
  const user = userEvent.setup();
  let rejectSave!: (error: Error) => void;
  const onSave = rstest.fn(
    () =>
      new Promise<void>((_, reject) => {
        rejectSave = reject;
      })
  );
  const DraftTable = () => {
    const [draft, setDraft] = useState<Item | null>(null);
    return (
      <EditableTableV2
        columns={[
          {
            ...columns[0],
            renderDraftCell: ({ row, isSaving }) => (
              <input
                aria-label='Draft name'
                value={row.original.name}
                disabled={isSaving}
                onChange={(event) => setDraft({ ...row.original, name: event.target.value })}
              />
            ),
          },
        ]}
        data={[]}
        clearAllFiltersLabel='Clear'
        enablePagination={false}
        creatingRow={draft}
        canSaveCreatingRow={!!draft?.name}
        onCreatingRowSave={onSave}
        onCreatingRowCancel={() => setDraft(null)}
        renderBottomToolbarCustomActions={({ draft: actions }) =>
          actions ? (
            <>
              <button disabled={!actions.canSave} onClick={() => void actions.save()}>
                Save draft
              </button>
              <button disabled={actions.isSaving} onClick={actions.cancel}>
                Cancel draft
              </button>
            </>
          ) : (
            <button onClick={() => setDraft({ id: 'new', name: '', count: 0 })}>Add draft</button>
          )
        }
      />
    );
  };
  render(<DraftTable />);
  await user.click(screen.getByRole('button', { name: 'Add draft' }));
  const input = screen.getByRole('textbox', { name: 'Draft name' });
  const save = screen.getByRole('button', { name: 'Save draft' });
  expect(input).toHaveFocus();
  expect(save).toBeDisabled();
  await user.type(input, 'Oak');
  await user.click(save);
  expect(onSave).toHaveBeenCalledWith({ id: 'new', name: 'Oak', count: 0 });
  expect(input).toBeDisabled();
  expect(save).toBeDisabled();
  await act(() => rejectSave(new Error('Failed to save')));
  expect(screen.getByRole('alert')).toHaveTextContent(getStrings().UNABLE_TO_SAVE_CHANGES_PLEASE_TRY_AGAIN);
  expect(input).toHaveValue('Oak');
  expect(save).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Cancel draft' }));
  expect(input).not.toBeInTheDocument();
});

test('renders bottom actions without pagination and respects the toolbar toggle', () => {
  const table = (enableBottomToolbar: boolean) => (
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enablePagination={false}
      enableBottomToolbar={enableBottomToolbar}
      renderBottomToolbarCustomActions={() => <button>Add species</button>}
    />
  );
  const view = render(table(true));
  expect(screen.getByRole('button', { name: 'Add species' })).toBeVisible();
  expect(screen.queryByLabelText('Next page')).not.toBeInTheDocument();
  view.rerender(table(false));
  expect(screen.queryByRole('button', { name: 'Add species' })).not.toBeInTheDocument();
});

test('lets custom editor buttons handle Enter without restarting cell editing', async () => {
  const user = userEvent.setup();
  const onSave = rstest.fn();
  render(
    <EditableTableV2
      columns={[
        {
          ...columns[0],
          editConfig: {
            onSave,
            editVariant: 'custom',
            customEditComponent: ({ save }) => <button onClick={() => void save('Oak')}>Save custom</button>,
          },
        },
      ]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableEditing
    />
  );
  screen.getByText('Zebra').closest('td')!.focus();
  await user.keyboard('{Enter}');
  screen.getByRole('button', { name: 'Save custom' }).focus();
  await user.keyboard('{Enter}');
  await waitFor(() => expect(onSave).toHaveBeenCalledWith(data[0], 'Oak', 'name'));
  expect(screen.queryByRole('button', { name: 'Save custom' })).not.toBeInTheDocument();
});

test.each([false, true])(
  'only consumes clicks on cells that can be edited (enableEditing: %s)',
  async (enableEditing) => {
    const user = userEvent.setup();
    const onRowClick = rstest.fn();
    render(
      <EditableTableV2
        columns={[
          { ...columns[0], enableEditing: (row) => row.original.id === 'a', editConfig: { onSave: rstest.fn() } },
        ]}
        data={data}
        clearAllFiltersLabel='Clear'
        enableEditing={enableEditing}
        onRowClick={onRowClick}
      />
    );
    await user.click(screen.getByText('Zebra'));
    expect(onRowClick).toHaveBeenCalledTimes(enableEditing ? 0 : 1);
    await user.click(screen.getByText('Acacia'));
    expect(onRowClick).toHaveBeenLastCalledWith(data[1]);
    expect(onRowClick).toHaveBeenCalledTimes(enableEditing ? 1 : 2);
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  }
);

test('shows a rejected save and permits retrying', async () => {
  const user = userEvent.setup();
  const onSave = rstest.fn().mockRejectedValueOnce(new Error('failed')).mockResolvedValue(undefined);
  render(
    <EditableTableV2
      columns={[{ ...columns[0], editConfig: { onSave } }]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableEditing
    />
  );
  fireEvent.doubleClick(screen.getByText('Zebra'));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Oak' } });
  await user.tab();
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save changes');
  fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
  await waitFor(() => expect(screen.queryByLabelText('Name')).not.toBeInTheDocument());
  expect(onSave).toHaveBeenCalledTimes(2);
});

test('edits select values and saves on blur', async () => {
  const onSave = rstest.fn();
  render(
    <EditableTableV2
      columns={[
        {
          ...columns[0],
          editConfig: {
            onSave,
            editVariant: 'select',
            selectOptions: [
              { label: 'Zebra', value: 'Zebra' },
              { label: 'Oak', value: 'Oak' },
            ],
          },
        },
      ]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableEditing
    />
  );
  fireEvent.doubleClick(screen.getByText('Zebra'));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Name' }));
  fireEvent.click(screen.getByRole('option', { name: 'Oak' }));
  fireEvent.blur(screen.getByRole('combobox', { name: 'Name' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledWith(data[0], 'Oak', 'name'));
});

test('filters numeric ranges', () => {
  render(
    <EditableTableV2
      columns={[{ ...columns[1], filterVariant: 'range' }]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableColumnFilters
      showColumnFiltersButton
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
  fireEvent.change(screen.getByLabelText('Filter: Count Min'), { target: { value: '2' } });
  expect(screen.queryByText('1')).not.toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
});

test('shows unsorted indicators and cycles numeric sorting ascending first', () => {
  render(<EditableTableV2 columns={columns} data={data} clearAllFiltersLabel='Clear' />);
  expect(screen.getAllByTestId('SyncAltIcon')).toHaveLength(2);
  const header = screen.getByRole('columnheader', { name: /Count/ });
  expect(header).not.toHaveAttribute('aria-sort');
  fireEvent.click(screen.getByText('Count'));
  expect(header).toHaveAttribute('aria-sort', 'ascending');
  expect(rowNames()).toEqual(['Acacia', 'Zebra']);
  expect(screen.getAllByTestId('SyncAltIcon')).toHaveLength(1);
  fireEvent.click(screen.getByText('Count'));
  expect(header).toHaveAttribute('aria-sort', 'descending');
  expect(rowNames()).toEqual(['Zebra', 'Acacia']);
  fireEvent.click(screen.getByText('Count'));
  expect(header).not.toHaveAttribute('aria-sort');
});

test.each([false, true])('closes actions when their column disappears (no remaining columns: %s)', async (empty) => {
  const table = (definitions: EditableTableColumnV2<Item>[]) => (
    <EditableTableV2 columns={definitions} data={data} clearAllFiltersLabel='Clear' />
  );
  const view = render(table(columns));
  fireEvent.click(screen.getByLabelText('Column actions: Count'));
  expect(screen.getByRole('menuitem', { name: 'Hide Count column' })).toBeInTheDocument();
  view.rerender(table(empty ? [] : [columns[0]]));
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  view.rerender(table(columns));
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Column actions: Count'));
  expect(screen.getByRole('menuitem', { name: 'Hide Count column' })).toBeInTheDocument();
});

test('keeps the last header menu available to restore hidden columns', () => {
  render(
    <EditableTableV2
      columns={[...columns, { id: 'actions', header: '', enableColumnActions: false }]}
      data={data}
      clearAllFiltersLabel='Clear'
      enableTopToolbar={false}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Column actions: Count' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Hide Count column' }));
  fireEvent.click(screen.getByRole('button', { name: 'Column actions: Name' }));
  expect(screen.getByRole('menuitem', { name: 'Hide Name column' })).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Show all columns' }));
  expect(screen.getByRole('columnheader', { name: /Count/ })).toBeVisible();
});

test('offers per-column sorting and visibility actions without a top toolbar', () => {
  render(<EditableTableV2 columns={columns} data={data} clearAllFiltersLabel='Clear' enableTopToolbar={false} />);
  const actions = () => fireEvent.click(screen.getByLabelText('Column actions: Count'));
  actions();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Sort by Count ascending' }));
  expect(rowNames()).toEqual(['Acacia', 'Zebra']);
  actions();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Sort by Count descending' }));
  expect(rowNames()).toEqual(['Zebra', 'Acacia']);
  actions();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear sorting' }));
  expect(screen.getByRole('columnheader', { name: /Count/ })).not.toHaveAttribute('aria-sort');
  actions();
  expect(screen.queryByRole('menuitem', { name: 'Columns' })).not.toBeInTheDocument();
  expect(screen.queryByRole('switch', { name: 'Name' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Hide Count column' }));
  expect(screen.queryByRole('columnheader', { name: /Count/, hidden: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Column actions: Name'));
  expect(screen.getByRole('menuitem', { name: 'Hide Name column' })).toHaveAttribute('aria-disabled', 'true');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Show all columns' }));
  expect(screen.getByRole('columnheader', { name: /Count/, hidden: true })).toBeInTheDocument();
});

test.each([{ left: ['name'], right: ['count'] }, { left: ['name'] }, { right: ['count'] }, {}])(
  'translates uncontrolled initial pinning %j',
  (columnPinning) => {
    render(
      <EditableTableV2
        columns={columns}
        data={[]}
        clearAllFiltersLabel='Clear'
        enableColumnPinning
        tableOptions={{ initialState: { columnPinning } }}
      />
    );
    expect(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('data-pinned')).toBe(
      'left' in columnPinning ? 'true' : null
    );
    expect(screen.getByRole('columnheader', { name: /Count/ }).getAttribute('data-pinned')).toBe(
      'right' in columnPinning ? 'true' : null
    );
    fireEvent.click(screen.getByLabelText('Column actions: Name'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pin to right' }));
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('data-pinned', 'true');
  }
);

test('exposes typed filter metadata on generated TanStack columns', () => {
  const variants = ['text', 'select', 'multi-select', 'range', 'date-range', undefined] as const;
  const filterSelectOptions = ['Zebra', 'Acacia'];
  const definitions: EditableTableColumnV2<Item>[] = variants.map((filterVariant, index) => ({
    id: String(index),
    header: `Column ${index}`,
    accessorKey: 'name',
    filterVariant,
    ...(filterVariant === 'select' || filterVariant === 'multi-select' ? { filterSelectOptions } : {}),
  }));
  const inspect = rs.fn(({ table }: EditableTableToolbarContext<Item>) => {
    if (!isMrtTable(table)) {
      table.getAllLeafColumns().forEach((column, index) => {
        const variant: EditableTableColumnV2<Item>['filterVariant'] = column.columnDef.meta?.filterVariant;
        const options: EditableTableColumnV2<Item>['filterSelectOptions'] = column.columnDef.meta?.filterSelectOptions;
        expect(variant).toBe(variants[index]);
        expect(options).toEqual(definitions[index].filterSelectOptions);
      });
    }
    return null;
  });
  const { rerender } = render(
    <EditableTableV2
      columns={definitions}
      data={data}
      clearAllFiltersLabel='Clear'
      renderTopToolbarCustomActions={inspect}
    />
  );
  const callsBeforeEmptyData = inspect.mock.calls.length;
  rerender(
    <EditableTableV2
      columns={definitions}
      data={[]}
      clearAllFiltersLabel='Clear'
      renderTopToolbarCustomActions={inspect}
    />
  );
  expect(inspect.mock.calls.length).toBeGreaterThan(callsBeforeEmptyData);
});

test('round trips controlled left/right pinning through menus and raw TanStack updaters', () => {
  const initialPinning = { left: ['name'], right: [] };
  const onChange = rs.fn();
  let table: EditableTableInstanceV2<Item>;
  const Controlled = () => {
    const [columnPinning, setColumnPinning] = useState<EditableTableColumnPinningV2>(initialPinning);
    return (
      <EditableTableV2
        columns={columns}
        data={data}
        clearAllFiltersLabel='Clear'
        enableColumnPinning
        showColumnsButton
        renderTopToolbarCustomActions={({ table: instance }) => {
          if (!isMrtTable(instance)) {
            table = instance;
          }
          return <output aria-label='Pinning state'>{JSON.stringify(columnPinning)}</output>;
        }}
        tableOptions={{
          state: { columnPinning },
          onColumnPinningChange: (updater) => {
            onChange(updater);
            setColumnPinning(updater);
          },
        }}
      />
    );
  };
  render(<Controlled />);
  fireEvent.click(screen.getByLabelText('Column actions: Count'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Pin to right' }));
  expect(onChange.mock.calls[0][0](initialPinning)).toEqual({ left: ['name'], right: ['count'] });
  expect(screen.getByRole('status', { name: 'Pinning state' })).toHaveTextContent(
    '{"left":["name"],"right":["count"]}'
  );
  expect(table!.getColumn('name')!.getIsPinned()).toBe('start');
  expect(table!.getColumn('count')!.getIsPinned()).toBe('end');
  expect(getComputedStyle(screen.getByText('3')).insetInlineEnd).toBe('0px');
  act(() => table!.setColumnPinning({ start: [], end: ['name'] }));
  expect(screen.getByLabelText('Pinning state')).toHaveTextContent('{"left":[],"right":["name"]}');
  act(() => table!.setColumnPinning((previous) => ({ start: previous.end, end: [] })));
  expect(screen.getByRole('status', { name: 'Pinning state' })).toHaveTextContent('{"left":["name"],"right":[]}');
  fireEvent.click(screen.getByLabelText('Columns'));
  fireEvent.click(screen.getByRole('button', { name: 'Unpinned: Name' }));
  expect(screen.getByRole('button', { name: 'Unpin all' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Pin to right: Name' }));
  expect(screen.getByLabelText('Pinning state')).toHaveTextContent('{"left":[],"right":["name"]}');
  fireEvent.click(screen.getByRole('button', { name: 'Unpin all' }));
  expect(screen.getByLabelText('Pinning state')).toHaveTextContent('{"left":[],"right":[]}');
  expect(screen.getByRole('button', { name: 'Unpin all' })).toBeDisabled();
});

test('pins columns and restores hidden columns directly from header action menus', () => {
  render(<EditableTableV2 columns={columns} data={data} clearAllFiltersLabel='Clear' enableColumnPinning />);
  fireEvent.click(screen.getByLabelText('Column actions: Count'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Pin to right' }));
  expect(getComputedStyle(screen.getByText('3')).position).toBe('sticky');
  expect(getComputedStyle(screen.getByText('3')).insetInlineEnd).toBe('0px');
  fireEvent.click(screen.getByLabelText('Column actions: Count'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Unpinned' }));
  expect(getComputedStyle(screen.getByText('3')).position).not.toBe('sticky');
  fireEvent.click(screen.getByLabelText('Column actions: Count'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Hide Count column' }));
  fireEvent.click(screen.getByLabelText('Column actions: Name'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Show all columns' }));
  expect(screen.getByRole('columnheader', { name: /Count/ })).toBeInTheDocument();
});

test('marks filtered columns and clears search independently from column filters', () => {
  render(
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear'
      enableGlobalFilter
      enableColumnFilters
      showColumnFiltersButton
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
  expect(screen.queryByLabelText('Filtered: Name')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Filter: Name')).toHaveAttribute('placeholder', 'Filter by Name');
  expect(screen.getByLabelText('Search')).toHaveAttribute('placeholder', 'Search');
  fireEvent.change(screen.getByLabelText('Filter: Name'), { target: { value: 'Zebra' } });
  const filterIcon = screen.getByLabelText('Filtered: Name');
  const header = screen.getByRole('columnheader', { name: /Name/ });
  const sortIcon = header.querySelector('.MuiTableSortLabel-icon')!;
  expect(filterIcon.compareDocumentPosition(sortIcon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(filterIcon);
  expect(header).not.toHaveAttribute('aria-sort');
  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'missing' } });
  fireEvent.click(screen.getByLabelText('Clear search'));
  expect(rowNames()).toEqual(['Zebra']);
  expect(screen.getByLabelText('Filtered: Name')).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText('Column actions: Name'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear filter' }));
  expect(screen.queryByLabelText('Filtered: Name')).not.toBeInTheDocument();
  expect(rowNames()).toHaveLength(2);
});

test.each(['select', 'multi-select'] as const)(
  'supports accessible %s filters and clears empty selections',
  async (filterVariant) => {
    const user = userEvent.setup();
    render(
      <EditableTableV2
        columns={[{ ...columns[0], filterVariant, filterSelectOptions: ['Zebra', 'Acacia'] }]}
        data={data}
        clearAllFiltersLabel='Clear'
        enableColumnFilters
        showColumnFiltersButton
      />
    );
    await user.click(screen.getByRole('button', { name: 'Show/Hide filters' }));
    await user.click(screen.getByRole('combobox', { name: 'Filter: Name' }));
    await user.click(screen.getByRole('option', { name: 'Acacia' }));
    await user.keyboard('{Escape}');
    expect(rowNames()).toEqual(['Acacia']);
    expect(screen.getByLabelText('Filtered: Name')).toBeInTheDocument();
    if (filterVariant === 'multi-select') {
      await user.click(screen.getByRole('combobox', { name: 'Filter: Name' }));
      await user.click(screen.getByRole('option', { name: 'Acacia' }));
      await user.keyboard('{Escape}');
      expect(rowNames()).toEqual(['Zebra', 'Acacia']);
      expect(screen.queryByLabelText('Filtered: Name')).not.toBeInTheDocument();
      expect(screen.queryByText('Clear')).not.toBeInTheDocument();
    }
  }
);

test('automatically selects alphanumeric sorting with fewer than ten rows', () => {
  render(
    <EditableTableV2
      columns={[{ id: 'name', header: 'Name', accessorKey: 'name' }]}
      data={['15372', '1467', '20', '113', '13770'].map((name) => ({ name }))}
      clearAllFiltersLabel='Clear'
    />
  );
  fireEvent.click(screen.getByText('Name'));
  expect(rowNames()).toEqual(['20', '113', '1467', '13770', '15372']);
});

test('can disable per-column action buttons', () => {
  render(<EditableTableV2 columns={columns} data={data} clearAllFiltersLabel='Clear' enableColumnActions={false} />);
  expect(screen.queryByLabelText('Column actions: Name')).not.toBeInTheDocument();
});
