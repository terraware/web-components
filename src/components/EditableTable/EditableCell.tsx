import React, { useRef, useState } from 'react';

import { Alert, Box, MenuItem, TextField } from '@mui/material';

import { useStrings } from '../../strings';
import { EditableTableCell, EditableTableColumn, EditableTableRowData } from './types';

type Props<TData extends EditableTableRowData> = {
  cell: EditableTableCell<TData>;
  column: EditableTableColumn<TData>;
  onClose: () => void;
};

const EditableCell = <TData extends EditableTableRowData>({ cell, column, onClose }: Props<TData>) => {
  const strings = useStrings();
  const [value, setValue] = useState(() => cell.getValue<string | number | null>() ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const finished = useRef(false);
  const config = column.editConfig;

  const cancel = () => {
    if (!isSaving) {
      finished.current = true;
      onClose();
    }
  };

  const save = async (nextValue: unknown) => {
    if (finished.current) {
      return;
    }
    finished.current = true;
    setIsSaving(true);
    setFailed(false);
    try {
      await config?.onSave?.(cell.row.original, nextValue, column.id);
      onClose();
    } catch {
      finished.current = false;
      setFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Box onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
      {config?.editVariant === 'custom' && config.customEditComponent ? (
        config.customEditComponent({ ...cell.getContext(), isEditing: true, isCreating: false, save, cancel, isSaving })
      ) : (
        <TextField
          autoFocus
          fullWidth
          size='small'
          select={config?.editVariant === 'select'}
          value={value}
          disabled={isSaving}
          error={failed}
          slotProps={{ htmlInput: { 'aria-label': column.header } }}
          onChange={(event) => setValue(event.target.value)}
          onBlur={() => void save(value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
              return;
            }
            if (event.key === 'Enter' && config?.editVariant !== 'select') {
              event.preventDefault();
              void save(value);
            } else if (event.key === 'Escape') {
              event.preventDefault();
              cancel();
            }
          }}
        >
          {config?.editVariant === 'select' &&
            config.selectOptions?.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
        </TextField>
      )}
      {failed && <Alert severity='error'>{strings.UNABLE_TO_SAVE_CHANGES_PLEASE_TRY_AGAIN}</Alert>}
    </Box>
  );
};

export default EditableCell;
