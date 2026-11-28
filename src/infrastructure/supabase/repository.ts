import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { ConflictError, InfrastructureError, NotFoundError, ValidationError } from "@/core/errors";
import type { CrudRepository, ListQuery } from "@/core/repository";
import { createLogger } from "@/infrastructure/logger";
import { entityToRow, rowToEntity, toSnakeKey } from "./mapper";

const log = createLogger("repository");

export function mapPostgrestError(error: PostgrestError, entity: string): Error {
  switch (error.code) {
    case "23505":
      return new ConflictError(`${entity} already exists`, { cause: error, publicMessage: `This ${entity.toLowerCase()} already exists.`, text: { key: "duplicate" } });
    case "23503":
      return new ValidationError(`${entity} references a missing record`);
    case "23514":
    case "22P02":
    case "22001":
      return new ValidationError(`${entity} has invalid values: ${error.message}`);
    case "PGRST116":
      return new NotFoundError(entity);
    case "42501":
      // Missing GRANT (configuration problem), not a missing row: surface it loudly in logs.
      return new InfrastructureError(`${entity}: permission denied (${error.message}). Check table GRANTs (migration 0006) and that the anon/publishable key is used, not a secret key.`, error);
    default:
      return new InfrastructureError(`${entity}: ${error.message}`, error);
  }
}

/**
 * Generic Supabase repository. Rows are validated with the entity schema, so
 * schema drift surfaces as an explicit error instead of silent `undefined`s.
 */
export class SupabaseCrudRepository<T extends { id: string }, TInput extends object>
  implements CrudRepository<T, TInput>
{
  constructor(
    protected readonly db: SupabaseClient,
    protected readonly table: string,
    protected readonly schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    protected readonly entityName: string,
    protected readonly columns = "*",
  ) {}

  protected parse(row: unknown): T {
    const parsed = this.schema.safeParse(rowToEntity(row as Record<string, unknown>));
    if (!parsed.success) {
      log.error("row failed schema validation", { table: this.table, issues: parsed.error.issues.slice(0, 5) });
      throw new InfrastructureError(`${this.table} row does not match the domain schema`, parsed.error);
    }
    return parsed.data;
  }

  protected parseMany(rows: unknown[] | null): T[] {
    return (rows ?? []).map((r) => this.parse(r));
  }

  protected fail(error: PostgrestError): never {
    throw mapPostgrestError(error, this.entityName);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  protected applyQuery(builder: any, query?: ListQuery<T>): any {
    let q = builder;
    for (const [field, value] of Object.entries(query?.where ?? {})) {
      q = value === null ? q.is(toSnakeKey(field), null) : q.eq(toSnakeKey(field), value);
    }
    if (query?.between) {
      const col = toSnakeKey(query.between.field);
      if (query.between.from) q = q.gte(col, query.between.from);
      if (query.between.to) q = q.lte(col, query.between.to);
    }
    return q;
  }

  async list(query?: ListQuery<T>): Promise<T[]> {
    let q = this.applyQuery(this.db.from(this.table).select(this.columns), query);
    for (const order of query?.orderBy ?? []) q = q.order(toSnakeKey(order.field), { ascending: order.ascending ?? true });
    if (query?.limit) q = q.limit(query.limit);
    const { data, error } = await q;
    if (error) this.fail(error);
    return this.parseMany(data);
  }

  async findById(id: string): Promise<T | null> {
    const { data, error } = await this.db.from(this.table).select(this.columns).eq("id", id).maybeSingle();
    if (error) this.fail(error);
    return data ? this.parse(data) : null;
  }

  async count(query?: Pick<ListQuery<T>, "where" | "between">): Promise<number> {
    const { count, error } = await this.applyQuery(
      this.db.from(this.table).select("id", { count: "exact", head: true }),
      query,
    );
    if (error) this.fail(error);
    return count ?? 0;
  }

  async create(input: TInput): Promise<T> {
    const { data, error } = await this.db
      .from(this.table)
      .insert(entityToRow(input as Record<string, unknown>))
      .select(this.columns)
      .single();
    if (error) this.fail(error);
    return this.parse(data);
  }

  async update(id: string, input: Partial<TInput>): Promise<T> {
    const { data, error } = await this.db
      .from(this.table)
      .update(entityToRow(input as Record<string, unknown>))
      .eq("id", id)
      .select(this.columns)
      .single();
    if (error) this.fail(error);
    return this.parse(data);
  }

  async delete(id: string): Promise<void> {
    const { error, count } = await this.db.from(this.table).delete({ count: "exact" }).eq("id", id);
    if (error) this.fail(error);
    if (count === 0) throw new NotFoundError(this.entityName, id);
  }
}
