export const MAX_IMAGES_PER_PRODUCT = 5;

export function computeTargetSize(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0 || maxSide <= 0) {
    throw new Error("Dimensions and maxSide must be positive numbers.");
  }

  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width: Math.round(width), height: Math.round(height) };
  }

  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function canAddImage(
  currentCount: number,
  max: number = MAX_IMAGES_PER_PRODUCT,
): boolean {
  return currentCount >= 0 && currentCount < max;
}

export function nextPrimaryAfterDelete<
  T extends { id: string; isPrimary: boolean; sortOrder: number },
>(images: T[], deletedId: string): string | null {
  const deleted = images.find((img) => img.id === deletedId);
  if (!deleted || !deleted.isPrimary) {
    return null;
  }

  const remaining = images
    .filter((img) => img.id !== deletedId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return remaining[0]?.id ?? null;
}

export function reorder<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }

  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function checkStorageBudget(
  usedBytes: number,
  newBytes: number,
  limitBytes: number,
  reserveBytes: number,
): {
  allowed: boolean;
  availableBytes: number;
  remainingAfterBytes: number;
} {
  const usableLimit = Math.max(0, limitBytes - reserveBytes);
  const availableBytes = Math.max(0, usableLimit - usedBytes);
  const allowed =
    usedBytes >= 0 &&
    newBytes >= 0 &&
    usedBytes + newBytes <= usableLimit;
  const remainingAfterBytes = Math.max(0, usableLimit - (usedBytes + newBytes));

  return {
    allowed,
    availableBytes,
    remainingAfterBytes,
  };
}

export function getStorageLimitsBytes(): {
  limitBytes: number;
  reserveBytes: number;
  limitMb: number;
  reserveMb: number;
} {
  const rawLimit = Number.parseInt(
    process.env.DB_STORAGE_LIMIT_MB ?? "1024",
    10,
  );
  const rawReserve = Number.parseInt(
    process.env.STORAGE_RESERVE_MB ?? "200",
    10,
  );

  const limitMb = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 1024;
  const reserveMb =
    Number.isFinite(rawReserve) && rawReserve >= 0 ? rawReserve : 200;

  return {
    limitMb,
    reserveMb,
    limitBytes: limitMb * 1024 * 1024,
    reserveBytes: reserveMb * 1024 * 1024,
  };
}
