import React, { type JSX, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, MenuItem, SxProps, TableContainerProps, TextField, useTheme } from '@mui/material';
import {
  MaterialReactTable as MRTTable,
  MRT_Cell,
  MRT_Column,
  MRT_ColumnDef,
  MRT_ColumnFiltersState,
  MRT_Row,
  MRT_TableInstance,
  MRT_TableOptions,
  MRT_ToolbarInternalButtons,
  useMaterialReactTable,
} from 'material-react-table';

import Button from '../Button/Button';
import CustomCellEditor from './CustomCellEditor';
import type { EditableTableEditContext } from './contexts';

export type { EditableTableCellContext, EditableTableEditContext } from './contexts';

const isStoredFilter = (filter: unknown): filter is MRT_ColumnFiltersState[number] =>
  typeof filter === 'object' && filter !== null && 'id' in filter && typeof filter.id === 'string' && 'value' in filter;

const isActiveFilter = (filter: { id: string; value: unknown }): boolean => {
  if (!filter.value) {
    return false;
  }
  if (Array.isArray(filter.value)) {
    return filter.value.some((v: unknown) => v !== null && v !== undefined && v !== '');
  }

  return filter.value !== null && filter.value !== undefined && filter.value !== '';
};

export type ColumnEditConfig<TData extends Record<string, any>> = {
  /** Function to call when a cell value is saved (on blur) */
  onSave?: (row: TData, value: any, columnId: string) => void | Promise<void>;
  /** Edit variant: 'text' (default), 'select', or 'custom' */
  editVariant?: 'text' | 'select' | 'custom';
  /** Options for select variant */
  selectOptions?: { label: string; value: string | number }[];
  /** Custom edit component */
  customEditComponent?: (
    props: EditableTableEditContext<TData> & {
      cell: MRT_Cell<TData>;
      row: MRT_Row<TData>;
      column: MRT_Column<TData>;
      table: MRT_TableInstance<TData>;
    }
  ) => ReactNode;
};

export type EditableTableFilterSelectOption = string | { value: string; label: string };

export type EditableTableColumn<TData extends Record<string, any>> = {
  id: string;
  /** Column header text */
  header: string;
  /** Key to access data in row object */
  accessorKey?: keyof TData;
  /** Custom accessor function for computed values */
  accessorFn?: (row: TData) => any;
  /** Width of the column in pixels */
  size?: number;
  /** Whether the column is editable. Can be a boolean or a function that receives the row and returns a boolean */
  enableEditing?: boolean | ((row: MRT_Row<TData>) => boolean);
  /** Whether the column can be hidden */
  enableHiding?: boolean;
  enableSorting?: boolean;
  enableColumnDragging?: boolean;
  enableColumnActions?: boolean;
  /** Edit configuration for this column */
  editConfig?: ColumnEditConfig<TData>;
  /** Custom cell renderer */
  Cell?: (props: { cell: MRT_Cell<TData>; row: MRT_Row<TData>; column: MRT_Column<TData> }) => ReactNode;
  /** Filter variant: 'text', 'select', 'multi-select', 'range', 'date-range' */
  filterVariant?: 'text' | 'select' | 'multi-select' | 'range' | 'date-range';
  /** Options for select/multi-select filters */
  filterSelectOptions?: EditableTableFilterSelectOption[];
  /** Custom filter function */
  filterFn?: 'fuzzy' | 'between' | 'arrIncludesSome' | ((row: TData, columnId: string, filterValue: any) => boolean);
  /** Custom sorting function */
  sortingFn?: MRT_ColumnDef<TData>['sortingFn'];
};

