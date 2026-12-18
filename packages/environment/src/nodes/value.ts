import { type ZodType, z } from 'zod';

import type { CommonNodeOptions, ValueNode } from '../node.ts';

export type ValueNodeOptions<TSchema extends ZodType> = CommonNodeOptions & {
  /**
   * The raw value. Empty strings count as missing.
   * @example process.env.DATABASE_URL
   */
  value: string | undefined;
  /**
   * Zod schema that validates and transforms the value.
   * @defaultValue z.string()
   */
  schema?: TSchema;
};

/**
 * A single environment variable value.
 * @example value({ value: process.env.PORT, schema: z.coerce.number().int().default(3000) })
 */
export const value = <TSchema extends ZodType = z.ZodString>(
  opts: ValueNodeOptions<TSchema>,
): ValueNode<z.output<TSchema>> => ({
  type: 'value',
  value: opts.value || undefined,
  schema: opts.schema ?? z.string(),
  isServerOnly: opts.isServerOnly ?? false,
});
