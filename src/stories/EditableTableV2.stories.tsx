import React, { useMemo, useState } from 'react';

import { Box, Button, TextField } from '@mui/material';
import { StoryFn } from '@storybook/react';
import { userEvent, within } from 'storybook/test';

import { isMrtTable } from '../components/EditableTable/tableSettings';
import EditableTableV2, { EditableTableColumnV2 } from '../components/EditableTableV2';
import {
  EditableTableShowHideColumnsButtonV2,
  EditableTableToggleDensePaddingButtonV2,
  EditableTableToggleFiltersButtonV2,
  EditableTableToggleFullScreenButtonV2,
  EditableTableToggleGlobalFilterButtonV2,
} from '../components/EditableTableV2/ToolbarButtons';
import EditableTableExportButton from './EditableTableExportButton';

export default { title: 'Editable Table V2', component: EditableTableV2 };

export const WithOversizedPinnedContent: StoryFn = () => (
  <EditableTableV2
    clearAllFiltersLabel='Clear'
    enableColumnPinning
    enablePagination={false}
    columns={[
      { id: 'leftA', header: 'Left A', accessorKey: 'leftA', size: 120 },
      { id: 'leftB', header: 'Left B', accessorKey: 'leftB', size: 120 },
      { id: 'center', header: 'Center', accessorKey: 'center', size: 700 },
      { id: 'rightA', header: 'Right A', accessorKey: 'rightA', size: 120 },
      {
        id: 'rightB',
        header: 'Right B',
        accessorKey: 'rightB',
        size: 120,
        Cell: () => <div style={{ width: 240 }}>Oversized content</div>,
      },
    ]}
    data={[{ leftA: 'LongUnbrokenPinnedContent'.repeat(2), leftB: 'B', center: 'Center', rightA: 'D', rightB: 'E' }]}
    tableOptions={{ initialState: { columnPinning: { left: ['leftA', 'leftB'], right: ['rightA', 'rightB'] } } }}
  />
);
WithOversizedPinnedContent.tags = ['no-screenshot'];

type RowData = {
  id: string;
  name: string;
  middlename: string;
  lastname: string;
  occupation: string;
  available: string;
  date: string;
  pets: number;
  previousStudies?: string;
};

type Scenario = 'default' | 'filters' | 'clearAllFilters' | 'occupationFilter' | 'withoutPagination';

const createRows = (rowCount: number): RowData[] =>
  Array.from({ length: rowCount }, (_, index) => {
    if (index % 2 === 0) {
      return {
        id: String(index),
        name: `Constanza_${index}`,
        middlename: '',
        lastname: 'Uanini',
        occupation: 'Artist',
        date: '2023-02-03',
        pets: 5,
        available: 'yes',
      };
    } else if (index % 3 === 0) {
      return {
        id: String(index),
        name: `Carlos_${index}`,
        middlename: '--',
        lastname: 'Thurber',
        occupation: 'Freelancer',
        available: 'no',
        date: '2023-04-12',
        pets: 10,
      };
    } else {
      return {
        id: String(index),
        name: `Jane${index}`,
        middlename: 'John',
        lastname: 'Doe',
        occupation: 'Business analyst',
        available: 'yes',
        date: '2023-04-27',
        pets: 12,
        previousStudies: 'Natural Sciences, Social Sciences',
      };
    }
  });

const rowStateColumns: EditableTableColumnV2<RowData>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name' },
  { id: 'occupation', header: 'Occupation', accessorKey: 'occupation' },
];

export const LoadingAndEmpty = () => (
  <Box sx={{ display: 'grid', gap: 3 }}>
    <Box
      sx={{
        '& .MuiLinearProgress-bar1Indeterminate': { animation: 'none', left: '20%', right: '45%' },
        '& .MuiLinearProgress-bar2Indeterminate': { display: 'none' },
      }}
    >
      <EditableTableV2
        clearAllFiltersLabel='Clear'
        columns={rowStateColumns}
        data={createRows(3)}
        enablePagination={false}
        isLoading
        showLoadingProgress
      />
    </Box>
    <EditableTableV2
      clearAllFiltersLabel='Clear'
      columns={rowStateColumns}
      data={[]}
      enablePagination={false}
      renderEmptyRowsFallback={() => 'No matching people found.'}
    />
  </Box>
);