export type EditableTableProps<TData extends Record<string, any>> = {
  /** Label for the "Clear All Filters" button */
  clearAllFiltersLabel: string;
  /** Array of column definitions */
  columns: EditableTableColumn<TData>[];
  /** Array of data rows */
  data: TData[];
  /** Whether to show a "Clear All Filters" button when filters are active (default: true) */
  enableClearAllFilters?: boolean;
  /** Whether to enable editing (default: false) */
  enableEditing?: boolean;
  /** Whether to enable column ordering (default: false) */
  enableColumnOrdering?: boolean;
  enableColumnDragging?: boolean;
  enableColumnActions?: boolean;
  enableHiding?: boolean;
  showDensityButton?: boolean;
  showFullScreenButton?: boolean;
  /** Whether to enable column pinning (default: false) */
  enableColumnPinning?: boolean;
  /** Whether to enable sorting (default: true) */
  enableSorting?: boolean;
  /** Whether to enable global filter/search (default: false) */
  enableGlobalFilter?: boolean;
  positionGlobalFilter?: 'left' | 'right';
  /** Whether to enable column filters (default: false) */
  enableColumnFilters?: boolean;
  /** Whether to persist column filters in localStorage (default: false) */
  stickyFilters?: boolean;
  /** Unique storage key for persisting filters (required if stickyFilters is true) */
  storageKey?: string;
  /** Whether to enable pagination (default: true) */
  enablePagination?: boolean;
  /** Whether to show the bottom toolbar (default: true) */
  enableBottomToolbar?: boolean;
  /** Whether to show the top toolbar (default: true) */
  enableTopToolbar?: boolean;
  initialSorting?: { id: string; desc: boolean }[];
  /** Callback fired after all filters are cleared */
  onClearAllFilters?: () => void;
  /** Callback when a row is clicked */
  onRowClick?: (row: TData) => void;
  /** Custom toolbar actions */
  renderToolbarInternalActions?: (props: { table: MRT_TableInstance<TData> }) => ReactNode;
  renderTopToolbarCustomActions?: (props: { table: MRT_TableInstance<TData> }) => ReactNode;
  renderBottomToolbarCustomActions?: MRT_TableOptions<TData>['renderBottomToolbarCustomActions'];
  muiTableHeadCellProps?: MRT_TableOptions<TData>['muiTableHeadCellProps'];
  muiTableBodyCellProps?: MRT_TableOptions<TData>['muiTableBodyCellProps'];
  containerProps?: TableContainerProps;
  sx?: SxProps;
  /** Additional MRT table options to override defaults */
  tableOptions?: Partial<MRT_TableOptions<TData>>;
};

