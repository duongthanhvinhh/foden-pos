/** Shallow key conversion between Postgres snake_case and domain camelCase. */
export const toCamelKey = (key: string) => key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
export const toSnakeKey = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

// Shallow on purpose: jsonb payloads (metrics, content_json) keep their own keys.
export function rowToEntity(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [toCamelKey(k), v]));
}

export function entityToRow(entity: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(entity)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [toSnakeKey(k), v]),
  );
}
