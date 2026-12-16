import { ReactNode } from 'react';

import {
  Cell,
  ColumnDef,
  ColumnFiltersState,
  ColumnOrderState,
  ColumnVisibilityState,
  FilterFn,
  PaginationState,
  SortingState,
  Table,
  TableOptions,
  Updater,
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  metaHelper,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/react-table';

export type EditableTableFilterSelectOption = string | { value: string; label: string };

type ColumnFilterVariant = 'text' | 'select' | 'multi-select' | 'range' | 'date-range';

type ColumnFilterMeta = {
  filterVariant?: ColumnFilterVariant;
  filterSelectOptions?: EditableTableFilterSelectOption[];
};

export const editableTableFeatures = tableFeatures({
  columnMeta: metaHelper<ColumnFilterMeta>(),
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns,
  sortFns,
});

type Features = typeof editableTableFeatures;
export type EditableTableRowData = Record<string, any>;
export type EditableTableColumnFiltersState = ColumnFiltersState;
export type EditableTableColumnOrderState = ColumnOrderState;
export type EditableTableColumnVisibilityState = ColumnVisibilityState;
export type EditableTableDensity = 'compact' | 'comfortable' | 'spacious';
export type EditableTablePaginationState = PaginationState;
export type EditableTableRowSelectionState = Record<string, boolean>;
export type EditableTableSortingState = SortingState;
export type EditableTableCell<TData extends EditableTableRowData> = Cell<Features, TData>;
export type EditableTableInstance<TData extends EditableTableRowData> = Table<Features, TData>;
export type EditableTableColumnPinning = { left?: string[]; right?: string[] };
export type EditableTableColumnFilterFn<TData extends EditableTableRowData> = (
  row: TData,
  columnId: string,
  filterValue: any
) => boolean;
export type EditableTableGlobalFilterFn<TData extends EditableTableRowData> = FilterFn<Features, TData>;

export type EditableTableOptions<TData extends EditableTableRowData> = Partial<
  Omit<
    TableOptions<Features, TData>,
    'features' | 'columns' | 'data' | 'initialState' | 'state' | 'onColumnPinningChange' | 'onRowSelectionChange'
  >
> & {
  initialState?: Omit<NonNullable<TableOptions<Features, TData>['initialState']>, 'columnPinning' | 'rowSelection'> & {
    columnPinning?: EditableTableColumnPinning;
    rowSelection?: EditableTableRowSelectionState;
  };
  state?: Omit<NonNullable<TableOptions<Features, TData>['state']>, 'columnPinning' | 'rowSelection'> & {
    columnPinning?: EditableTableColumnPinning;
    rowSelection?: EditableTableRowSelectionState;
  };
  onColumnPinningChange?: (updater: Updater<EditableTableColumnPinning>) => void;
  onRowSelectionChange?: (updater: Updater<EditableTableRowSelectionState>) => void;
  enableSelectAll?: boolean;
  selectAllMode?: 'page' | 'all';
};

export type EditableTableCellContext<TData extends EditableTableRowData> = {
  cell: { getValue: () => unknown };
  row: { original: TData };
  column: { id: string };
  isEditing?: boolean;
  isCreating?: boolean;
  table?: EditableTableInstance<TData>;
  renderedCellValue?: ReactNode;
};

export type EditableTableEditContext<TData extends EditableTableRowData> = EditableTableCellContext<TData> & {
  save: (value: unknown) => Promise<void>;
  cancel: () => void;
  isSaving: boolean;
};

export type EditableTableDraftCellContext<TData extends EditableTableRowData> = {
  row: { id: 'mrt-row-create'; original: TData };
  column: { id: string };
  isEditing: true;
  isCreating: true;
  isSaving: boolean;
};

type Renderer<TContext, TResult = ReactNode> = { render(context: TContext): TResult }['render'];

export type ColumnEditConfig<TData extends EditableTableRowData> = {
  /** Function to call when a cell value is saved (on blur) */
  onSave?: (row: TData, value: any, columnId: string) => void | Promise<void>;
  /** Edit variant: 'text' (default), 'select', or 'custom' */
  editVariant?: 'text' | 'select' | 'custom';
  /** Options for select variant */
  selectOptions?: { label: string; value: string | number }[];
  /** Custom edit component */
  customEditComponent?: Renderer<EditableTableEditContext<TData>>;
};

export type EditableTableColumn<TData extends EditableTableRowData> = {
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
  enableEditing?: boolean | Renderer<{ original: TData; id: string }, boolean>;
  /** Whether the column can be hidden */
  enableHiding?: boolean;
  enableSorting?: boolean;
  enableColumnDragging?: boolean;
  enableColumnActions?: boolean;
  enableGlobalFilter?: boolean;
  enableFilterMatchHighlighting?: boolean;
  /** Edit configuration for this column */
  editConfig?: ColumnEditConfig<TData>;
  /** Custom cell renderer */
  Cell?: Renderer<EditableTableCellContext<TData>>;
  renderDraftCell?: Renderer<EditableTableDraftCellContext<TData>>;
  /** Filter variant: 'text', 'select', 'multi-select', 'range', 'date-range' */
  filterVariant?: ColumnFilterVariant;
  /** Options for select/multi-select filters */
  filterSelectOptions?: EditableTableFilterSelectOption[];
  /** Custom filter function */
  filterFn?: 'fuzzy' | 'between' | 'arrIncludesSome' | EditableTableColumnFilterFn<TData>;
  /** Custom sorting function */
  sortingFn?: ColumnDef<Features, TData>['sortFn'];
  sortFn?: ColumnDef<Features, TData>['sortFn'];
  sortUndefined?: ColumnDef<Features, TData>['sortUndefined'];
};
