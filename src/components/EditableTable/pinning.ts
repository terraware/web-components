import { Column, ColumnPinningState, Updater, functionalUpdate } from '@tanstack/react-table';

import {
  EditableTableColumnPinning,
  EditableTableInstance,
  EditableTableRowData,
  editableTableFeatures,
} from './types';

export const toInternalPinning = (pinning: EditableTableColumnPinning): ColumnPinningState => ({
  start: pinning.left ?? [],
  end: pinning.right ?? [],
});

export const toPublicPinning = (pinning: ColumnPinningState): EditableTableColumnPinning => ({
  left: pinning.start,
  right: pinning.end,
});

export const getColumnPinning = <TData extends EditableTableRowData>(
  table: EditableTableInstance<TData>
): EditableTableColumnPinning => toPublicPinning(table.store.get().columnPinning);

export const setColumnPinning = <TData extends EditableTableRowData>(
  table: EditableTableInstance<TData>,
  updater: Updater<EditableTableColumnPinning>
): void =>
  table.setColumnPinning((previous) => toInternalPinning(functionalUpdate(updater, toPublicPinning(previous))));

export const getColumnPinPosition = <TData extends EditableTableRowData>(
  column: Column<typeof editableTableFeatures, TData>
): 'left' | 'right' | false => {
  const position = column.getIsPinned();

  return position === 'start' ? 'left' : position === 'end' ? 'right' : false;
};
