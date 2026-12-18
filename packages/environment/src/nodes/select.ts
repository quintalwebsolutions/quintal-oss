import type {
  CommonNodeOptions,
  GroupNode,
  NodePaths,
  Prettify,
  RefineNodeOption,
  SelectNode,
  UnwrapNode,
} from '../node.ts';

type UnwrapSelect<TKey extends string, TCases> = {
  [TCase in keyof TCases & string]: Prettify<
    { [TName in TKey]: TCase } & UnwrapNode<TCases[TCase]>
  >;
}[keyof TCases & string];

type SelectPaths<TKey extends string, TCases> = TKey | NodePaths<TCases[keyof TCases]>;

type CasesWithoutKey<TKey extends string, TCases> = {
  [TCase in keyof TCases]: TKey extends keyof UnwrapNode<TCases[TCase]>
    ? `❌ Case '${TCase & string}' contains '${TKey}', which is the key of its select`
    : unknown;
};

export type SelectNodeOptions<
  TKey extends string,
  TCases extends Record<string, GroupNode>,
> = CommonNodeOptions &
  RefineNodeOption<UnwrapSelect<TKey, TCases>, SelectPaths<TKey, TCases>> & {
    /**
     * The raw value that selects a case.
     * @example process.env.AUTH_PROVIDER
     */
    value: string | undefined;
    /**
     * The name of the discriminant in the result.
     * @example 'provider'
     */
    key: TKey;
    /** One `group` per case. A case can't contain `key`. */
    cases: TCases & NoInfer<CasesWithoutKey<TKey, TCases>>;
  };

/**
 * One of several sets of values, selected by `value`. Typed as a discriminated union on `key`.
 * Only the selected case is validated; any other value fails validation.
 * @example select({ value: process.env.AUTH_PROVIDER, key: 'provider', cases: { kinde: group({...}), mock: group({}) } })
 */
export const select = <const TKey extends string, TCases extends Record<string, GroupNode>>(
  opts: SelectNodeOptions<TKey, TCases>,
): SelectNode<UnwrapSelect<TKey, TCases>, SelectPaths<TKey, TCases>> => ({
  type: 'select',
  value: opts.value || undefined,
  key: opts.key,
  cases: opts.cases,
  isServerOnly: opts.isServerOnly ?? false,
  refine: opts.refine,
});
