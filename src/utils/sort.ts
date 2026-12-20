export function extractDesignNumber(title?: string): number {
  const m = String(title || '').match(/(\d+)/);
  return m ? Number.parseInt(m[1], 10) : 0;
}

/**
 * Always sorts gallery designs NEWEST UPLOADED FIRST:
 * 1. Exact upload timestamp (uploadedAt) descending
 * 2. Date (YYYY-MM-DD) descending
 * 3. Numeric ITSME design code descending (e.g. ITSME-015 before ITSME-003 before ITSME-001)
 */
export function sortGalleryNewestFirst<
  T extends { uploadedAt?: string; date?: string; title?: string },
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const tA = a.uploadedAt ? Date.parse(a.uploadedAt) : 0;
    const tB = b.uploadedAt ? Date.parse(b.uploadedAt) : 0;
    if (tA !== tB) return tB - tA;

    const dA = a.date ? Date.parse(a.date) : 0;
    const dB = b.date ? Date.parse(b.date) : 0;
    if (dA !== dB) return dB - dA;

    const nA = extractDesignNumber(a.title);
    const nB = extractDesignNumber(b.title);
    if (nA !== nB) return nB - nA;

    return 0;
  });
}