export default function EditableTable<TData extends Record<string, any>>({
  clearAllFiltersLabel,
  columns,
  data,
  enableClearAllFilters = true,
  enableEditing = false,
  enableColumnOrdering = false,
  enableColumnDragging,
  enableColumnActions,
  enableHiding,
  showDensityButton,
  showFullScreenButton,
  enableColumnPinning = false,
  enableSorting = true,
  enableGlobalFilter = false,
  positionGlobalFilter = 'left',
  enableColumnFilters = false,
  stickyFilters = false,
  storageKey,
  enablePagination = true,
  enableBottomToolbar = true,
  enableTopToolbar = true,
  initialSorting,
  onClearAllFilters,
  onRowClick,
  renderToolbarInternalActions,
  renderTopToolbarCustomActions,
  renderBottomToolbarCustomActions,
  muiTableHeadCellProps,
  muiTableBodyCellProps,
  containerProps,
  sx,
  tableOptions = {},
}: EditableTableProps<TData>): JSX.Element {
  const theme = useTheme();

  const filtersEnabled = enableColumnFilters || enableGlobalFilter;
  const showClearAllFilters = enableClearAllFilters && filtersEnabled;

  // Sticky column filters - load from localStorage (only if stickyFilters is enabled)
  const [columnFilters, setColumnFilters] = useState<MRT_ColumnFiltersState>(() => {
    if (!stickyFilters || !storageKey) {
      return [];
    }

    const initialFilters = tableOptions.initialState?.columnFilters ?? [];
    try {
      const saved = localStorage.getItem(`${storageKey}_columnFilters`);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);

        if (Array.isArray(parsed) && parsed.every(isStoredFilter)) {
          return parsed.filter(isActiveFilter);
        }
      }
    } catch (error) {
      console.error('Error loading column filters:', error);
    }
    return initialFilters;
  });

  // Save column filters to localStorage when they change
  useEffect(() => {
    if (!stickyFilters || !storageKey) {
      return;
    }

    try {
      // Filter out any filters with null or empty values before saving
      const validFilters = columnFilters.filter(isActiveFilter);
      localStorage.setItem(`${storageKey}_columnFilters`, JSON.stringify(validFilters));
    } catch (error) {
      console.error('Error saving column filters:', error);
    }
  }, [columnFilters, stickyFilters, storageKey]);

  // Convert simplified column definitions to MRT column definitions
  const mrtColumns = useMemo<MRT_ColumnDef<TData>[]>(() => {
    return columns.map((col) => {
      const mrtCol: MRT_ColumnDef<TData> = {
        id: col.id,
        header: col.header,
        accessorKey: col.accessorKey as string,
        accessorFn: col.accessorFn,
        size: col.size,
        enableEditing: col.enableEditing ?? enableEditing,
        enableHiding: col.enableHiding ?? true,
        ...(col.enableSorting !== undefined && { enableSorting: col.enableSorting }),
        ...(col.enableColumnDragging !== undefined && { enableColumnDragging: col.enableColumnDragging }),
        ...(col.enableColumnActions !== undefined && { enableColumnActions: col.enableColumnActions }),
        Cell: col.Cell,
        filterVariant: col.filterVariant,
        filterSelectOptions: col.filterSelectOptions,
        filterFn: col.filterFn as any,
        enableColumnFilter: col.filterVariant !== undefined,
      };
      if (col.sortingFn) {
        // The underlying library must be checking for the existence of the `sortingFn` key, because even
        // `sortingFn: undefined` doesn't work, so have to conditionally add it
        mrtCol.sortingFn = col.sortingFn;
      }

      // Handle edit configuration
      if (col.editConfig) {
        const { editVariant = 'text', selectOptions, customEditComponent, onSave } = col.editConfig;

        if (editVariant === 'custom' && customEditComponent) {
          mrtCol.Edit = ({ cell, table }) => (
            <CustomCellEditor key={cell.id} cell={cell} table={table} config={col.editConfig!} />
          );
        } else if (editVariant === 'select' && selectOptions) {
          mrtCol.editVariant = 'select';
          mrtCol.editSelectOptions = selectOptions;
          const SelectEditComponent = ({
            cell,
            row,
            table: iTable,
          }: {
            cell: MRT_Cell<TData>;
            row: MRT_Row<TData>;
            table: MRT_TableInstance<TData>;
          }) => {
            const [value, setValue] = React.useState(cell.getValue() || '');

            const handleSave = useCallback(() => {
              if (onSave) {
                void onSave(row.original, value, col.id);
              }
              iTable.setEditingCell(null);
            }, [value]);

            return (
              <TextField
                select
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onBlur={handleSave}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSave();
                  } else if (e.key === 'Escape') {
                    iTable.setEditingCell(null);
                  }
                }}
                size='small'
                fullWidth
              >
                {selectOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            );
          };
          mrtCol.Edit = SelectEditComponent;
        } else {
          // Default text input with onBlur save
          mrtCol.muiEditTextFieldProps = ({ row }: { row: MRT_Row<TData> }) => ({
            onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
              if (onSave) {
                const value = event.target.value;
                // eslint-disable-next-line react/prop-types
                void onSave(row.original, value, col.id);
              }
            },
          });
        }
      }

      return mrtCol;
    });
  }, [columns, enableEditing]);

  const initialStateConfig = {
    ...(initialSorting ? { sorting: initialSorting } : {}),
    ...(enableColumnFilters ? { showColumnFilters: true } : {}),
    ...(enableGlobalFilter ? { showGlobalFilter: true } : {}),
  };

  const handleClearAllFilters = useCallback(
    (tbl: MRT_TableInstance<TData>) => {
      tbl.resetColumnFilters();
      if (enableGlobalFilter) {
        tbl.resetGlobalFilter();
      }
      setColumnFilters([]);
      if (storageKey) {
        localStorage.removeItem(`${storageKey}_columnFilters`);
      }
      onClearAllFilters?.();
    },
    [enableGlobalFilter, storageKey, onClearAllFilters]
  );

  const consumerRenderTopToolbarCustomActions =
    tableOptions.renderTopToolbarCustomActions ?? renderTopToolbarCustomActions;
  const consumerRenderToolbarInternalActions =
    renderToolbarInternalActions ?? tableOptions?.renderToolbarInternalActions;

  const composedRenderToolbarInternalActions = useCallback(
    ({ table: tbl }: { table: MRT_TableInstance<TData> }) => {
      const state = tbl.getState();
      const hasColumnFilters = state.columnFilters.some(isActiveFilter);
      const hasGlobalFilter = enableGlobalFilter && !!state.globalFilter;
      const hasActiveFilters = hasColumnFilters || hasGlobalFilter;

      return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {showClearAllFilters && hasActiveFilters && (
            <Button
              onClick={() => handleClearAllFilters(tbl)}
              label={clearAllFiltersLabel}
              priority='ghost'
              size='small'
            />
          )}
          {consumerRenderToolbarInternalActions && consumerRenderToolbarInternalActions({ table: tbl })}
        </Box>
      );
    },
    [
      showClearAllFilters,
      consumerRenderToolbarInternalActions,
      enableGlobalFilter,
      handleClearAllFilters,
      clearAllFiltersLabel,
    ]
  );

  const table = useMaterialReactTable({
    columns: mrtColumns,
    data,
    editDisplayMode: 'cell',
    enableColumnOrdering,
    enableColumnDragging,
    enableColumnActions,
    enableHiding,
    enableDensityToggle: showDensityButton,
    enableFullScreenToggle: showFullScreenButton,
    muiTableHeadCellProps,
    muiTableBodyCellProps,
    muiTableContainerProps: containerProps,
    enableColumnPinning,
    enableEditing,
    enableSorting,
    enableGlobalFilter,
    enableColumnFilters,
    enableFilters: enableColumnFilters || enableGlobalFilter,
    enablePagination,
    enableBottomToolbar: (enablePagination || !!renderBottomToolbarCustomActions) && enableBottomToolbar,
    renderBottomToolbarCustomActions,
    enableTopToolbar,
    positionGlobalFilter: enableGlobalFilter ? positionGlobalFilter : undefined,
    ...(Object.keys(initialStateConfig).length > 0 ? { initialState: initialStateConfig } : {}),
    muiTableBodyProps: {
      sx: {
        '& tr:nth-of-type(odd) > td': {
          backgroundColor: theme.palette.TwClrBaseGray025 || theme.palette.grey[50],
        },
      },
    },
    muiTablePaperProps: {
      elevation: 0,
    },
    muiTableBodyRowProps: ({ row }) => ({
      // eslint-disable-next-line react/prop-types
      onClick: onRowClick ? () => onRowClick(row.original) : undefined,
      sx: {
        cursor: onRowClick ? 'pointer' : 'default',
        '& td': {
          borderBottom: 'none',
        },
      },
    }),
    // Merge any additional table options
    ...tableOptions,
    // These must come after ...tableOptions to avoid being overridden
    renderToolbarInternalActions: composedRenderToolbarInternalActions,
    ...(consumerRenderTopToolbarCustomActions
      ? {
          renderTopToolbarCustomActions: consumerRenderTopToolbarCustomActions,
        }
      : {}),
    // Add sticky filters state if enabled
    ...(stickyFilters && storageKey
      ? {
          state: {
            ...tableOptions?.state,
            columnFilters,
          },
          onColumnFiltersChange: setColumnFilters,
        }
      : {}),
  });

  return (
    <Box minHeight='160px' padding={2} sx={sx}>
      <MRTTable table={table} />
    </Box>
  );
}
