import { z } from 'zod';
import { SafeError } from './errors.mjs';

export const querySchema = z
  .object({
    query: z
      .string()
      .max(300)
      .default('')
      .describe(
        'Local case-insensitive substring search across record values.',
      ),
    equals: z
      .record(
        z.string().max(100),
        z.union([z.string().max(300), z.number(), z.boolean()]),
      )
      .default({})
      .describe(
        'Local exact field filters, e.g. {"id": "123"}. Inspect returned fields first.',
      ),
    offset: z.number().int().min(0).max(1000000).default(0),
    limit: z.number().int().min(1).max(200).default(50),
  })
  .strict();
export function selectRecords(rows, input) {
  const { query, equals, offset, limit } = querySchema.parse(input);
  const needle = query.toLowerCase();
  const filters = Object.entries(equals);
  const matches = rows.filter(
    (row) =>
      (!needle || JSON.stringify(row).toLowerCase().includes(needle)) &&
      filters.every(
        ([field, value]) =>
          Object.hasOwn(row, field) && String(row[field]) === String(value),
      ),
  );
  const records = [];
  let size = 0;
  for (const row of matches.slice(offset, offset + limit)) {
    const length = Buffer.byteLength(JSON.stringify(row));
    if (size + length > 120000) break;
    records.push(row);
    size += length;
  }
  if (matches.length > offset && !records.length)
    throw new SafeError('Posamezen zapis je prevelik za MCP odgovor.');
  return {
    records,
    fetched_count: rows.length,
    matched_count: matches.length,
    next_offset:
      offset + records.length < matches.length ? offset + records.length : null,
    scope:
      'Filters and pagination are local over the upstream select-all response. Upstream completeness is not independently verified; do not infer full accounting totals.',
  };
}
