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

export type EditableTableCellContext<TData extends object> = {
  cell: { getValue: () => unknown };
  row: { original: TData };
  column: { id: string };
};

export type EditableTableEditContext<TData extends object> = EditableTableCellContext<TData> & {
  save: (value: unknown) => Promise<void>;
  cancel: () => void;
  isSaving: boolean;
};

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
export type EditableTableCellV2<TData extends object> = Cell<Features, TData>;
export type EditableTableInstanceV2<TData extends object> = Table<Features, TData>;
export type EditableTableColumnPinningV2 = { left?: string[]; right?: string[] };
type RowSelection = Record<string, boolean>;

export type EditableTableOptionsV2<TData extends object> = Partial<
  Omit<
    TableOptions<Features, TData>,
    'features' | 'columns' | 'data' | 'initialState' | 'state' | 'onColumnPinningChange' | 'onRowSelectionChange'
  >
> & {
  initialState?: Omit<NonNullable<TableOptions<Features, TData>['initialState']>, 'columnPinning' | 'rowSelection'> & {
    columnPinning?: EditableTableColumnPinningV2;
    rowSelection?: RowSelection;
  };
  state?: Omit<NonNullable<TableOptions<Features, TData>['state']>, 'columnPinning' | 'rowSelection'> & {
    columnPinning?: EditableTableColumnPinningV2;
    rowSelection?: RowSelection;
  };
  onColumnPinningChange?: (updater: Updater<EditableTableColumnPinningV2>) => void;
  onRowSelectionChange?: (updater: Updater<RowSelection>) => void;
  enableSelectAll?: boolean;
  selectAllMode?: 'page' | 'all';
};
export type EditableTableCellContextV2<TData extends object> = EditableTableCellContext<TData> & {
  isEditing?: boolean;
  isCreating?: boolean;
  table?: EditableTableInstanceV2<TData>;
  renderedCellValue?: ReactNode;
};

export type EditableTableEditContextV2<TData extends object> = EditableTableEditContext<TData> &
  EditableTableCellContextV2<TData>;

export type EditableTableDraftCellContextV2<TData extends object> = {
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
  customEditComponent?: Renderer<EditableTableEditContextV2<TData>>;
};

export type EditableTableColumnV2<TData extends object> = {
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
  Cell?: Renderer<EditableTableCellContextV2<TData>>;
  renderDraftCell?: Renderer<EditableTableDraftCellContextV2<TData>>;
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

export type EditableTableColumn<TData extends object> = EditableTableColumnV2<TData>;
