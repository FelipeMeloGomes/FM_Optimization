// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useListSelection } from './use-list-selection';

interface Item {
  id: string;
  name: string;
}

const A: Item = { id: 'a', name: 'A' };
const B: Item = { id: 'b', name: 'B' };

describe('useListSelection', () => {
  it('começa vazio, alterna, seleciona tudo e limpa', () => {
    const { result } = renderHook(
      ({ items }: { items: Item[] }) => useListSelection(items),
      { initialProps: { items: [A, B] } }
    );

    expect(result.current.selectedIds.size).toBe(0);
    expect(result.current.availableIds).toEqual(['a', 'b']);
    expect(result.current.allSelected).toBe(false);

    act(() => result.current.toggle('a'));
    expect(result.current.selectedItems).toEqual([A]);
    expect(result.current.isSelected('a')).toBe(true);

    act(() => result.current.selectAll());
    expect(result.current.selectedIds).toEqual(new Set(['a', 'b']));
    expect(result.current.allSelected).toBe(true);

    act(() => result.current.clear());
    expect(result.current.selectedIds.size).toBe(0);
    expect(result.current.allSelected).toBe(false);
  });

  it('poda ids que saíram da lista visível e mantém os que ficaram', () => {
    const { result, rerender } = renderHook(
      ({ items }: { items: Item[] }) => useListSelection(items),
      { initialProps: { items: [A, B] } }
    );

    act(() => result.current.selectAll());
    rerender({ items: [B] });

    expect(result.current.selectedIds).toEqual(new Set(['b']));
    expect(result.current.selectedItems).toEqual([B]);
    expect(result.current.allSelected).toBe(true);
  });

  it('não considera tudo selecionado com lista vazia', () => {
    const { result } = renderHook(() => useListSelection<Item>([]));
    expect(result.current.allSelected).toBe(false);
    act(() => result.current.selectAll());
    expect(result.current.selectedIds.size).toBe(0);
  });
});
