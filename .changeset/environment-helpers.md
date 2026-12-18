---
"@quintal/environment": major
---

Define values with helpers, switch between sets of values with `select`, and check rules across values with `refine`.

- `value({ value, schema?, isServerOnly? })` defines a variable. `process.env.NAME` still works as a shorthand for a required string.
- `group({ ... }, { isServerOnly?, refine? })` groups values.
- `select({ value, key, cases })` picks one group of values by mode, typed as a discriminated union on `key`. Only the selected case is validated.
- `refine: (values, addIssue) => …` on a `group` or `select` checks rules across its values. `addIssue(path, message)` takes a typed, dotted path like `'auth.provider'`. For rules across the whole environment, put it on the root `group`.
- No reserved keys: any variable name is allowed.

**Migrating from v2**

1. Wrap each `{ value, schema, isServerOnly }` object in `value()`.
2. Wrap each nested object, and `values` itself, in `group()`.
3. Plain `process.env.NAME` values stay as they are.

```diff
  createEnvironment({
-   values: {
+   values: group({
      nodeEnv: process.env.NODE_ENV,
-     port: { value: process.env.PORT, schema: z.coerce.number() },
+     port: value({ value: process.env.PORT, schema: z.coerce.number() }),
-     database: {
-       url: { value: process.env.DATABASE_URL, isServerOnly: true },
-     },
-   },
+     database: group({
+       url: value({ value: process.env.DATABASE_URL, isServerOnly: true }),
+     }),
+   }),
  });
```

Behaviour changes:

- An empty `process.env.NAME` now counts as missing, like `{ value: '' }` already did.
- With `isDisabled`, reading a server-only value on the client now calls `onAccessError`.