const EditableTableWithStateV2 = ({
  rowCount = 50,
  scenario = 'default',
  showTopToolbar = false,
  columnDragging = false,
  pinnedColumns = false,
}: {
  rowCount?: number;
  scenario?: Scenario;
  showTopToolbar?: boolean;
  columnDragging?: boolean;
  pinnedColumns?: boolean;
}) => {
  const [data, setData] = useState(() => createRows(rowCount));
  const filtered = scenario === 'filters' || scenario === 'clearAllFilters' || showTopToolbar;
  const withoutPagination = scenario === 'withoutPagination';
  const columns = useMemo<EditableTableColumnV2<RowData>[]>(() => {
    const onSave = (row: RowData, value: unknown, columnId: string) => {
      const nextValue = columnId === 'pets' ? parseInt(String(value), 10) : value;
      if (typeof nextValue !== 'number' || !isNaN(nextValue)) {
        setData((previous) => previous.map((item) => (item.id === row.id ? { ...item, [columnId]: nextValue } : item)));
      }
    };
    const occupations = ['Artist', 'Freelancer', 'Business analyst', 'Developer', 'Designer'];
    const allColumns: EditableTableColumnV2<RowData>[] = [
      {
        id: 'name',
        header: 'Name',
        accessorKey: 'name',
        size: 150,
        filterVariant: filtered ? 'text' : undefined,
        editConfig: { onSave },
      },
      { id: 'middlename', header: 'Middle Name', accessorKey: 'middlename', size: 150, editConfig: { onSave } },
      { id: 'lastname', header: 'Last Name', accessorKey: 'lastname', size: 150, editConfig: { onSave } },
      {
        id: 'occupation',
        header: 'Occupation',
        accessorKey: 'occupation',
        size: 180,
        filterVariant: filtered || scenario === 'occupationFilter' ? 'select' : undefined,
        filterSelectOptions: occupations,
        editConfig: {
          editVariant: 'select',
          selectOptions: (withoutPagination ? occupations.slice(0, 3) : occupations).map((value) => ({
            label: value,
            value,
          })),
          onSave,
        },
      },
      {
        id: 'available',
        header: 'Available',
        accessorKey: 'available',
        size: 120,
        filterVariant: filtered ? 'select' : undefined,
        filterSelectOptions: ['yes', 'no'],
        editConfig: {
          editVariant: 'select',
          selectOptions: [
            { label: 'Yes', value: 'yes' },
            { label: 'No', value: 'no' },
          ],
          onSave,
        },
      },
      { id: 'date', header: 'Date', accessorKey: 'date', size: 130, editConfig: { onSave } },
      { id: 'pets', header: 'Pets', accessorKey: 'pets', size: 100, editConfig: { onSave } },
      {
        id: 'previousStudies',
        header: 'Previous Studies',
        accessorKey: 'previousStudies',
        size: 200,
        editConfig: { onSave },
      },
    ];
    const columnIds =
      scenario === 'default'
        ? allColumns.map((column) => column.id)
        : withoutPagination
          ? ['name', 'lastname', 'occupation']
          : ['name', 'occupation', 'available'];
    return allColumns.filter((column) => columnIds.includes(column.id));
  }, [filtered, scenario, withoutPagination]);

  return (
    <EditableTableV2
      clearAllFiltersLabel={scenario === 'clearAllFilters' ? 'Clear All Filters' : 'Clear all filters'}
      columns={columns}
      data={data}
      enableEditing={scenario !== 'clearAllFilters'}
      enableSorting
      enablePagination={!withoutPagination}
      enableBottomToolbar={!withoutPagination}
      enableGlobalFilter={filtered || showTopToolbar}
      enableColumnDragging={columnDragging}
      enableColumnOrdering={showTopToolbar || columnDragging}
      enableHeaderColumnDragging={columnDragging}
      showColumnsButton={showTopToolbar}
      showGlobalFilterButton={showTopToolbar}
      showColumnFiltersButton={filtered || scenario === 'occupationFilter'}
      showDensityButton={showTopToolbar}
      showFullScreenButton={showTopToolbar}
      renderToolbarInternalActions={
        showTopToolbar
          ? ({ table }) =>
              !isMrtTable(table) && (
                <>
                  <EditableTableExportButton
                    getRows={() => [
                      table.getVisibleLeafColumns().map((column) => column.columnDef.header),
                      ...table
                        .getPrePaginatedRowModel()
                        .rows.map((row) => row.getVisibleCells().map((cell) => cell.getValue())),
                    ]}
                  />
                  <EditableTableToggleGlobalFilterButtonV2 table={table} />
                  {(filtered || scenario === 'occupationFilter') && (
                    <EditableTableToggleFiltersButtonV2 table={table} />
                  )}
                  <EditableTableShowHideColumnsButtonV2 table={table} />
                  <EditableTableToggleDensePaddingButtonV2 table={table} />
                  <EditableTableToggleFullScreenButtonV2 table={table} />
                </>
              )
          : undefined
      }
      enableColumnFilters={filtered || scenario === 'occupationFilter'}
      initialSorting={scenario === 'default' && !pinnedColumns ? [{ id: 'name', desc: false }] : undefined}
      enableColumnPinning={showTopToolbar || pinnedColumns}
      sx={pinnedColumns ? { maxWidth: 900 } : undefined}
      tableOptions={
        pinnedColumns
          ? { initialState: { columnPinning: { left: ['name', 'middlename'], right: ['pets', 'previousStudies'] } } }
          : undefined
      }
      onClearAllFilters={scenario === 'clearAllFilters' ? () => console.log('All filters cleared') : undefined}
    />
  );
};

