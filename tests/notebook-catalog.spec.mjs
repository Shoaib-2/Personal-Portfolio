import { expect, test } from '@playwright/test';
import { selectNotebookProgress } from '../src/lib/notebookProgress.js';

test('reading list follows the catalogue and counts distinct published IDs', () => {
  const published = ['rankforge', '', null, 'curalink', 'rankforge', ' ', undefined];
  const stamps = new Set(['curalink', 'retired-project', 'rankforge', '']);
  expect(selectNotebookProgress(published, stamps)).toEqual({
    explored: ['rankforge', 'curalink'], total: 2, complete: true,
  });
});

test('publishing a new page reopens a completed notebook', () => {
  const stamps = new Set(['curalink']);
  expect(selectNotebookProgress(['curalink'], stamps).complete).toBe(true);
  expect(selectNotebookProgress(['curalink', 'sendstream'], stamps)).toEqual({
    explored: ['curalink'], total: 2, complete: false,
  });
});

test('an empty catalogue earns no completion even when stamps exist', () => {
  expect(selectNotebookProgress([], new Set(['retired-project']))).toEqual({
    explored: [], total: 0, complete: false,
  });
});
