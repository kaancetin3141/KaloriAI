import { z } from "zod";
import { EMBEDDING_SIZE, type LearnedPrint } from "./predict";

const unit = z.number().min(0).max(1);

export const embeddingSchema = z.array(z.number().finite()).length(EMBEDDING_SIZE);

export const predictionSchema = z.object({
  v: z.literal(2),
  candidates: z.array(z.object({ label: z.string().max(80), p: unit })).min(1).max(8),
  notFood: unit,
  embedding: embeddingSchema,
});

/**
 * DB satırları → öğrenilmiş özetler. Eski motorun 16 sayılık renk kayıtları
 * boyutları tutmadığı için burada elenir.
 */
export function parsePrints(rows: { foodId: string; features: string }[]): LearnedPrint[] {
  return rows.flatMap((r) => {
    try {
      const parsed = embeddingSchema.safeParse(JSON.parse(r.features));
      return parsed.success ? [{ foodId: r.foodId, embedding: parsed.data }] : [];
    } catch {
      return [];
    }
  });
}
