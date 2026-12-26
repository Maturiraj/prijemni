// @vitest-environment happy-dom
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CompareView from '@/components/prijemni/CompareView.js?lang.jsx';

vi.mock('@/lib/content/useCopy', () => ({ useCopy: () => ({ c: (k) => k }) }));
vi.mock('@/lib/prijemni/scores', () => ({ getUserScores: () => Promise.resolve(null) }));
vi.mock('@/components/prijemni/CompareSetsDrawer', () => ({ default: () => null }));
vi.mock('@/components/prijemni/CompareInsight', () => ({ default: () => null }));
vi.mock('@/components/ui/Skeleton', () => ({ Sk: () => null }));
afterEach(cleanup);

it('updates subjects and study material when refreshed data keeps the same study IDs', async () => {
  const original = { id: 'same-id', naziv: 'Studij', predmeti: ['Stari predmet'], gradivo: ['Staro gradivo'] };
  let view;
  await act(async () => { view = render(<CompareView open proStatus="standard" studiji={[original]} />); });
  expect(screen.getByText(/Stari predmet/)).toBeTruthy();
  fireEvent.click(screen.getByText('Gradivo'));
  view.rerender(<CompareView open proStatus="standard" studiji={[{ ...original, predmeti: ['Novi predmet'], gradivo: ['Novo gradivo'] }]} />);
  expect(screen.queryByText(/Stari predmet/)).toBeNull();
  expect(screen.getByText(/Novi predmet/)).toBeTruthy();
  expect(screen.queryByText(/Staro gradivo/)).toBeNull();
  expect(screen.getByText(/Novo gradivo/)).toBeTruthy();
});

it('Standard prikazuje najviše dva studija i kad ih je odabrano više', async () => {
  const studiji = ['A', 'B', 'C', 'D'].map((x) => ({ id: x, naziv: `Studij ${x}`, predmeti: [] }));
  let view;
  await act(async () => { view = render(<CompareView open proStatus="standard" studiji={studiji} />); });
  expect(view.container.querySelectorAll('.cv-col-head')).toHaveLength(2);
  expect(screen.getByText(/Prikazana su prva 2 od 4/)).toBeTruthy();
  view.rerender(<CompareView open proStatus="allowed" studiji={studiji} isPro />);
  expect(view.container.querySelectorAll('.cv-col-head')).toHaveLength(4);
  expect(screen.queryByText(/Prikazana su prva/)).toBeNull();
});
