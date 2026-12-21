import React, { ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { DragEndEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import {
  ArrowDownward,
  ClearAll,
  Close,
  FilterAlt,
  FilterList,
  FilterListOff,
  MoreVert,
  PushPin,
  Search,
  Sort,
  SyncAlt,
  ViewColumn,
  VisibilityOff,
} from '@mui/icons-material';
import {
  Alert,
  AlertProps,
  Box,
  Checkbox,
  Collapse,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  LinearProgress,
  ListItemIcon,
  MenuItem,
  Button as MuiButton,
  Paper,
  Select,
  Switch,
  SxProps,
  Table,
  TableBody,
  TableBodyProps,
  TableCell,
  TableCellProps,
  TableContainerProps,
  TableHead,
  TablePagination,
  TableRow,
  TableRowProps,
  TableSortLabel,
  TextField,
  Theme,
  Toolbar,
  ToolbarProps,
  Tooltip,
} from '@mui/material';
import { alpha, darken, lighten, useTheme } from '@mui/material/styles';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterLuxon } from '@mui/x-date-pickers/AdapterLuxon';
import {
  Column,
  ColumnDef,
  ColumnFiltersState,
  Row,
  RowSelectionState,
  constructRow,
  functionalUpdate,
  useTable,
} from '@tanstack/react-table';
import { DateTime } from 'luxon';

import { getLocale, useStrings } from '../../strings';
import Button from '../Button/Button';
import {
  ColumnDragBodyCell,
  ColumnDragHandle,
  ColumnDragMenu,
  ColumnDragTableContainer,
  DraggableColumnHeader,
  DraggableColumnItem,
} from './ColumnDragging';
import EditableCell from './EditableCell';
import {
  EditableTableShowHideColumnsButton,
  EditableTableToggleDensePaddingButton,
  EditableTableToggleFiltersButton,
  EditableTableToggleFullScreenButton,
  EditableTableToggleGlobalFilterButton,
  EditableTableToolbarRoot,
} from './ToolbarButtons';
import { filterTooltip } from './filterTooltip';
import { getFilterOptionLabel, getFilterOptionValue, toDateInputValue } from './filterValues';
import { namedFilterFns, namedSortFns } from './functions';
import { highlightValue } from './highlightValue';
import { toInternalPinning, toPublicPinning } from './pinning';
import type { EditableTableToolbarContext } from './tableSettings';
import {
  EditableTableCell,
  EditableTableColumn,
  EditableTableDensity,
  EditableTableInstance,
  EditableTableOptions,
  EditableTableRowData,
  EditableTableRowSelectionState,
  editableTableFeatures,
} from './types';

let fullScreenTableCount = 0;
let originalBodyOverflow = '';

export type {
  EditableTableDraftCellContext,
  EditableTableColumnPinning,
  EditableTableCell,
  EditableTableCellContext,
  EditableTableColumn,
  EditableTableEditContext,
  EditableTableInstance,
  EditableTableOptions,
} from './types';

type Callback<TArgs, TResult> = (args: TArgs) => TResult;
type SelectionBannerContext<TData extends EditableTableRowData> = {
  table: EditableTableInstance<TData>;
  selectedAlert: ReactNode;
  groupedAlert: null;
};
type DraftToolbarContext = {
  canSave: boolean;
  isSaving: boolean;
  save: () => Promise<void>;
  cancel: () => void;
};
const densities = ['compact', 'comfortable', 'spacious'] as const;
const selectionColumnId = 'mrt-row-select';
const normalizeSelection = (selection: EditableTableRowSelectionState): RowSelectionState =>
  Object.fromEntries(
    Object.keys(selection)
      .filter((id) => selection[id])
      .map((id) => [id, true as const])
  );

const selectionFirst = <T,>(items: T[], getId: (item: T) => string): T[] => {
  const index = items.findIndex((item) => getId(item) === selectionColumnId);

  return index > 0 ? [items[index], ...items.slice(0, index), ...items.slice(index + 1)] : items;
};

const useToolbarState = <T, TInitial>(controlled: T | undefined, initial: TInitial, onChange?: (value: T) => void) => {
  const [uncontrolled, setUncontrolled] = useState<T | TInitial>(initial);
  const update = (value: T) => {
    if (controlled === undefined) {
      setUncontrolled(value);
    }
    onChange?.(value);
  };

  return [controlled ?? uncontrolled, update] as const;
};

export type EditableTableProps<TData extends EditableTableRowData> = {
  clearAllFiltersLabel: string;
  columns: EditableTableColumn<TData>[];
  data: TData[];
  enableClearAllFilters?: boolean;
  enableEditing?: boolean;
  creatingRow?: TData | null;
  canSaveCreatingRow?: boolean;
  onCreatingRowSave?: (row: TData) => void | Promise<void>;
  onCreatingRowCancel?: () => void;
  enableColumnOrdering?: boolean;
  enableColumnDragging?: boolean;
  /** Override header dragging without changing the reorder controls in the columns menu. */
  enableHeaderColumnDragging?: boolean;
  enableColumnActions?: boolean;
  enableFilterByColumnMenuItem?: boolean;
  enableShowAllColumnsMenuItem?: boolean;
  showColumnsButton?: boolean;
  showGlobalFilterButton?: boolean;
  showColumnFiltersButton?: boolean;
  showColumnFilters?: boolean;
  onShowColumnFiltersChange?: (show: boolean) => void;
  showGlobalFilter?: boolean;
  onShowGlobalFilterChange?: (show: boolean) => void;
  density?: EditableTableDensity;
  onDensityChange?: (density: EditableTableDensity) => void;
  showDensityButton?: boolean;
  showFullScreenButton?: boolean;
  enableColumnPinning?: boolean;
  enableHiding?: boolean;
  enableSorting?: boolean;
  enableGlobalFilter?: boolean;
  positionGlobalFilter?: 'left' | 'right';
  enableFilterMatchHighlighting?: boolean;
  enableColumnFilters?: boolean;
  stickyFilters?: boolean;
  storageKey?: string;
  enablePagination?: boolean;
  enableBottomToolbar?: boolean;
  enableTopToolbar?: boolean;
  isLoading?: boolean;
  showLoadingProgress?: boolean;
  initialSorting?: { id: string; desc: boolean }[];
  onClearAllFilters?: () => void;
  onRowClick?: (row: TData) => void;
  renderToolbarInternalActions?: Callback<EditableTableToolbarContext<TData>, ReactNode>;
  renderTopToolbarCustomActions?: Callback<EditableTableToolbarContext<TData>, ReactNode>;
  renderBottomToolbarCustomActions?: Callback<
    EditableTableToolbarContext<TData> & { draft: DraftToolbarContext | null },
    ReactNode
  >;
  renderRowSelectionCheckbox?: Callback<{ row: TData; checkbox: ReactNode }, ReactNode>;
  positionToolbarAlertBanner?: 'top' | 'bottom' | 'none';
  renderToolbarAlertBannerContent?: Callback<SelectionBannerContext<TData>, ReactNode>;
  muiToolbarAlertBannerProps?: AlertProps | Callback<{ table: EditableTableInstance<TData> }, AlertProps>;
  renderEmptyRowsFallback?: Callback<EditableTableToolbarContext<TData>, ReactNode>;
  muiTopToolbarProps?: ToolbarProps;
  muiTableBodyProps?: TableBodyProps;
  muiTableBodyRowProps?:
    | TableRowProps
    | Callback<{ row: Row<typeof editableTableFeatures, TData>; table: EditableTableInstance<TData> }, TableRowProps>;
  muiTableHeadCellProps?:
    | TableCellProps
    | Callback<
        {
          column: Column<typeof editableTableFeatures, TData>;
          table: EditableTableInstance<TData>;
        },
        TableCellProps
      >;
  muiTableBodyCellProps?:
    | TableCellProps
    | Callback<
        {
          cell: EditableTableCell<TData>;
          column: Column<typeof editableTableFeatures, TData>;
          row: Row<typeof editableTableFeatures, TData>;
          table: EditableTableInstance<TData>;
        },
        TableCellProps
      >;
  tableOptions?: EditableTableOptions<TData>;
  containerProps?: TableContainerProps;
  sx?: SxProps<Theme>;
};

const isActiveFilter = (filter: { value: unknown }) => {
  const values = Array.isArray(filter.value) ? filter.value : [filter.value];

  return values.some((value) => value !== null && value !== undefined && value !== '');
};

const readFilters = (storageKey?: string): ColumnFiltersState | undefined => {
  try {
    const saved: unknown = storageKey
      ? JSON.parse(localStorage.getItem(`${storageKey}_columnFilters`) ?? 'null')
      : null;
    if (
      Array.isArray(saved) &&
      saved.every(
        (filter: unknown): filter is ColumnFiltersState[number] =>
          typeof filter === 'object' &&
          filter !== null &&
          'id' in filter &&
          typeof filter.id === 'string' &&
          'value' in filter
      )
    ) {
      return saved.filter(isActiveFilter);
    }
  } catch {
    return undefined;
  }
};

const pinnedStyles = <TData extends EditableTableRowData>(
  column: Column<typeof editableTableFeatures, TData>,
  theme: Theme,
  offsets: Record<string, number>
) => {
  const position = column.getIsPinned();
  const background = theme.palette.background.default;
  const baseBackground = theme.palette.mode === 'dark' ? lighten(background, 0.05) : background;

  return {
    width: column.getSize(),
    minWidth: column.getSize(),
    ...(position && {
      position: 'sticky' as const,
      zIndex: 1,
      opacity: 0.97,
      '&::before': {
        content: '""',
        position: 'absolute' as const,
        inset: 0,
        zIndex: -1,
        backgroundColor: alpha(darken(baseBackground, theme.palette.mode === 'dark' ? 0.05 : 0.01), 0.97),
        boxShadow:
          position === 'start' && column.getIsLastColumn('start')
            ? `-4px 0 4px -4px ${alpha(theme.palette.grey[700], 0.5)} inset`
            : position === 'end' && column.getIsFirstColumn('end')
              ? `4px 0 4px -4px ${alpha(theme.palette.grey[700], 0.5)} inset`
              : undefined,
      },
      ...(position === 'start'
        ? {
            [theme.direction === 'rtl' ? 'insetInlineEnd' : 'insetInlineStart']:
              offsets[column.id] ?? column.getStart('start'),
          }
        : {
            [theme.direction === 'rtl' ? 'insetInlineStart' : 'insetInlineEnd']:
              offsets[column.id] ?? column.getAfter('end'),
          }),
    }),
  };
};

const UnsortedIcon = (props: React.ComponentProps<typeof SyncAlt>) => (
  <SyncAlt {...props} style={{ ...props.style, transform: 'rotate(-90deg) scaleX(0.9) translateX(-1px)' }} />
);

const ColumnActionMenuItem = ({
  icon,
  children,
  ...props
}: React.ComponentProps<typeof MenuItem> & { icon: ReactNode }) => (
  <MenuItem sx={{ minWidth: '120px', my: 0, py: '6px' }} {...props}>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <ListItemIcon>{icon}</ListItemIcon>
      {children}
    </Box>
  </MenuItem>
);

const ColumnFilter = <TData extends EditableTableRowData>({
  column,
  definition,
}: {
  column: Column<typeof editableTableFeatures, TData>;
  definition: EditableTableColumn<TData>;
}) => {
  const strings = useStrings();
  const label = `${strings.FILTER}: ${definition.header}`;
  const placeholder = strings.FILTER_BY_COLUMN.replace('{column}', definition.header);
  const value = column.getFilterValue();
  const openedDateBounds = useRef<Record<number, unknown>>({});
  if (definition.filterVariant === 'date-range') {
    const range = Array.isArray(value) ? value : ['', ''];

    return (
      <LocalizationProvider dateAdapter={AdapterLuxon} adapterLocale={getLocale()}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1rem',
          }}
        >
          {[strings.MIN, strings.MAX].map((bound, index) => {
            const date = DateTime.fromISO(toDateInputValue(range[index]));

            return (
              <DatePicker
                key={index}
                value={date.isValid ? date : null}
                onOpen={() => {
                  openedDateBounds.current[index] = range[index];
                }}
                onClose={() => {
                  delete openedDateBounds.current[index];
                }}
                onChange={(nextDate) => {
                  if (nextDate && !nextDate.isValid) {
                    return;
                  }
                  const next = [...range];
                  const day = nextDate?.toISODate();
                  const openedBound = openedDateBounds.current[index];
                  next[index] = day && day === toDateInputValue(openedBound) ? openedBound : (day ?? '');
                  column.setFilterValue(isActiveFilter({ value: next }) ? next : undefined);
                }}
                slotProps={{
                  field: { clearable: true },
                  clearButton: { 'aria-label': `${strings.CLEAR_FILTER}: ${definition.header} ${bound}` },
                  textField: {
                    fullWidth: true,
                    slotProps: { input: { 'aria-label': `${label} ${bound}` } },
                    variant: 'standard',
                    sx: { minWidth: '160px', mx: '-2px', p: 0, width: 'calc(100% + 4px)' },
                  },
                }}
              />
            );
          })}
        </Box>
      </LocalizationProvider>
    );
  }
  if (definition.filterVariant === 'range') {
    const range = Array.isArray(value) ? value : ['', ''];

    return (
      <Box
        sx={{
          display: 'flex',
          gap: 1,
        }}
      >
        {[0, 1].map((index) => (
          <TextField
            key={index}
            size='small'
            variant='standard'
            placeholder={index === 0 ? strings.MIN : strings.MAX}
            type='number'
            value={range[index] ?? ''}
            slotProps={{
              htmlInput: { 'aria-label': `${label} ${index === 0 ? strings.MIN : strings.MAX}` },
            }}
            onChange={(event) => {
              const next = [...range];
              next[index] = event.target.value;
              column.setFilterValue(isActiveFilter({ value: next }) ? next : undefined);
            }}
          />
        ))}
      </Box>
    );
  }
  const multiple = definition.filterVariant === 'multi-select';
  const select = multiple || definition.filterVariant === 'select';
  const optionLabel = (optionValue: unknown) => getFilterOptionLabel(definition.filterSelectOptions, optionValue);

  return (
    <TextField
      fullWidth
      variant='standard'
      placeholder={placeholder}
      sx={{ minWidth: 120, mx: '-2px', p: 0, width: 'calc(100% + 4px)' }}
      select={select}
      value={value ?? (multiple ? [] : '')}
      onChange={(event) => {
        const next = event.target.value;
        column.setFilterValue(Array.isArray(next) && !next.length ? undefined : next || undefined);
      }}
      slotProps={{
        htmlInput: { 'aria-label': label },
        input: {
          endAdornment: (
            <InputAdornment
              position='end'
              sx={{ mr: select ? '20px' : undefined, visibility: isActiveFilter({ value }) ? 'visible' : 'hidden' }}
            >
              <IconButton
                size='small'
                aria-label={`${strings.CLEAR_FILTER}: ${definition.header}`}
                disabled={!isActiveFilter({ value })}
                onClick={() => column.setFilterValue(undefined)}
                sx={{ height: '2rem', width: '2rem', transform: 'scale(0.9)' }}
              >
                <Close />
              </IconButton>
            </InputAdornment>
          ),
        },
        select: {
          multiple,
          displayEmpty: true,
          'aria-label': label,
          renderValue: (selected) =>
            (Array.isArray(selected) ? selected.map(optionLabel).join(', ') : optionLabel(selected)) || (
              <Box sx={{ opacity: 0.5 }}>{placeholder}</Box>
            ),
        },
      }}
    >
      {select && !multiple && <MenuItem value=''>{strings.ALL}</MenuItem>}
      {select &&
        definition.filterSelectOptions?.map((option) => {
          const optionValue = getFilterOptionValue(option);

          return (
            <MenuItem key={optionValue} value={optionValue}>
              {typeof option === 'string' ? option : option.label}
            </MenuItem>
          );
        })}
    </TextField>
  );
};

