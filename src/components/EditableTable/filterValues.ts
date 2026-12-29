import type { EditableTableFilterSelectOption } from './types';

export const getFilterOptionValue = (option: EditableTableFilterSelectOption) =>
  typeof option === 'string' ? option : option.value;

export const getFilterOptionLabel = (options: EditableTableFilterSelectOption[] | undefined, value: unknown) => {
  const option = options?.find((item) => getFilterOptionValue(item) === value);
  const fallback = String(value);

  return option !== undefined && typeof option !== 'string'
    ? option.label
    : value === null || value === undefined
      ? ''
      : fallback;
};

export const toDateInputValue = (value: unknown): string => {
  const date =
    value instanceof Date
      ? Number.isNaN(value.getTime())
        ? ''
        : value.toISOString()
      : value && typeof value === 'object' && 'format' in value && typeof value.format === 'function'
        ? value.format('YYYY-MM-DD')
        : value;

  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(date) ? date.slice(0, 10) : '';
};

export const isActiveFilter = (filter: { value: unknown }): boolean => {
  const values = Array.isArray(filter.value) ? filter.value : [filter.value];

  return values.some((value) => value !== null && value !== undefined && value !== '');
};

export const normalizeSavedFilters = (value: unknown): { id: string; value: unknown }[] | undefined => {
  if (
    !Array.isArray(value) ||
    !value.every(
      (filter: unknown): filter is { id: string; value: unknown } =>
        typeof filter === 'object' &&
        filter !== null &&
        'id' in filter &&
        typeof filter.id === 'string' &&
        'value' in filter
    )
  ) {
    return undefined;
  }

  return value.filter(isActiveFilter);
};
