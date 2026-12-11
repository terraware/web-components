import { ReactNode } from 'react';

import {
  Cell,
  ColumnDef,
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
export type EditableTableCell<TData extends object> = Cell<Features, TData>;
export type EditableTableInstance<TData extends object> = Table<Features, TData>;
export type EditableTableColumnPinning = { left?: string[]; right?: string[] };
type RowSelection = Record<string, boolean>;

export type EditableTableOptions<TData extends object> = Partial<
  Omit<
    TableOptions<Features, TData>,
    'features' | 'columns' | 'data' | 'initialState' | 'state' | 'onColumnPinningChange' | 'onRowSelectionChange'
  >
> & {
  initialState?: Omit<NonNullable<TableOptions<Features, TData>['initialState']>, 'columnPinning' | 'rowSelection'> & {
    columnPinning?: EditableTableColumnPinning;
    rowSelection?: RowSelection;
  };
  state?: Omit<NonNullable<TableOptions<Features, TData>['state']>, 'columnPinning' | 'rowSelection'> & {
    columnPinning?: EditableTableColumnPinning;
    rowSelection?: RowSelection;
  };
  onColumnPinningChange?: (updater: Updater<EditableTableColumnPinning>) => void;
  onRowSelectionChange?: (updater: Updater<RowSelection>) => void;
  enableSelectAll?: boolean;
  selectAllMode?: 'page' | 'all';
};

export type EditableTableCellContext<TData extends object> = {
  cell: { getValue: () => unknown };
  row: { original: TData };
  column: { id: string };
  isEditing?: boolean;
  isCreating?: boolean;
  table?: EditableTableInstance<TData>;
  renderedCellValue?: ReactNode;
};

export type EditableTableEditContext<TData extends object> = EditableTableCellContext<TData> & {
  save: (value: unknown) => Promise<void>;
  cancel: () => void;
  isSaving: boolean;
};

export type EditableTableDraftCellContext<TData extends object> = {
  row: { id: 'mrt-row-create'; original: TData };
  column: { id: string };
  isEditing: true;
  isCreating: true;
  isSaving: boolean;
};

type Renderer<TContext, TResult = ReactNode> = { render(context: TContext): TResult }['render'];

export type ColumnEditConfig<TData extends object> = {
  /** Function to call when a cell value is saved (on blur) */
  onSave?: (row: TData, value: any, columnId: string) => void | Promise<void>;
  /** Edit variant: 'text' (default), 'select', or 'custom' */
  editVariant?: 'text' | 'select' | 'custom';
  /** Options for select variant */
  selectOptions?: { label: string; value: string | number }[];
  /** Custom edit component */
  customEditComponent?: Renderer<EditableTableEditContext<TData>>;
};

export type EditableTableColumn<TData extends object> = {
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
  filterFn?: 'fuzzy' | 'between' | 'arrIncludesSome' | ((row: TData, columnId: string, filterValue: any) => boolean);
  /** Custom sorting function */
  sortingFn?: ColumnDef<Features, TData>['sortFn'];
  sortFn?: ColumnDef<Features, TData>['sortFn'];
  sortUndefined?: ColumnDef<Features, TData>['sortUndefined'];
};
