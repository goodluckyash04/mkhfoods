/**
 * Computes collision-free sequential sortOrder assignments (0..n-1)
 * given the current canonical items and a requested orderedIds list.
 * - Preserves concurrent items not present in orderedIds at the end.
 * - Ignores stale IDs in orderedIds that are no longer in items.
 */
export function reindexOrder<T extends { id: string }>(
  items: readonly T[],
  orderedIds: readonly string[],
): Array<{ id: string; sortOrder: number }> {
  const existingIds = new Set(items.map((item) => item.id));
  const seen = new Set<string>();
  const finalIds: string[] = [];

  for (const id of orderedIds) {
    if (existingIds.has(id) && !seen.has(id)) {
      seen.add(id);
      finalIds.push(id);
    }
  }

  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      finalIds.push(item.id);
    }
  }

  return finalIds.map((id, index) => ({
    id,
    sortOrder: index,
  }));
}

export function moveItemById<T extends { id: string }>(
  items: readonly T[],
  activeId: string,
  overId: string,
): T[] {
  const fromIdx = items.findIndex((i) => i.id === activeId);
  const toIdx = items.findIndex((i) => i.id === overId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}
