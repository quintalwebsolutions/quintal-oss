import { type ZodError, type ZodType, z } from 'zod';

import type { EnvNode, GroupNode, Node, SelectNode, UnwrapNode } from './node.ts';
import { group, toNode } from './nodes/group.ts';

type CreateEnvironmentOptions<TValues extends EnvNode> = {
  /** The environment variables: usually a `group`, but any definition works. */
  values: TValues;
  /**
   * Skip validation and return the raw values.
   * @defaultValue false
   */
  isDisabled?: boolean;
  /**
   * Whether the code is running on the server.
   * @defaultValue typeof window === 'undefined'
   */
  isServer?: boolean;
  /**
   * Called when validation fails.
   * @defaultValue Throws an error listing every issue
   */
  onValidationError?: (error: ZodError) => never;
  /**
   * Called when a server-only value is read on the client.
   * @defaultValue Throws an error
   */
  onAccessError?: (variableName: string) => never;
};

/** The case a select picks, or an empty group when its value is not a case. */
const selectedCase = (node: SelectNode): GroupNode =>
  Object.entries(node.cases).find(([name]) => name === node.value)?.[1] ?? group({});

/** The children of a group, or of the selected case of a select. */
const childrenOf = (node: GroupNode | SelectNode) =>
  node.type === 'group' ? node.children : selectedCase(node).children;

/** The raw values, as returned when validation is disabled. */
function rawOf(node: Node): unknown {
  if (node.type === 'value') return node.value;
  const values = Object.fromEntries(
    [...childrenOf(node)].map(([name, child]) => [name, rawOf(child)]),
  );
  return node.type === 'select' ? { [node.key]: node.value, ...values } : values;
}

function schemaOf(node: Node, isServer: boolean): ZodType {
  if (node.type === 'value') return node.schema;

  const shape: Record<string, ZodType> =
    node.type === 'select' ? { [node.key]: z.enum(Object.keys(node.cases)) } : {};
  for (const [name, child] of childrenOf(node))
    if (isServer || !child.isServerOnly) shape[name] = schemaOf(child, isServer);

  const object = z.object(shape);
  return node.type === 'select'
    ? withRefine(withRefine(object, selectedCase(node), isServer), node, isServer)
    : withRefine(object, node, isServer);
}

/**
 * Wraps the data of a group or select so reading a server-only value calls `onHidden`.
 * Without `onHidden` (on the server), nothing is hidden. Other data is returned as is.
 */
function guard<TData>(
  data: unknown,
  node: Node,
  onHidden: ((variableName: string) => never) | undefined,
  prefix?: string,
): TData {
  const children = node.type === 'value' ? undefined : childrenOf(node);
  const guarded =
    children && data instanceof Object
      ? new Proxy(data, {
          get(target, prop) {
            const result = Reflect.get(target, prop);
            const child = typeof prop === 'string' && children.get(prop);
            if (!child) return result;

            const path = prefix ? `${prefix}.${prop}` : prop;
            if (child.isServerOnly && onHidden) return onHidden(path);
            return guard(result, child, onHidden, path);
          },
        })
      : data;
  // The definitions guarantee the shape of `data`.
  return guarded as TData;
}

function withRefine(schema: ZodType, node: GroupNode | SelectNode, isServer: boolean): ZodType {
  const { refine } = node;
  if (!refine) return schema;
  
  // On the client, a rule that reads a server-only value is skipped.
  const skip = Symbol('skip');
  const onHidden = isServer
    ? undefined
    : () => {
        throw skip;
      };

  return schema.superRefine((data, ctx) => {
    try {
      refine(guard(data, node, onHidden), (path, message) =>
        ctx.addIssue({ code: 'custom', path: path.split('.'), message }),
      );
    } catch (e) {
      if (e !== skip) throw e;
    }
  });
}

/**
 * Validates environment variables and returns them as a typed object.
 * @example createEnvironment({ values: group({ port: value({ value: process.env.PORT, schema: z.coerce.number() }) }) })
 */
export function createEnvironment<TValues extends EnvNode>({
  values,
  isDisabled = false,
  isServer = typeof window === 'undefined',
  onValidationError = (error) => {
    throw new Error(`❌ Invalid environment variables:\n${z.prettifyError(error)}`);
  },
  onAccessError = (variableName) => {
    throw new Error(
      `❌ Attempted to access server-side environment variable '${variableName}' on the client`,
    );
  },
}: CreateEnvironmentOptions<TValues>): UnwrapNode<TValues> {
  const root = toNode(values);
  const onHidden = isServer ? undefined : onAccessError;
  if (isDisabled) return guard(rawOf(root), root, onHidden);

  const parsed = schemaOf(root, isServer).safeParse(rawOf(root));
  if (!parsed.success) return onValidationError(parsed.error);
  return guard(parsed.data, root, onHidden);
}

// biome-ignore lint/performance/noBarrelFile: The nodes are part of the public API
export { type GroupNodeOptions, group } from './nodes/group.ts';
export { type SelectNodeOptions, select } from './nodes/select.ts';
export { type ValueNodeOptions, value } from './nodes/value.ts';
