import type { ColumnFiltersState, ColumnOrderState, ColumnVisibilityState, SortingState } from '@tanstack/react-table';

import { getColumnPinPositionV2, setColumnPinningV2, toPublicPinning } from './pinning';
import type { EditableTableColumnPinningV2, EditableTableFilterSelectOption, EditableTableInstanceV2 } from './types';

export type EditableTableInstance<TData extends object> = EditableTableInstanceV2<TData>;

export type EditableTableToolbarContext<TData extends object> = { table: EditableTableInstance<TData> };

export type TableSettings = {
  columnFilters: ColumnFiltersState;
  columnOrder: ColumnOrderState;
  columnPinning: EditableTableColumnPinningV2;
  columnVisibility: ColumnVisibilityState;
  globalFilter: string;
  sorting: SortingState;
};

export type TableSettingsColumn = {
  id: string;
  header: string;
  filterVariant?: string;
  filterSelectOptions?: EditableTableFilterSelectOption[];
  isVisible: boolean;
  pinned: 'left' | 'right' | false;
};

export const isDataColumnId = (columnId: string) => !columnId.startsWith('mrt-');

const readSettings = (state: Partial<TableSettings>): TableSettings => ({
  columnFilters: state.columnFilters ?? [],
  columnOrder: state.columnOrder ?? [],
  columnPinning: state.columnPinning ?? {},
  columnVisibility: state.columnVisibility ?? {},
  globalFilter: state.globalFilter ?? '',
  sorting: state.sorting ?? [],
});

export const getTableSettings = <TData extends object>(table: EditableTableInstance<TData>): TableSettings => {
  const state = table.store.get();

  return readSettings({ ...state, columnPinning: toPublicPinning(state.columnPinning) });
};

export const getInitialTableSettings = <TData extends object>(table: EditableTableInstance<TData>): TableSettings =>
  readSettings({
    ...table.initialState,
    columnPinning: toPublicPinning(table.initialState.columnPinning),
  });

export const applyTableSettings = <TData extends object>(
  table: EditableTableInstance<TData>,
  settings: Partial<TableSettings>
): void => {
  if (settings.columnFilters !== undefined) {
    table.setColumnFilters(settings.columnFilters);
  }
  if (settings.columnOrder !== undefined) {
    table.setColumnOrder(settings.columnOrder.filter(isDataColumnId));
  }
  if (settings.columnPinning !== undefined) {
    setColumnPinningV2(table, settings.columnPinning);
  }
  if (settings.columnVisibility !== undefined) {
    table.setColumnVisibility(settings.columnVisibility);
  }
  if (settings.globalFilter !== undefined) {
    table.setGlobalFilter(settings.globalFilter);
  }
  if (settings.sorting !== undefined) {
    table.setSorting(settings.sorting);
  }
};

export const getTableColumns = <TData extends object>(
  table: EditableTableInstance<TData>,
  order: 'definition' | 'display'
): TableSettingsColumn[] =>
  (order === 'definition'
    ? table.getAllFlatColumns().filter((column) => !column.columns?.length)
    : table.getAllLeafColumns()
  ).map((column) => ({
    id: column.id,
    header: typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id,
    ...column.columnDef.meta,
    isVisible: column.getIsVisible(),
    pinned: getColumnPinPositionV2(column),
  }));

export const getVisibleTableColumns = <TData extends object>(
  table: EditableTableInstance<TData>
): TableSettingsColumn[] => {
  const columns = getTableColumns(table, 'display');
  const ids = [
    ...table.getStartVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getEndVisibleLeafColumns(),
  ].map((column) => column.id);

  return ids.map((id) => columns.find((column) => column.id === id)!);
};
