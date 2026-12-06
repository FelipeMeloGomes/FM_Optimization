import type { EssentialListItem } from '../../electron/shared/ipc-types';

export function normalizeEssentialSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function matchesEssential(
  item: Pick<EssentialListItem, 'name' | 'description' | 'packageId'>,
  query: string
): boolean {
  const needle = normalizeEssentialSearch(query);
  if (!needle) return true;
  return normalizeEssentialSearch(`${item.name} ${item.description} ${item.packageId}`).includes(
    needle
  );
}

export function filterEssentials(
  items: EssentialListItem[],
  query: string
): EssentialListItem[] {
  if (!query.trim()) return items;
  return items.filter((item) => matchesEssential(item, query));
}
