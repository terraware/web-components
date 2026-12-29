import { descendingComparator, getComparator, stableSort } from './sort';

const rowA = {
  string1: 'foo',
  string2: 'same',
  number1: '1050',
  number2: '150',
  number3: '1.100',
};

const rowB = {
  string1: 'barbaz',
  string2: 'same',
  number1: '1099',
  number2: '21.001',
  number3: '1.1',
};

test('compare unequal string fields', () => {
  const cmp = descendingComparator(rowA, rowB, 'string1', 'desc');
  expect(cmp).toEqual(-1);
});

test('compare equal string fields', () => {
  const cmp = descendingComparator(rowA, rowB, 'string2', 'desc');
  expect(cmp).toEqual(0);
});

test('compare unequal number fields with same whole number digits', () => {
  const cmp = descendingComparator(rowA, rowB, 'number1', 'desc');
  expect(Math.sign(cmp)).toEqual(1);
});

test('compare unequal number fields with differing whole number digits', () => {
  const cmp = descendingComparator(rowA, rowB, 'number2', 'desc');
  expect(Math.sign(cmp)).toEqual(-1);
});

test('compare equal number fields', () => {
  const cmp = descendingComparator(rowA, rowB, 'number3', 'desc');
  expect(Math.sign(cmp)).toEqual(0);
});

test('sorts numeric values and numeric strings in ascending order, including negatives and zero', () => {
  const values = [10, '-2', 0, '3.5', -10, '0'];
  const rows = values.map((value) => ({ value }));
  const sorted = stableSort(rows, getComparator('asc', 'value', descendingComparator));

  expect(sorted.map((row) => row.value)).toEqual([-10, '-2', 0, '0', '3.5', 10]);
});

test.each(['asc', 'desc'] as const)('sorts numbers before text and puts blank values last in %s order', (order) => {
  const values = ['pear', null, '10', undefined, '  ', -2, 'apple', 0, ''];
  const rows = values.map((value) => ({ value }));
  const sorted = stableSort(rows, (a, b) => descendingComparator(a, b, 'value', order));

  expect(sorted.map((row) => row.value)).toEqual(
    order === 'asc'
      ? [-2, 0, '10', 'apple', 'pear', null, undefined, '  ', '']
      : ['10', 0, -2, 'pear', 'apple', null, undefined, '  ', '']
  );
});

test.each(['asc', 'desc'] as const)('sorts booleans and boolean strings together with blanks last in %s order', (order) => {
  const values = [true, null, 'false', undefined, 'true', '  ', false, ''];
  const rows = values.map((available) => ({ available }));
  const sorted = stableSort(rows, (a, b) => descendingComparator(a, b, 'available', order));

  expect(sorted.map((row) => row.available)).toEqual(
    order === 'asc'
      ? ['false', false, true, 'true', null, undefined, '  ', '']
      : [true, 'true', 'false', false, null, undefined, '  ', '']
  );
});

test('keeps equal values in input order and leaves the original array unchanged', () => {
  const rows = [
    { id: 'first', value: '2' },
    { id: 'low', value: 1 },
    { id: 'second', value: 2 },
    { id: 'third', value: '2.0' },
  ];
  const original = [...rows];
  const sorted = stableSort(rows, getComparator('asc', 'value', descendingComparator));

  expect(sorted.map((row) => row.id)).toEqual(['low', 'first', 'second', 'third']);
  expect(rows).toEqual(original);
  expect(sorted).not.toBe(rows);
  expect(sorted[1]).toBe(rows[0]);
});
