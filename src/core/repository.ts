/** Framework-free repository contracts shared by every bounded context. */
export type Scalar = string | number | boolean | null;

export interface ListQuery<T> {
  /** Equality filters on entity fields (camelCase); may include non-entity columns such as `userId`. */
  where?: Partial<Record<(keyof T & string) | "userId", Scalar>>;
  /** Inclusive range filter, e.g. dates. */
  between?: { field: keyof T & string; from?: string; to?: string };
  orderBy?: { field: keyof T & string; ascending?: boolean }[];
  limit?: number;
}

export interface ReadRepository<T> {
  list(query?: ListQuery<T>): Promise<T[]>;
  findById(id: string): Promise<T | null>;
  count(query?: Pick<ListQuery<T>, "where" | "between">): Promise<number>;
}

export interface CrudRepository<T, TInput> extends ReadRepository<T> {
  create(input: TInput): Promise<T>;
  update(id: string, input: Partial<TInput>): Promise<T>;
  delete(id: string): Promise<void>;
}
