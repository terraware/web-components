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

import type { ColumnEditConfig, EditableTableColumn } from '../EditableTable';
import type { EditableTableCellContext, EditableTableEditContext } from '../EditableTable/contexts';
import type { EditableTableInstance } from '../EditableTable/tableSettings';

type ColumnFilterMeta = Pick<EditableTableColumn<object>, 'filterVariant' | 'filterSelectOptions'>;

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
  table?: EditableTableInstance<TData>;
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

export type EditableTableColumnV2<TData extends object> = Omit<
  EditableTableColumn<TData>,
  'Cell' | 'enableEditing' | 'editConfig'
> & {
  enableGlobalFilter?: boolean;
  enableFilterMatchHighlighting?: boolean;
  enableEditing?: boolean | Renderer<{ original: TData; id: string }, boolean>;
  Cell?: Renderer<EditableTableCellContextV2<TData>>;
  renderDraftCell?: Renderer<EditableTableDraftCellContextV2<TData>>;
  sortFn?: ColumnDef<Features, TData>['sortFn'];
  sortUndefined?: ColumnDef<Features, TData>['sortUndefined'];
  editConfig?: Omit<ColumnEditConfig<TData>, 'customEditComponent'> & {
    customEditComponent?: Renderer<EditableTableEditContextV2<TData>>;
  };
};
