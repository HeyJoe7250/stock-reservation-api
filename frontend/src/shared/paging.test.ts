import { describe, expect, test } from 'vitest';
import { readPage } from './paging';

describe('the page in the address', () => {
  test.each([
    [null, 0], ['1', 0], ['3', 2], ['2.7', 1], ['0', 0], ['-4', 0], ['x', 0], ['9999999', 1_000_000], ['Infinity', 1_000_000],
  ])('%s is page %i', (text, page) => {
    expect(readPage(text)).toBe(page);
  });
});