const sameRow = <TData extends EditableTableRowData>(previous: TData, next: TData) =>
  previous === next ||
  (Object.keys(previous).length === Object.keys(next).length &&
    (Object.keys(previous) as (keyof TData)[]).every(
      (key) => Object.prototype.hasOwnProperty.call(next, key) && Object.is(previous[key], next[key])
    ));

const physicalColumnOrder = <T,>(start: T[], center: T[], end: T[], direction: Theme['direction']) =>
  direction === 'rtl' ? [...end.toReversed(), ...center, ...start.toReversed()] : [...start, ...center, ...end];

const EditableTable = <TData extends EditableTableRowData>({
  clearAllFiltersLabel,
  columns: dataColumns,
  data,
  enableClearAllFilters = true,
  enableEditing = false,
  creatingRow,
  canSaveCreatingRow = true,
  onCreatingRowSave,
  onCreatingRowCancel,
  enableColumnOrdering = false,
  enableColumnDragging = false,
  enableHeaderColumnDragging = enableColumnDragging || enableColumnOrdering,
  enableColumnActions = true,
  enableFilterByColumnMenuItem = false,
  enableShowAllColumnsMenuItem = true,
  showColumnsButton = false,
  showGlobalFilterButton = false,
  showColumnFiltersButton = false,
  showColumnFilters,
  onShowColumnFiltersChange,
  showGlobalFilter,
  onShowGlobalFilterChange,
  density: controlledDensity,
  onDensityChange,
  showDensityButton = false,
  showFullScreenButton = false,
  enableColumnPinning = false,
  enableHiding = true,
  enableSorting = true,
  enableGlobalFilter = false,
  positionGlobalFilter = 'left',
  enableFilterMatchHighlighting = true,
  enableColumnFilters = false,
  stickyFilters = false,
  storageKey,
  enablePagination = true,
  enableBottomToolbar = true,
  enableTopToolbar = true,
  isLoading = false,
  showLoadingProgress = true,
  initialSorting,
  onClearAllFilters,
  onRowClick,
  renderToolbarInternalActions,
  renderTopToolbarCustomActions,
  renderBottomToolbarCustomActions,
  renderRowSelectionCheckbox,
  positionToolbarAlertBanner = 'top',
  renderToolbarAlertBannerContent,
  muiToolbarAlertBannerProps,
  renderEmptyRowsFallback,
  muiTopToolbarProps,
  muiTableBodyProps,
  muiTableBodyRowProps,
  muiTableHeadCellProps,
  muiTableBodyCellProps,
  tableOptions,
  containerProps,
  sx,
}: EditableTableProps<TData>) => {
  const strings = useStrings();
  const draftRef = useRef<HTMLTableRowElement>(null);
  const saveRequest = useRef<object | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [draftSaveFailed, setDraftSaveFailed] = useState(false);
  const hasDraft = creatingRow !== null && creatingRow !== undefined;
  useLayoutEffect(() => {
    if (!hasDraft) {
      setIsSavingDraft(false);
      setDraftSaveFailed(false);

      return;
    }
    const row = draftRef.current;
    if (row && !row.contains(document.activeElement)) {
      row
        .querySelector<HTMLElement>(
          'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex="0"]'
        )
        ?.focus();
    }

    return () => {
      saveRequest.current = null;
    };
  }, [hasDraft]);
  const draft = !hasDraft
    ? null
    : {
        canSave: !!onCreatingRowSave && canSaveCreatingRow && !isSavingDraft,
        isSaving: isSavingDraft,
        cancel: () => {
          if (!saveRequest.current) {
            onCreatingRowCancel?.();
          }
        },
        save: async () => {
          if (!onCreatingRowSave || !canSaveCreatingRow || saveRequest.current) {
            return;
          }
          const request = {};
          saveRequest.current = request;
          setIsSavingDraft(true);
          setDraftSaveFailed(false);
          try {
            await onCreatingRowSave(creatingRow);
          } catch {
            if (saveRequest.current === request) {
              setDraftSaveFailed(true);
            }
          } finally {
            if (saveRequest.current === request) {
              saveRequest.current = null;
              setIsSavingDraft(false);
            }
          }
        },
      };
  const tableTheme = useTheme();
  const selectionEnabled = !!tableOptions?.enableRowSelection;
  const columns = useMemo<EditableTableColumn<TData>[]>(
    () =>
      selectionEnabled
        ? [
            {
              id: selectionColumnId,
              header: '',
              size: 64,
              enableHiding: false,
              enableGlobalFilter: false,
              enableColumnActions: false,
              enableColumnDragging: false,
            },
            ...dataColumns,
          ]
        : dataColumns,
    [dataColumns, selectionEnabled]
  );
  const [editingCell, setEditingCell] = useState<{ id: string; original: TData } | null>(null);
  const [globalFilterVisible, setGlobalFilterVisible] = useToolbarState(
    showGlobalFilter,
    true,
    onShowGlobalFilterChange
  );
  const [columnFiltersVisible, setColumnFiltersVisible] = useToolbarState(
    showColumnFilters,
    false,
    onShowColumnFiltersChange
  );
  const [density, setDensity] = useToolbarState(controlledDensity, undefined, onDensityChange);
  const densityIndex = densities.indexOf(density ?? 'comfortable');
  const [fullScreen, setFullScreen] = useState(false);
  const [actionMenuColumnId, setMenuColumnId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const filterFocusColumn = useRef<string | null>(null);
  const [columnsButtonCount, setColumnsButtonCount] = useState(0);
  const registerColumnsButton = useCallback(() => {
    setColumnsButtonCount((count) => count + 1);

    return () => setColumnsButtonCount((count) => count - 1);
  }, []);
  const [initialColumnFilters] = useState(() => tableOptions?.initialState?.columnFilters ?? []);
  const [columnFilters, setColumnFilters] = useState(
    () => readFilters(stickyFilters ? storageKey : undefined) ?? initialColumnFilters
  );

  useEffect(() => {
    setColumnFilters(readFilters(stickyFilters ? storageKey : undefined) ?? initialColumnFilters);
  }, [stickyFilters, storageKey, initialColumnFilters]);

  const tableColumns = useMemo<ColumnDef<typeof editableTableFeatures, TData>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        meta: { filterVariant: column.filterVariant, filterSelectOptions: column.filterSelectOptions },
        accessorFn:
          column.accessorFn ?? ((row) => (column.accessorKey !== undefined ? row[column.accessorKey] : undefined)),
        ...(column.size !== undefined ? { size: column.size } : {}),
        ...(column.enableGlobalFilter !== undefined ? { enableGlobalFilter: column.enableGlobalFilter } : {}),
        ...(column.enableHiding !== undefined ? { enableHiding: column.enableHiding } : {}),
        ...(column.sortUndefined !== undefined ? { sortUndefined: column.sortUndefined } : {}),
        enableColumnFilter: !!column.filterVariant,
        ...(column.enableSorting !== undefined
          ? { enableSorting: column.enableSorting }
          : column.accessorFn ||
              column.accessorKey !== undefined ||
              column.sortFn ||
              ('sortingFn' in column && column.sortingFn)
            ? {}
            : { enableSorting: false }),
        ...(column.sortFn || column.sortingFn
          ? {
              sortFn:
                column.sortFn ??
                (typeof column.sortingFn === 'function'
                  ? (column.sortingFn as unknown as ColumnDef<typeof editableTableFeatures, TData>['sortFn'])
                  : column.sortingFn && column.sortingFn !== 'auto'
                    ? (namedSortFns[column.sortingFn] as unknown as ColumnDef<
                        typeof editableTableFeatures,
                        TData
                      >['sortFn'])
                    : 'auto'),
            }
          : {}),
        filterFn: Object.assign(
          (
            row: Parameters<Exclude<ColumnDef<typeof editableTableFeatures, TData>['filterFn'], string | undefined>>[0],
            id: string,
            filterValue: unknown,
            addMeta: Parameters<
              Exclude<ColumnDef<typeof editableTableFeatures, TData>['filterFn'], string | undefined>
            >[3]
          ) => {
            if (typeof column.filterFn === 'function') {
              return column.filterFn(row.original, id, filterValue);
            }
            if (column.filterFn) {
              const filter = namedFilterFns[column.filterFn];
              const resolvedValue = filter.resolveFilterValue?.(filterValue) ?? filterValue;

              return (
                filter as unknown as (
                  filterRow: typeof row,
                  columnId: string,
                  value: unknown,
                  setMeta: typeof addMeta
                ) => boolean
              )(row, id, resolvedValue, addMeta);
            }
            const value = row.getValue<unknown>(id);
            if (column.filterVariant === 'select') {
              // eslint-disable-next-line @typescript-eslint/no-base-to-string -- Preserve coercion for user-defined column values.
              return String(value ?? '') === String(filterValue);
            }
            if (column.filterVariant === 'multi-select') {
              return (
                !Array.isArray(filterValue) ||
                !filterValue.length ||
                filterValue.some((selected) =>
                  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- Preserve coercion for user-defined column values.
                  Array.isArray(value) ? value.includes(selected) : String(value ?? '') === String(selected)
                )
              );
            }
            if (column.filterVariant === 'range' || column.filterVariant === 'date-range') {
              const [min, max] = Array.isArray(filterValue) ? filterValue : [];
              const normalize = (entry: unknown) =>
                column.filterVariant === 'date-range' ? Date.parse(String(entry)) : Number(entry);
              const numeric = normalize(value);

              return (
                value !== null &&
                value !== undefined &&
                value !== '' &&
                Number.isFinite(numeric) &&
                (min === '' || min === null || min === undefined || numeric >= normalize(min)) &&
                (max === '' ||
                  max === null ||
                  max === undefined ||
                  (column.filterVariant === 'date-range' && typeof max === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(max)
                    ? numeric < normalize(max) + 24 * 60 * 60 * 1000
                    : numeric <= normalize(max)))
              );
            }

            return namedFilterFns.fuzzy(row, id, filterValue, addMeta);
          },
          {
            autoRemove:
              typeof column.filterFn === 'string'
                ? (namedFilterFns[column.filterFn].autoRemove as (value: unknown) => boolean)
                : undefined,
          }
        ),
      })),
    [columns, tableOptions?.defaultColumn]
  );

  const persistFilters = stickyFilters && !!storageKey && tableOptions?.state?.columnFilters === undefined;
  const {
    state,
    initialState,
    onColumnPinningChange,
    onRowSelectionChange,
    enableSelectAll = true,
    selectAllMode = 'page',
    ...options
  } = tableOptions ?? {};
  const { columnPinning: controlledPinning, rowSelection: controlledSelection, ...controlledState } = state ?? {};
  const { columnPinning: initialPinning, rowSelection: initialSelection, ...initialTableState } = initialState ?? {};
  const normalizedSelection = useMemo(
    () => controlledSelection && normalizeSelection(controlledSelection),
    [controlledSelection]
  );
  const table = useTable({
    features: editableTableFeatures,
    columns: tableColumns,
    data,
    enableSorting,
    sortDescFirst: false,
    enableColumnPinning,
    enableHiding,
    enableColumnFilters,
    enableGlobalFilter,
    enableRowSelection: false,
    manualPagination: !enablePagination,
    ...options,
    initialState: {
      sorting: initialSorting ?? [],
      ...initialTableState,
      ...(initialPinning && { columnPinning: toInternalPinning(initialPinning) }),
      ...(initialSelection && { rowSelection: normalizeSelection(initialSelection) }),
    },
    state: {
      ...controlledState,
      ...(controlledPinning && { columnPinning: toInternalPinning(controlledPinning) }),
      ...(normalizedSelection && { rowSelection: normalizedSelection }),
      ...(persistFilters && { columnFilters }),
    },
    ...(onColumnPinningChange && {
      onColumnPinningChange: (updater) =>
        onColumnPinningChange((previous) => {
          const next = functionalUpdate(updater, toInternalPinning(previous));

          return toPublicPinning(next);
        }),
    }),
    ...(onRowSelectionChange && {
      onRowSelectionChange: (updater) =>
        onRowSelectionChange((previous) => functionalUpdate(updater, normalizeSelection(previous))),
    }),
    ...(persistFilters && {
      onColumnFiltersChange: (updater) => {
        setColumnFilters((previous) => {
          const next = typeof updater === 'function' ? updater(previous) : updater;
          try {
            localStorage.setItem(`${storageKey}_columnFilters`, JSON.stringify(next.filter(isActiveFilter)));
          } catch {
            // Tables remain usable when browser storage is unavailable.
          }

          return next;
        });
        options.onColumnFiltersChange?.(updater);
      },
    }),
  });
  const hasFilters = table.state.columnFilters.some(isActiveFilter) || !!table.state.globalFilter;
  const clearFilters = () => {
    table.setColumnFilters([]);
    table.setGlobalFilter('');
    onClearAllFilters?.();
  };
  const definitions = new Map(columns.map((column) => [column.id, column]));
  const menuColumnId = actionMenuColumnId && definitions.has(actionMenuColumnId) ? actionMenuColumnId : null;
  useEffect(() => {
    if (actionMenuColumnId && !menuColumnId) {
      setMenuColumnId(null);
      setMenuAnchor(null);
    }
  }, [actionMenuColumnId, menuColumnId]);
  const visibleColumns = table.getVisibleLeafColumns();
  const allColumns = [...table.getStartLeafColumns(), ...table.getCenterLeafColumns(), ...table.getEndLeafColumns()];
  const managerColumns = allColumns.filter((column) => definitions.get(column.id)?.header.trim());
  const initialOrder = [
    ...new Set([...(initialState?.columnOrder ?? []).filter((id) => definitions.has(id)), ...definitions.keys()]),
  ];
  const canResetOrder = table.getAllLeafColumns().some((column, index) => column.id !== initialOrder[index]);
  const orderedColumns = physicalColumnOrder(
    table.getStartVisibleLeafColumns(),
    selectionEnabled
      ? selectionFirst(table.getCenterVisibleLeafColumns(), (column) => column.id)
      : table.getCenterVisibleLeafColumns(),
    table.getEndVisibleLeafColumns(),
    tableTheme.direction
  );
  const rows = table.getRowModel().rows;
  const draftRowId = 'mrt-row-create';
  const draftRow = hasDraft ? constructRow(table, draftRowId, creatingRow, rows.length, 0) : null;
  const getOrderedCells = (row: Row<typeof editableTableFeatures, TData>) =>
    physicalColumnOrder(
      row.getStartVisibleCells(),
      selectionEnabled
        ? selectionFirst(row.getCenterVisibleCells(), (cell) => cell.column.id)
        : row.getCenterVisibleCells(),
      row.getEndVisibleCells(),
      tableTheme.direction
    );
  const getBodyCellProps = (cell: EditableTableCell<TData>) =>
    typeof muiTableBodyCellProps === 'function'
      ? muiTableBodyCellProps({ cell, column: cell.column, row: cell.row, table })
      : muiTableBodyCellProps;
  const selectedCount =
    !selectionEnabled || positionToolbarAlertBanner === 'none'
      ? 0
      : options.manualPagination
        ? Object.keys(table.state.rowSelection).length
        : table.getFilteredSelectedRowModel().rows.length;
  const selectionBanner =
    selectedCount > 0 &&
    (() => {
      const totalRowCount = options.rowCount ?? (options.manualPagination ? undefined : data.length);
      const selectedAlert = (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
          }}
        >
          {(totalRowCount === undefined
            ? strings.TABLE_X_ROWS_SELECTED
            : strings.TABLE_X_OF_Y_ROWS_SELECTED.replace('{rowCount}', totalRowCount.toLocaleString(getLocale()))
          ).replace('{selectedCount}', selectedCount.toLocaleString(getLocale()))}
          <MuiButton size='small' onClick={() => table.resetRowSelection(true)}>
            {strings.CLEAR_SELECTION}
          </MuiButton>
        </Box>
      );
      const alertProps =
        typeof muiToolbarAlertBannerProps === 'function'
          ? muiToolbarAlertBannerProps({ table })
          : muiToolbarAlertBannerProps;

      return (
        <Alert
          severity='info'
          icon={false}
          {...alertProps}
          sx={[
            { '& .MuiAlert-message': { width: '100%' } },
            ...(Array.isArray(alertProps?.sx) ? alertProps.sx : [alertProps?.sx]),
          ]}
        >
          {renderToolbarAlertBannerContent?.({ groupedAlert: null, selectedAlert, table }) ?? selectedAlert}
        </Alert>
      );
    })();
  const showSelectAll = selectionEnabled && enableSelectAll && options.enableMultiRowSelection !== false;
  const selectAllRows = !showSelectAll
    ? []
    : selectAllMode === 'all'
      ? table.getFilteredRowModel().flatRows
      : table.getRowModel().flatRows;
  const selectableRows = selectAllRows.filter((row) => row.getCanSelect());
  const allSelected = selectableRows.length > 0 && selectableRows.every((row) => row.getIsSelected());
  const someSelected = !allSelected && selectableRows.some((row) => row.getIsSelected());
  const selectAll = (selected: boolean) => {
    if (selected) {
      if (selectAllMode === 'all') {
        table.toggleAllRowsSelected(true);
      } else {
        table.toggleAllPageRowsSelected(true);
      }
    } else {
      const row = selectAllRows[0];
      if (row) {
        row.table._lastSelectedRowId = null;
      }
      table.setRowSelection((previous) => {
        const next = { ...previous };
        selectAllRows.forEach((selectedRow) => delete next[selectedRow.id]);

        return next;
      });
    }
  };
  const renderSelectionCell = (row: Row<typeof editableTableFeatures, TData>) => {
    const checkbox = (
      <Checkbox
        size='small'
        disableRipple
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onChange={row.getToggleSelectedHandler()}
        slotProps={{ input: { 'aria-label': strings.TABLE_SELECT_ROW } }}
      />
    );

    return (
      <Box onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
        {renderRowSelectionCheckbox ? renderRowSelectionCheckbox({ row: row.original, checkbox }) : checkbox}
      </Box>
    );
  };
  const isEditingRow = (row: Row<typeof editableTableFeatures, TData>) =>
    !!editingCell &&
    (options.getRowId !== undefined || sameRow(editingCell.original, row.original)) &&
    row.getVisibleCells().some((cell) => cell.id === editingCell.id);
  const getBodyRowProps = (row: Row<typeof editableTableFeatures, TData>): TableRowProps => {
    const isSelected = selectionEnabled && row.getIsSelected();
    const {
      onClick,
      sx: rowSx,
      ...props
    } = (typeof muiTableBodyRowProps === 'function' ? muiTableBodyRowProps({ row, table }) : muiTableBodyRowProps) ??
    {};

    return {
      'aria-selected': selectionEnabled && row.getCanSelect() ? isSelected : undefined,
      ...props,
      onClick:
        onClick || onRowClick
          ? (event) => {
              onClick?.(event);
              if (!event.defaultPrevented) {
                onRowClick?.(row.original);
              }
            }
          : undefined,
      sx: [
        (theme) => {
          const background = theme.palette.background.default;
          const selectionColor = alpha(theme.palette.primary.main, 0.2);
          const hoverColor = alpha(
            isSelected
              ? selectionColor
              : theme.palette.mode === 'dark'
                ? lighten(background, 0.3)
                : darken(background, 0.3),
            0.3
          );

          return {
            cursor: onRowClick || onClick ? 'pointer' : 'default',
            ...(isSelected && {
              '& > td': { backgroundImage: `linear-gradient(${selectionColor}, ${selectionColor})` },
            }),
            '&:hover > td': { backgroundImage: `linear-gradient(${hoverColor}, ${hoverColor})` },
          };
        },
        ...(Array.isArray(rowSx) ? rowSx : [rowSx]),
      ],
    };
  };
  useEffect(() => {
    if (editingCell && !rows.some((row) => row.getVisibleCells().some((cell) => cell.id === editingCell.id))) {
      setEditingCell(null);
    }
  }, [editingCell, rows, visibleColumns]);
  const pageCountWithoutRowCount =
    table.options.manualPagination &&
    table.options.pageCount !== undefined &&
    table.options.pageCount >= -1 &&
    table.options.rowCount === undefined;
  const showFirstLastPageButtons = table.getPageCount() > 2;
  const nextPageButton = { disabled: !table.getCanNextPage() };
  const lastPageButton = {
    disabled: table.getPageCount() < 0 || !table.getCanNextPage(),
    onClick: () => table.setPageIndex(Math.max(0, table.getPageCount() - 1)),
  };
  const tableRef = useRef<HTMLTableElement>(null);
  const [renderedWidths, setRenderedWidths] = useState<Record<string, number>>({});
  const visibleColumnIds = JSON.stringify(orderedColumns.map((column) => column.id));
  const hasPinnedColumns = orderedColumns.some((column) => column.getIsPinned());
  useLayoutEffect(() => {
    if (!tableRef.current || !hasPinnedColumns) {
      return;
    }
    const headers = Array.from(tableRef.current.querySelectorAll<HTMLElement>('thead th[data-column-id]'));
    const measure = () => {
      const next: Record<string, number> = {};
      headers.forEach((header) => {
        const width = header.getBoundingClientRect().width;
        if (header.dataset.columnId && width > 0) {
          next[header.dataset.columnId] = width;
        }
      });
      setRenderedWidths((current) =>
        Object.keys(current).length === Object.keys(next).length &&
        Object.keys(next).every((id) => current[id] === next[id])
          ? current
          : next
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    headers.forEach((header) => observer.observe(header));

    return () => observer.disconnect();
  }, [visibleColumnIds, hasPinnedColumns]);
  const pinnedOffsets: Record<string, number> = {};
  for (const group of [table.getStartVisibleLeafColumns(), [...table.getEndVisibleLeafColumns()].reverse()]) {
    let offset = 0;
    for (const column of group) {
      pinnedOffsets[column.id] = offset;
      offset += renderedWidths[column.id] ?? column.getSize();
    }
  }
  const controlsEnabled = enableHiding || enableColumnOrdering || enableColumnPinning;
  const hasColumnActions = (column: Column<typeof editableTableFeatures, TData>) => {
    const enabled = definitions.get(column.id)?.enableColumnActions;

    return (
      (enableColumnActions || enabled) &&
      enabled !== false &&
      (column.getCanSort() || column.getCanFilter() || controlsEnabled)
    );
  };
  const columnManagerReachable = columnsButtonCount > 0;
  const hideableColumns = allColumns.filter((column) => column.getCanHide());
  const hideableManagerColumns = managerColumns.filter((column) => column.getCanHide());
  const filtersVisible = enableColumnFilters && columnFiltersVisible;

  useEffect(() => {
    if (!fullScreen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullScreen(false);
      }
    };
    if (fullScreenTableCount === 0) {
      originalBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    fullScreenTableCount += 1;
    document.addEventListener('keydown', onKeyDown);

    return () => {
      fullScreenTableCount -= 1;
      if (fullScreenTableCount === 0) {
        document.body.style.overflow = originalBodyOverflow;
      }
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [fullScreen]);

  const reorderColumns = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) {
      return;
    }
    const source = table.getAllLeafColumns().find((column) => column.id === active.id);
    const target = table.getAllLeafColumns().find((column) => column.id === over.id);
    if (!source || !target || source.getIsPinned() !== target.getIsPinned()) {
      return;
    }
    const pin = source.getIsPinned();
    if (pin) {
      table.setColumnPinning((previous) => {
        const group = previous[pin] ?? [];

        return { ...previous, [pin]: arrayMove(group, group.indexOf(source.id), group.indexOf(target.id)) };
      });
    } else {
      const order = table.getAllLeafColumns().map((column) => column.id);
      table.setColumnOrder(arrayMove(order, order.indexOf(source.id), order.indexOf(target.id)));
    }
  };

  const searchField = table.options.enableGlobalFilter && (
    <Collapse
      in={globalFilterVisible}
      mountOnEnter
      orientation='horizontal'
      unmountOnExit
      onEnter={(node) => node.querySelector('input')?.focus()}
    >
      <TextField
        autoFocus
        placeholder={strings.SEARCH}
        size='small'
        slotProps={{
          htmlInput: { 'aria-label': strings.SEARCH },
          input: {
            startAdornment: <Search sx={{ mr: '4px' }} />,
            endAdornment: (
              <InputAdornment position='end'>
                <IconButton
                  size='small'
                  aria-label={strings.CLEAR_SEARCH}
                  disabled={!table.state.globalFilter}
                  onClick={() => table.setGlobalFilter('')}
                >
                  <Close />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        value={table.state.globalFilter ?? ''}
        onChange={(event) => table.setGlobalFilter(event.target.value)}
      />
    </Collapse>
  );

  return (
    <EditableTableToolbarRoot
      value={{
        table,
        globalFilterVisible,
        columnFiltersVisible,
        density: densityIndex,
        fullScreen,
        registerColumnsButton,
        toggleGlobalFilter: () => setGlobalFilterVisible(!globalFilterVisible),
        toggleColumnFilters: () => setColumnFiltersVisible(!columnFiltersVisible),
        toggleDensity: () => setDensity(densities[(densityIndex + 2) % densities.length]),
        toggleFullScreen: () => setFullScreen((value) => !value),
        openColumns: (anchor) => {
          setMenuColumnId(null);
          setMenuAnchor(anchor);
        },
      }}
      sx={[
        { minHeight: '160px', p: 2 },
        ...(Array.isArray(sx) ? sx : [sx ?? false]),
        ...(showDensityButton || density !== undefined
          ? [{ '& td': { py: density === 'compact' ? '4px' : density === 'spacious' ? '24px' : '16px' } }]
          : []),
        ...(fullScreen
          ? [{ position: 'fixed', inset: 0, m: 0, p: 0, zIndex: 1200, bgcolor: 'background.paper', overflow: 'auto' }]
          : []),
      ]}
    >
      <Paper elevation={0}>
        {enableTopToolbar && positionToolbarAlertBanner === 'top' && selectionBanner}
        {enableTopToolbar && (
          <Toolbar
            disableGutters
            {...muiTopToolbarProps}
            sx={[
              {
                gap: 1,
                flexWrap: 'wrap',
                alignItems: 'flex-start',
                p: 1,
                minHeight: '56px !important',
                boxSizing: 'border-box',
              },
              ...(Array.isArray(muiTopToolbarProps?.sx) ? muiTopToolbarProps.sx : [muiTopToolbarProps?.sx]),
            ]}
          >
            {positionGlobalFilter === 'left' && searchField}
            {renderTopToolbarCustomActions?.({ table })}
            <Box
              sx={{
                flexGrow: 1,
              }}
            />
            {positionGlobalFilter === 'right' && searchField}
            {enableClearAllFilters && hasFilters && (
              <Button label={clearAllFiltersLabel} priority='ghost' size='small' onClick={clearFilters} />
            )}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {renderToolbarInternalActions ? (
                renderToolbarInternalActions({ table })
              ) : (
                <>
                  {showGlobalFilterButton && table.options.enableGlobalFilter && (
                    <EditableTableToggleGlobalFilterButton table={table} />
                  )}
                  {showColumnFiltersButton && enableColumnFilters && <EditableTableToggleFiltersButton table={table} />}
                  {showColumnsButton && controlsEnabled && <EditableTableShowHideColumnsButton table={table} />}
                  {showDensityButton && <EditableTableToggleDensePaddingButton table={table} />}
                  {showFullScreenButton && <EditableTableToggleFullScreenButton table={table} />}
                </>
              )}
            </Box>
          </Toolbar>
        )}
        {isLoading && showLoadingProgress && <LinearProgress />}
        <ColumnDragMenu
          ids={managerColumns.map((column) => column.id)}
          onDragEnd={reorderColumns}
          anchorEl={menuAnchor}
          open={!!menuAnchor && (!actionMenuColumnId || !!menuColumnId)}
          onClose={() => setMenuAnchor(null)}
          slotProps={{
            transition: {
              onExited: () => {
                const id = filterFocusColumn.current;
                filterFocusColumn.current = null;
                if (id !== null) {
                  const header = Array.from(tableRef.current?.querySelectorAll<HTMLElement>('thead th') ?? []).find(
                    (cell) => cell.dataset.columnId === id
                  );
                  header
                    ?.querySelector<HTMLElement>(
                      '[role="combobox"], [role="spinbutton"][contenteditable="true"], input:not([aria-hidden="true"])'
                    )
                    ?.focus();
                }
              },
            },
          }}
        >
          {menuColumnId &&
            table.getColumn(menuColumnId)?.getCanSort() &&
            [
              {
                label: strings.TABLE_CLEAR_SORTING,
                icon: <ClearAll />,
                disabled: !table.getColumn(menuColumnId)?.getIsSorted(),
                action: () => table.getColumn(menuColumnId)?.clearSorting(),
              },
              {
                label: strings.TABLE_SORT_ASCENDING.replace('{column}', definitions.get(menuColumnId)!.header),
                icon: <Sort sx={{ transform: 'rotate(180deg) scaleX(-1)' }} />,
                disabled: table.getColumn(menuColumnId)?.getIsSorted() === 'asc',
                action: () => table.getColumn(menuColumnId)?.toggleSorting(false),
              },
              {
                label: strings.TABLE_SORT_DESCENDING.replace('{column}', definitions.get(menuColumnId)!.header),
                icon: <Sort />,
                disabled: table.getColumn(menuColumnId)?.getIsSorted() === 'desc',
                divider: table.getColumn(menuColumnId)?.getCanFilter() || enableHiding || enableColumnPinning,
                action: () => table.getColumn(menuColumnId)?.toggleSorting(true),
              },
            ].map(({ label, icon, disabled, divider, action }) => (
              <ColumnActionMenuItem
                key={label}
                icon={icon}
                disabled={disabled}
                divider={divider}
                onClick={() => {
                  action();
                  setMenuAnchor(null);
                }}
              >
                {label}
              </ColumnActionMenuItem>
            ))}
          {menuColumnId && table.getColumn(menuColumnId)?.getCanFilter() && (
            <ColumnActionMenuItem
              icon={<FilterListOff />}
              disabled={!table.getColumn(menuColumnId)?.getIsFiltered()}
              onClick={() => {
                table.getColumn(menuColumnId)?.setFilterValue(undefined);
                setMenuAnchor(null);
              }}
            >
              {strings.CLEAR_FILTER}
            </ColumnActionMenuItem>
          )}
          {menuColumnId && table.getColumn(menuColumnId)?.getCanFilter() && (
            <ColumnActionMenuItem
              icon={<FilterList />}
              disabled={!enableFilterByColumnMenuItem}
              divider={enableHiding || enableColumnPinning}
              onClick={() => {
                filterFocusColumn.current = menuColumnId;
                if (!columnFiltersVisible) {
                  setColumnFiltersVisible(true);
                }
                setMenuAnchor(null);
              }}
            >
              {strings.FILTER_BY_COLUMN.replace('{column}', definitions.get(menuColumnId)!.header)}
            </ColumnActionMenuItem>
          )}
          {menuColumnId &&
            enableColumnPinning &&
            (
              [
                { label: strings.TABLE_PIN_LEFT, direction: 'start', rotation: '90deg' },
                { label: strings.TABLE_PIN_RIGHT, direction: 'end', rotation: '-90deg' },
                { label: strings.TABLE_UNPIN, direction: false, rotation: '0deg' },
              ] as const
            ).map(({ label, direction, rotation }) => (
              <ColumnActionMenuItem
                key={label}
                icon={<PushPin sx={{ transform: `rotate(${rotation})` }} />}
                disabled={
                  !table.getColumn(menuColumnId)?.getCanPin() ||
                  table.getColumn(menuColumnId)?.getIsPinned() === direction
                }
                divider={direction === false && enableHiding}
                onClick={() => {
                  table.getColumn(menuColumnId)?.pin(direction);
                  setMenuAnchor(null);
                }}
              >
                {label}
              </ColumnActionMenuItem>
            ))}
          {menuColumnId && enableHiding && (
            <ColumnActionMenuItem
              icon={<VisibilityOff />}
              disabled={
                !table.getColumn(menuColumnId)?.getCanHide() ||
                (!columnManagerReachable && orderedColumns.filter(hasColumnActions).length <= 1)
              }
              onClick={() => {
                table.getColumn(menuColumnId)?.toggleVisibility(false);
                setMenuAnchor(null);
              }}
            >
              {strings.TABLE_HIDE_COLUMN.replace('{column}', definitions.get(menuColumnId)!.header)}
            </ColumnActionMenuItem>
          )}
          {menuColumnId && enableHiding && enableShowAllColumnsMenuItem && (
            <ColumnActionMenuItem
              icon={<ViewColumn />}
              disabled={hideableColumns.every((column) => column.getIsVisible())}
              onClick={() => {
                hideableColumns.forEach((column) => column.toggleVisibility(true));
                setMenuAnchor(null);
              }}
            >
              {strings.TABLE_SHOW_ALL_COLUMNS}
            </ColumnActionMenuItem>
          )}
          {!menuColumnId && controlsEnabled && (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                px: 1,
                pb: 1,
              }}
            >
              {enableHiding && (
                <MuiButton
                  disabled={
                    !hideableManagerColumns.some((column) => column.getIsVisible()) ||
                    (!columnManagerReachable &&
                      orderedColumns.every((column) => hideableManagerColumns.includes(column)))
                  }
                  onClick={() => hideableManagerColumns.forEach((column) => column.toggleVisibility(false))}
                >
                  {strings.TABLE_HIDE_ALL}
                </MuiButton>
              )}
              {enableColumnOrdering && (
                <MuiButton disabled={!canResetOrder} onClick={() => table.setColumnOrder(initialOrder)}>
                  {strings.RESET_ORDER}
                </MuiButton>
              )}
              {enableColumnPinning && (
                <MuiButton disabled={!table.getIsSomeColumnsPinned()} onClick={() => table.resetColumnPinning(true)}>
                  {strings.UNPIN_ALL}
                </MuiButton>
              )}
              {enableHiding && (
                <MuiButton
                  disabled={hideableColumns.every((column) => column.getIsVisible())}
                  onClick={() => hideableColumns.forEach((column) => column.toggleVisibility(true))}
                >
                  {strings.TABLE_SHOW_ALL}
                </MuiButton>
              )}
            </Box>
          )}
          {!menuColumnId && controlsEnabled && <Divider />}
          {!menuColumnId &&
            controlsEnabled &&
            managerColumns.map((column) => {
              const label = definitions.get(column.id)!.header;
              const pins = column.getIsPinned()
                ? [{ direction: false, title: strings.TABLE_UNPIN, rotation: 0 } as const]
                : ([
                    { direction: 'start', title: strings.TABLE_PIN_LEFT, rotation: 90 },
                    { direction: 'end', title: strings.TABLE_PIN_RIGHT, rotation: -90 },
                  ] as const);

              return (
                <DraggableColumnItem
                  key={column.id}
                  id={column.id}
                  label={label}
                  enabled={enableColumnOrdering && definitions.get(column.id)?.enableColumnDragging !== false}
                  disableRipple
                  sx={{ gap: '8px', my: 0, py: '6px', pl: '16px' }}
                >
                  <ColumnDragHandle />
                  {enableColumnPinning && (
                    <Box
                      sx={{
                        minWidth: 70,
                        textAlign: 'center',
                      }}
                    >
                      {column.getCanPin() &&
                        pins.map(({ direction, title, rotation }) => (
                          <Tooltip key={title} title={title}>
                            <IconButton
                              aria-label={`${title}: ${label}`}
                              size='small'
                              onClick={() => column.pin(direction)}
                            >
                              <PushPin sx={{ transform: `rotate(${rotation}deg)` }} />
                            </IconButton>
                          </Tooltip>
                        ))}
                    </Box>
                  )}
                  {enableHiding ? (
                    <FormControlLabel
                      label={label}
                      slotProps={{ typography: { sx: { mb: 0 } } }}
                      control={
                        <Switch
                          checked={column.getIsVisible()}
                          disabled={
                            !column.getCanHide() ||
                            (!columnManagerReachable && column.getIsVisible() && orderedColumns.length === 1)
                          }
                          onChange={column.getToggleVisibilityHandler()}
                        />
                      }
                    />
                  ) : (
                    label
                  )}
                </DraggableColumnItem>
              );
            })}
        </ColumnDragMenu>
        <ColumnDragTableContainer
          {...containerProps}
          ids={orderedColumns.filter((column) => column.id !== selectionColumnId).map((column) => column.id)}
          onDragEnd={reorderColumns}
        >
          <Table ref={tableRef} aria-busy={isLoading || undefined} sx={{ minWidth: table.getTotalSize() }}>
            <TableHead>
              <TableRow>
                {orderedColumns.map((column) => {
                  const definition = definitions.get(column.id)!;
                  const headCellProps =
                    typeof muiTableHeadCellProps === 'function'
                      ? muiTableHeadCellProps({ column, table })
                      : muiTableHeadCellProps;
                  const header =
                    column.id === selectionColumnId && selectionEnabled ? (
                      showSelectAll && (
                        <Checkbox
                          size='small'
                          disableRipple
                          checked={allSelected}
                          indeterminate={someSelected}
                          disabled={!selectableRows.length}
                          onChange={(_, checked) => selectAll(checked)}
                          slotProps={{
                            input: {
                              'aria-label': strings.TABLE_SELECT_ALL_ROWS,
                              'aria-checked': someSelected ? 'mixed' : allSelected,
                            },
                          }}
                        />
                      )
                    ) : (
                      <>
                        <span className='Mui-TableHeadCell-Content-Wrapper'>{definitions.get(column.id)?.header}</span>
                        {column.getIsFiltered() && (
                          <Tooltip
                            placement='top'
                            title={filterTooltip(definitions.get(column.id)!, column.getFilterValue(), strings)}
                          >
                            <FilterAlt
                              sx={{ color: 'action.active', ml: '4px', width: '18px', height: '18px' }}
                              role='img'
                              aria-label={`${strings.FILTERED}: ${definitions.get(column.id)?.header}`}
                              onClick={(event) => event.stopPropagation()}
                            />
                          </Tooltip>
                        )}
                      </>
                    );

                  return (
                    <DraggableColumnHeader
                      {...headCellProps}
                      key={column.id}
                      data-column-id={column.id}
                      data-pinned={column.getIsPinned() ? 'true' : undefined}
                      dragId={column.id}
                      label={definitions.get(column.id)!.header}
                      enabled={enableHeaderColumnDragging && definition.enableColumnDragging !== false}
                      disableDrop={column.id === selectionColumnId}
                      sortDirection={column.getIsSorted() || false}
                      sx={[
                        (theme) => ({
                          ...pinnedStyles(column, theme, pinnedOffsets),
                          bgcolor: 'background.paper',
                          fontWeight: 'bold',
                          p: 2,
                          pt: '12px',
                          pb: filtersVisible ? '6.4px' : '9.6px',
                          verticalAlign: 'top',
                          '&:hover .MuiIconButton-root': { opacity: 1 },
                        }),
                        ...(Array.isArray(headCellProps?.sx) ? headCellProps.sx : [headCellProps?.sx]),
                      ]}
                    >
                      <Box
                        key='content'
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          minHeight: '24px',
                        }}
                      >
                        {column.getCanSort() ? (
                          <TableSortLabel
                            active={!!column.getIsSorted()}
                            direction={column.getIsSorted() || 'asc'}
                            IconComponent={column.getIsSorted() ? ArrowDownward : UnsortedIcon}
                            sx={(theme) => ({
                              fontWeight: 'inherit',
                              whiteSpace: definitions.get(column.id)!.header.length < 20 ? 'nowrap' : 'normal',
                              '& .MuiTableSortLabel-icon': {
                                color: `${theme.palette.mode === 'dark' ? theme.palette.text.primary : theme.palette.text.secondary} !important`,
                                opacity: column.getIsSorted() ? 1 : 0.3,
                                width: '3ch',
                                m: 0,
                              },
                            })}
                            onClick={column.getToggleSortingHandler()}
                          >
                            {header}
                          </TableSortLabel>
                        ) : (
                          header
                        )}
                        <ColumnDragHandle />
                        {hasColumnActions(column) && (
                          <IconButton
                            size='small'
                            sx={{
                              height: '2rem',
                              width: '2rem',
                              m: '-8px -4px',
                              opacity: 0.3,
                              transition: 'all 150ms',
                            }}
                            aria-label={`${strings.TABLE_COLUMN_ACTIONS}: ${definitions.get(column.id)?.header}`}
                            aria-haspopup='menu'
                            aria-expanded={!!menuAnchor && menuColumnId === column.id}
                            onClick={(event) => {
                              setMenuColumnId(column.id);
                              setMenuAnchor(event.currentTarget);
                            }}
                          >
                            <MoreVert sx={{ transform: 'scale(0.9)' }} />
                          </IconButton>
                        )}
                      </Box>
                      {filtersVisible && column.getCanFilter() && (
                        <ColumnFilter key='filter' column={column} definition={definitions.get(column.id)!} />
                      )}
                    </DraggableColumnHeader>
                  );
                })}
              </TableRow>
            </TableHead>
            <TableBody {...muiTableBodyProps}>
              {rows.map((row, rowIndex) => (
                <TableRow {...getBodyRowProps(row)} key={row.id}>
                  {getOrderedCells(row).map((cell) => {
                    const column = cell.column;
                    const definition = definitions.get(column.id)!;
                    const editConfig = definition.editConfig;
                    const canEdit =
                      (typeof definition.enableEditing === 'function'
                        ? definition.enableEditing(row)
                        : (definition.enableEditing ?? enableEditing)) &&
                      enableEditing &&
                      (!!editConfig?.onSave ||
                        (editConfig?.editVariant === 'custom' && !!editConfig.customEditComponent));
                    const value = cell.getValue();
                    const bodyCellProps = getBodyCellProps(cell);
                    const columnFilter = column.getFilterValue();
                    const highlightColumnFilter =
                      columnFilter && (!definition.filterVariant || definition.filterVariant === 'text');
                    const renderedCellValue = highlightValue(
                      value,
                      enableFilterMatchHighlighting && definition.enableFilterMatchHighlighting !== false
                        ? highlightColumnFilter
                          ? columnFilter
                          : column.getCanGlobalFilter()
                            ? table.state.globalFilter
                            : undefined
                        : undefined,
                      highlightColumnFilter ? definition.filterFn !== 'fuzzy' : true
                    );

                    return (
                      <ColumnDragBodyCell
                        {...bodyCellProps}
                        key={cell.id}
                        columnId={column.id}
                        lastRow={rowIndex === rows.length - 1}
                        data-pinned={column.getIsPinned() ? 'true' : undefined}
                        tabIndex={bodyCellProps?.tabIndex ?? (canEdit ? 0 : undefined)}
                        onClick={(event) => {
                          if (canEdit) {
                            event.stopPropagation();
                          }
                          bodyCellProps?.onClick?.(event);
                        }}
                        onDoubleClick={(event) => {
                          if (canEdit) {
                            setEditingCell({ id: cell.id, original: row.original });
                          }
                          bodyCellProps?.onDoubleClick?.(event);
                        }}
                        onKeyDown={(event) => {
                          if (canEdit && event.target === event.currentTarget) {
                            if (event.key === 'Enter' || event.key === 'F2') {
                              event.preventDefault();
                              setEditingCell({ id: cell.id, original: row.original });
                            }
                          }
                          bodyCellProps?.onKeyDown?.(event);
                        }}
                        sx={[
                          (theme) => ({
                            ...pinnedStyles(column, theme, pinnedOffsets),
                            borderBottom: 'none',
                            bgcolor: rowIndex % 2 === 0 ? 'TwClrBaseGray025' : 'background.paper',
                            cursor: canEdit ? 'pointer' : 'inherit',
                            outlineOffset: '-1px',
                            '&:hover': { outline: canEdit ? '1px solid' : undefined, outlineColor: 'grey.500' },
                          }),
                          ...(Array.isArray(bodyCellProps?.sx) ? bodyCellProps.sx : [bodyCellProps?.sx]),
                        ]}
                      >
                        {column.id === selectionColumnId && selectionEnabled ? (
                          renderSelectionCell(row)
                        ) : editingCell?.id === cell.id &&
                          (options.getRowId !== undefined || sameRow(editingCell.original, row.original)) ? (
                          <EditableCell
                            key={cell.id}
                            cell={cell}
                            column={definition}
                            onClose={() => setEditingCell((current) => (current === editingCell ? null : current))}
                          />
                        ) : definition.Cell ? (
                          <definition.Cell
                            {...cell.getContext()}
                            isEditing={isEditingRow(row)}
                            isCreating={false}
                            renderedCellValue={renderedCellValue}
                          />
                        ) : (
                          renderedCellValue
                        )}
                      </ColumnDragBodyCell>
                    );
                  })}
                </TableRow>
              ))}
              {draftRow && (
                <TableRow ref={draftRef}>
                  {getOrderedCells(draftRow).map((cell) => {
                    const { column } = cell;
                    const definition = definitions.get(column.id)!;
                    const bodyCellProps = getBodyCellProps(cell);

                    return (
                      <TableCell
                        {...bodyCellProps}
                        key={cell.id}
                        data-pinned={column.getIsPinned() ? 'true' : undefined}
                        sx={[
                          (theme) => ({
                            ...pinnedStyles(column, theme, pinnedOffsets),
                            bgcolor: rows.length % 2 === 0 ? 'TwClrBaseGray025' : 'background.paper',
                            borderBottom: 'none',
                          }),
                          ...(Array.isArray(bodyCellProps?.sx) ? bodyCellProps.sx : [bodyCellProps?.sx]),
                        ]}
                      >
                        {definition.renderDraftCell?.({
                          row: { id: draftRowId, original: draftRow.original },
                          column,
                          isEditing: true,
                          isCreating: true,
                          isSaving: isSavingDraft,
                        })}
                      </TableCell>
                    );
                  })}
                </TableRow>
              )}
              {!isLoading && rows.length === 0 && !hasDraft && (
                <TableRow>
                  <TableCell colSpan={Math.max(1, visibleColumns.length)}>
                    {renderEmptyRowsFallback?.({ table }) ?? strings.NO_RECORDS_TO_DISPLAY}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </ColumnDragTableContainer>
        {enableBottomToolbar && positionToolbarAlertBanner === 'bottom' && selectionBanner}
        {hasDraft && draftSaveFailed && (
          <Alert severity='error'>{strings.UNABLE_TO_SAVE_CHANGES_PLEASE_TRY_AGAIN}</Alert>
        )}
        {enableBottomToolbar && renderBottomToolbarCustomActions && (
          <Toolbar>{renderBottomToolbarCustomActions({ table, draft })}</Toolbar>
        )}
        {enablePagination && enableBottomToolbar && (
          <TablePagination
            component='div'
            sx={(theme) => ({
              boxShadow: `0 1px 2px -1px ${alpha(theme.palette.grey[700], 0.5)} inset`,
              '& .MuiTablePagination-displayedRows': { ...theme.typography.body2, color: 'text.primary' },
            })}
            showFirstButton={showFirstLastPageButtons}
            showLastButton={showFirstLastPageButtons}
            count={pageCountWithoutRowCount ? -1 : table.getRowCount()}
            slots={{ selectLabel: InputLabel, select: Select }}
            slotProps={{
              selectLabel: { sx: { mb: 0, flexShrink: 0 } },
              select: { sx: { ml: 1, mr: 4, flexShrink: 0 } },
              ...(pageCountWithoutRowCount
                ? {
                    actions:
                      tableTheme.direction === 'rtl'
                        ? { previousButton: nextPageButton, firstButton: lastPageButton }
                        : { nextButton: nextPageButton, lastButton: lastPageButton },
                  }
                : {}),
            }}
            page={table.state.pagination.pageIndex}
            rowsPerPage={table.state.pagination.pageSize}
            rowsPerPageOptions={Array.from(new Set([table.state.pagination.pageSize, 10, 25, 50, 100])).sort(
              (a, b) => a - b
            )}
            labelRowsPerPage={strings.ROWS_PER_PAGE}
            labelDisplayedRows={({ from, to, count }) =>
              pageCountWithoutRowCount
                ? `${rows.length ? from : 0}–${rows.length ? from + rows.length - 1 : 0}`
                : `${from.toLocaleString(getLocale())}-${to.toLocaleString(getLocale())} ${strings.OF} ${count.toLocaleString(getLocale())}`
            }
            getItemAriaLabel={(type) =>
              ({
                first: strings.FIRST_PAGE,
                last: strings.LAST_PAGE,
                next: strings.NEXT_PAGE,
                previous: strings.PREVIOUS_PAGE,
              })[type]
            }
            onPageChange={(_, page) => table.setPageIndex(page)}
            onRowsPerPageChange={(event) => table.setPageSize(Number(event.target.value))}
          />
        )}
      </Paper>
    </EditableTableToolbarRoot>
  );
};

export default EditableTable;