const Template: StoryFn<{ rowCount: number }> = (args) => <EditableTableWithStateV2 {...args} />;

export const Default = Template.bind({});
Default.args = { rowCount: 50 };

export const WithTopToolbar = () => <EditableTableWithStateV2 rowCount={50} showTopToolbar />;

export const WithColumnDragging = () => <EditableTableWithStateV2 rowCount={10} showTopToolbar columnDragging />;

export const WithCustomToolbarOrder = () => (
  <EditableTableV2
    clearAllFiltersLabel='Clear filters'
    columns={[
      { id: 'name', header: 'Name', accessorKey: 'name', filterVariant: 'text' },
      { id: 'occupation', header: 'Occupation', accessorKey: 'occupation', filterVariant: 'text' },
    ]}
    data={createRows(5)}
    enableGlobalFilter
    enableColumnFilters
    renderToolbarInternalActions={({ table }) =>
      !isMrtTable(table) && (
        <Box display='flex' alignItems='center'>
          <EditableTableToggleFiltersButtonV2 table={table} />
          <Button onClick={() => table.resetColumnFilters()}>Reset filters</Button>
          <EditableTableShowHideColumnsButtonV2 table={table} />
          <EditableTableToggleDensePaddingButtonV2 table={table} />
          <EditableTableToggleFullScreenButtonV2 table={table} />
          <EditableTableToggleGlobalFilterButtonV2 table={table} />
        </Box>
      )
    }
  />
);

export const WithMrtProps = () => (
  <EditableTableV2
    clearAllFiltersLabel='Clear filters'
    columns={[
      { id: 'name', header: 'Name', accessorKey: 'name' },
      { id: 'occupation', header: 'Occupation', accessorKey: 'occupation' },
      { id: 'available', header: 'Available', accessorKey: 'available' },
    ]}
    data={createRows(5)}
    enableGlobalFilter
    positionGlobalFilter='right'
    enableShowAllColumnsMenuItem={false}
    enableColumnPinning
    renderTopToolbarCustomActions={({ table }) => (
      <Button variant='outlined' onClick={() => table.setGlobalFilter('')}>
        Reset view ({table.getRowModel().rows.length})
      </Button>
    )}
    muiTableHeadCellProps={({ column }) => ({
      title: column.columnDef.header as string,
      sx: { padding: '8px', height: '56px', '& .Mui-TableHeadCell-Content-Wrapper': { whiteSpace: 'normal' } },
    })}
    muiTableBodyCellProps={({ cell }) => ({
      title: String(cell.getValue()),
      sx: { padding: '12px', '&[data-pinned="true"]': { filter: 'brightness(0.97)' } },
    })}
    tableOptions={{ initialState: { columnPinning: { left: ['name'], right: [] } } }}
  />
);

export const WithFilters = () => <EditableTableWithStateV2 scenario='filters' />;

export const WithPinnedColumns = () => <EditableTableWithStateV2 rowCount={50} pinnedColumns />;

export const WithClearAllFilters = () => <EditableTableWithStateV2 scenario='clearAllFilters' />;

export const WithOccupationFilter = () => <EditableTableWithStateV2 scenario='occupationFilter' />;

export const WithSavedFilters = () => (
  <EditableTableV2
    clearAllFiltersLabel='Clear filters'
    columns={[
      { id: 'name', header: 'Project', accessorKey: 'name' },
      {
        id: 'status',
        header: 'Status',
        accessorKey: 'status',
        filterVariant: 'select',
        filterSelectOptions: [
          { value: 'active', label: 'In progress' },
          { value: 'closed', label: 'Completed' },
        ],
      },
      { id: 'date', header: 'Start date', accessorKey: 'date', filterVariant: 'date-range' },
    ]}
    data={[
      { name: 'Riverside', status: 'active', date: '2025-01-10' },
      { name: 'Hillside', status: 'closed', date: '2025-01-20' },
      { name: 'Lakeside', status: 'active', date: '2025-02-01' },
    ]}
    enableColumnFilters
    enablePagination={false}
    showColumnFilters
    tableOptions={{
      initialState: {
        columnFilters: [
          { id: 'status', value: 'active' },
          { id: 'date', value: ['2025-01-01T00:00:00Z', '2025-01-31T23:59:59Z'] },
        ],
      },
    }}
  />
);

export const WithoutPagination = () => <EditableTableWithStateV2 scenario='withoutPagination' rowCount={20} />;

