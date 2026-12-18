import type {
  CommonNodeOptions,
  EnvValues,
  GroupNode,
  NodePaths,
  Prettify,
  RefineNodeOption,
  UnwrapNode,
} from '../node.ts';

type UnwrapValues<TValues> = Prettify<{ [TName in keyof TValues]: UnwrapNode<TValues[TName]> }>;

type GroupPaths<TValues> = {
  [TName in keyof TValues & string]: TName | `${TName}.${NodePaths<TValues[TName]>}`;
}[keyof TValues & string];

export type GroupNodeOptions<TValues extends EnvValues> = CommonNodeOptions &
  RefineNodeOption<UnwrapValues<TValues>, GroupPaths<TValues>>;

/**
 * A group of environment variable values.
 * @example group({ min: value(...), max: value(...) }, { refine: (values, addIssue) => {...} })
 */
export const group = <TValues extends EnvValues>(
  values: TValues,
  opts: GroupNodeOptions<TValues> = {},
): GroupNode<UnwrapValues<TValues>, GroupPaths<TValues>> => ({
  type: 'group',
  children: new Map(Object.entries(values)),
  isServerOnly: opts.isServerOnly ?? false,
  refine: opts.refine,
});
