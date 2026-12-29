export function descendingComparator<T>(a: T, b: T, orderBy: keyof T, order: SortOrder): number {
  const aValue = a[orderBy] ?? '';
  const bValue = b[orderBy] ?? '';
  const aEmpty = isEmptyValue(aValue.toString());
  const bEmpty = isEmptyValue(bValue.toString());

  if (aEmpty || bEmpty) {
    return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  }

  const aNumber = toSortNumber(aValue);
  const bNumber = toSortNumber(bValue);
  const aIsNumber = !Number.isNaN(aNumber);
  const bIsNumber = !Number.isNaN(bNumber);

  if (aIsNumber && bIsNumber) {
    return order === 'asc' ? aNumber - bNumber : bNumber - aNumber;
  }
  if (aIsNumber !== bIsNumber) {
    return aIsNumber ? -1 : 1;
  }

  if (aValue < bValue) {
    return order === 'asc' ? -1 : 1;
  }
  if (aValue > bValue) {
    return order === 'asc' ? 1 : -1;
  }

  return 0;
}

const toSortNumber = (value: unknown): number => {
  if (value === 'true') {
    return 1;
  }
  if (value === 'false') {
    return 0;
  }

  return Number(value);
};

function isEmptyValue(value: string): boolean {
  return value.trim() === '';
}

export type SortOrder = 'asc' | 'desc';

export function getComparator<Key extends keyof any>(
  order: SortOrder,
  orderBy: Key,
  sorting: (a: any, b: any, orderBy: any, order: SortOrder) => number
): (a: { [key in Key]?: string | number | [] }, b: { [key in Key]?: string | number | [] }) => number {
  return (a, b) => sorting(a, b, orderBy, order);
}

export function stableSort<T>(array: T[], comparator: (a: T, b: T) => number): T[] {
  const stabilizedThis = array.map((el, index) => [el, index] as [T, number]);
  stabilizedThis.sort((a, b) => {
    const order = comparator(a[0], b[0]);
    if (order !== 0) {
      return order;
    }

    return a[1] - b[1];
  });

  return stabilizedThis.map((el) => el[0]);
}