export const WithRowSelection = () => (
  <EditableTableV2
    clearAllFiltersLabel='Clear'
    columns={[
      { id: 'name', header: 'Name', accessorKey: 'name' },
      { id: 'occupation', header: 'Occupation', accessorKey: 'occupation' },
    ]}
    data={createRows(4)}
    renderToolbarAlertBannerContent={({ selectedAlert, table }) => (
      <Box display='flex' alignItems='center' gap={2}>
        {selectedAlert}
        <Button onClick={() => table.resetRowSelection(true)}>Archive selected</Button>
      </Box>
    )}
    tableOptions={{
      enableRowSelection: true,
      getRowId: (row) => row.id,
      initialState: { rowSelection: { '0': true, '2': true } },
    }}
  />
);

const CreationExample = ({ open = false }: { open?: boolean }) => {
  const newRow = { id: 'new', name: '' };
  const [creatingRow, setCreatingRow] = useState<{ id: string; name: string } | null>(open ? newRow : null);
  const [rows, setRows] = useState([{ id: 'existing', name: 'Acacia' }]);
  return (
    <EditableTableV2
      clearAllFiltersLabel='Clear'
      enablePagination={false}
      data={rows}
      creatingRow={creatingRow}
      canSaveCreatingRow={!!creatingRow?.name.trim()}
      onCreatingRowCancel={() => setCreatingRow(null)}
      onCreatingRowSave={(row) => {
        setRows((previous) => [...previous, { ...row, id: String(previous.length) }]);
        setCreatingRow(null);
      }}
      columns={[
        {
          id: 'name',
          header: 'Species',
          accessorKey: 'name',
          renderDraftCell: ({ row, isSaving }) => (
            <TextField
              size='small'
              value={row.original.name}
              disabled={isSaving}
              slotProps={{ htmlInput: { 'aria-label': 'Species name' } }}
              onChange={(event) => setCreatingRow({ ...row.original, name: event.target.value })}
            />
          ),
        },
      ]}
      renderBottomToolbarCustomActions={({ draft }) =>
        draft ? (
          <Box display='flex' gap={1}>
            <Button disabled={!draft.canSave} onClick={() => void draft.save()}>
              Save
            </Button>
            <Button disabled={draft.isSaving} onClick={draft.cancel}>
              Cancel
            </Button>
          </Box>
        ) : (
          <Button onClick={() => setCreatingRow(newRow)}>Add species</Button>
        )
      }
    />
  );
};

export const WithAddRow = () => <CreationExample />;
export const WithOpenDraft = () => <CreationExample open />;

type Item = { id: string; name: string; status: string; target: number };

export const Editable = () => {
  const [data, setData] = useState<Item[]>(
    Array.from({ length: 30 }, (_, index) => ({
      id: String(index),
      name: `Indicator ${index}`,
      status: 'Active',
      target: index,
    }))
  );
  const columns = useMemo<EditableTableColumnV2<Item>[]>(() => {
    const onSave = (row: Item, value: unknown, id: string) =>
      setData((previous) =>
        previous.map((item) => (item.id === row.id ? { ...item, [id]: id === 'target' ? Number(value) : value } : item))
      );
    return [
      { id: 'name', header: 'Indicator', accessorKey: 'name', filterVariant: 'text', editConfig: { onSave } },
      {
        id: 'status',
        header: 'Status',
        accessorKey: 'status',
        filterVariant: 'select',
        filterSelectOptions: ['Active', 'Complete'],
        editConfig: {
          onSave,
          editVariant: 'select',
          selectOptions: [
            { label: 'Active', value: 'Active' },
            { label: 'Complete', value: 'Complete' },
          ],
        },
      },
      {
        id: 'target',
        header: 'Target',
        accessorKey: 'target',
        filterVariant: 'range',
        Cell: ({ cell }) => <strong>{Number(cell.getValue()).toFixed(2)}</strong>,
        editConfig: { onSave },
      },
    ];
  }, []);
  return (
    <EditableTableV2
      columns={columns}
      data={data}
      clearAllFiltersLabel='Clear all filters'
      enableEditing
      enableGlobalFilter
      enableColumnFilters
      showColumnFiltersButton
      enableColumnOrdering
      enableColumnPinning
      stickyFilters
      storageKey='editable-table-v2-story'
      tableOptions={{
        getRowId: (row) => row.id,
        initialState: { columnPinning: { left: ['name'], right: ['target'] } },
      }}
    />
  );
};

const openFilters = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const button = within(canvasElement).getByRole('button', { name: 'Show/Hide filters' });
  await userEvent.click(button);
  await userEvent.unhover(button);
  button.blur();
};

WithFilters.play = openFilters;
WithClearAllFilters.play = openFilters;
WithOccupationFilter.play = openFilters;
Editable.play = openFilters;
