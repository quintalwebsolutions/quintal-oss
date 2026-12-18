import type { ZodType } from 'zod';

export type NodeBase<TOutput, TPaths extends string> = {
  isServerOnly: boolean;
  /** Type-only: the parsed type of the node. */
  '~output'?: TOutput;
  /** Type-only: the dotted paths into the node, for `addIssue`. A return type, so `never` survives inference. */
  '~paths'?: () => TPaths;
};

export type CommonNodeOptions = {
  /**
   * Only make the value available on the server. Reading it on the client calls `onAccessError`.
   * @defaultValue false
   */
  isServerOnly?: boolean;
};

export type RefineNodeOption<TValues, TPaths extends string> = {
  /**
   * Cross-field validation.
   *
   * - Receives the parsed values. Report issues with the `addIssue(path, message)` callback.
   * - `path` is relative to the values. Only runs once the values are valid.
   * - On the client, a rule that reads a server-only value is skipped.
   */
  // A method, so a node with a rule for specific values still fits the generic node type.
  refine?(values: TValues, addIssue: (path: TPaths, message: string) => void): void;
};

export interface ValueNode<TOutput = unknown> extends NodeBase<TOutput, never> {
  type: 'value';
  value: string | undefined;
  schema: ZodType;
}

export interface GroupNode<TOutput = unknown, TPaths extends string = string>
  extends NodeBase<TOutput, TPaths>,
    RefineNodeOption<TOutput, TPaths> {
  type: 'group';
  children: Map<string, Node>;
}

export interface SelectNode<TOutput = unknown, TPaths extends string = string>
  extends NodeBase<TOutput, TPaths>,
    RefineNodeOption<TOutput, TPaths> {
  type: 'select';
  value: string | undefined;
  key: string;
  cases: Record<string, GroupNode>;
}

export type Node = ValueNode | GroupNode | SelectNode;
export type EnvNode = Node | string | undefined;
export type EnvValues = { [name: string]: EnvNode };

export type UnwrapNode<TNode> = TNode extends NodeBase<infer TOutput, string> ? TOutput : string;
export type NodePaths<TNode> = TNode extends NodeBase<unknown, infer TPaths> ? TPaths : never;

export type Prettify<TType> = { [TKey in keyof TType]: TType[TKey] } & {};
