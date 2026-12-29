import { isActiveFilter, normalizeSavedFilters } from './filterValues';

test.each([
  ['zero', 0, true],
  ['false', false, true],
  ['text', 'search', true],
  ['whitespace', ' ', true],
  ['empty string', '', false],
  ['null', null, false],
  ['undefined', undefined, false],
  ['empty selection', [], false],
  ['selection', ['one', 'two'], true],
  ['selection containing zero', [0], true],
  ['empty range', ['', undefined], false],
  ['range with null bounds', [null, null], false],
  ['lower bound', [0, undefined], true],
  ['upper bound', [undefined, 10], true],
  ['both bounds', [1, 10], true],
] as const)('classifies %s', (_name, value, expected) => {
  expect(isActiveFilter({ value })).toBe(expected);
});

test('removes inactive saved filters while preserving active values, order, and open range bounds', () => {
  const saved = [
    { id: 'empty', value: '' },
    { id: 'zero', value: 0 },
    { id: 'none', value: [] },
    { id: 'tags', value: ['a', 'b'] },
    { id: 'min', value: [0, null] },
    { id: 'max', value: [null, 5] },
    { id: 'empty-range', value: [null, ''] },
    { id: 'whitespace', value: ' ' },
  ];
  const original = structuredClone(saved);

  expect(normalizeSavedFilters(saved)).toEqual([saved[1], saved[3], saved[4], saved[5], saved[7]]);
  expect(saved).toEqual(original);
  expect(normalizeSavedFilters([])).toEqual([]);
});

test.each([
  ['null', null],
  ['object', {}],
  ['string', '[]'],
  ['null entry', [null]],
  ['non-object entry', ['filter']],
  ['missing id', [{ value: 'x' }]],
  ['non-string id', [{ id: 1, value: 'x' }]],
  ['missing value', [{ id: 'name' }]],
  ['mixed valid and invalid entries', [{ id: 'name', value: 'x' }, null]],
] as const)('rejects malformed persisted filters: %s', (_name, value) => {
  expect(normalizeSavedFilters(value)).toBeUndefined();
});
