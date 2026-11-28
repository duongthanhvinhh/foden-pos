import { z } from "zod";

export const entityBase = {
  id: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
};

export const nullableString = z.string().nullable();
export const nullableNumber = z.coerce.number().nullable();
