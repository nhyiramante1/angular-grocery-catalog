/**
 * Small readers for the instructor's JSON. It comes from a server, so any field can be missing,
 * null or the wrong type; each helper turns that into a value the rest of the code can trust.
 */

export const asArray = <T>(value: unknown): readonly T[] => (Array.isArray(value) ? value : []);

export const textOrNull = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

export const finiteNumberOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
