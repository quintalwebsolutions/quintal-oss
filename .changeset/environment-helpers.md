---
"@quintal/environment": major
---

Breaking: this new major version ships a new API that defines values with helpers instead of plain objects and strings.

This eliminates the reserved keywords and ambiguity in the API, allows you to switch between sets of values with the new `select` helper, and check rules across values with `refine` at every level.

- `value({ value, schema?, isServerOnly? })` defines a variable. Without a schema, it's a required string.
- `group({ ... }, { isServerOnly?, refine? })` groups values.
- `select({ value, key, cases })` picks one group of values by mode, typed as a discriminated union on `key`. Only the selected case is validated.
- `refine: (values, addIssue) => …` on a `group` or `select` checks rules across its values. `addIssue(path, message)` takes a typed, dotted path like `'auth.provider'`. For rules across the whole environment, put it on the root `group`.
- `values` takes any definition: usually a `group`, or a `select` to make the whole environment a discriminated union.

**Migrating from v2**

1. Wrap each value in `value()`: `{ value, schema, isServerOnly }` objects as they are, plain `process.env.NAME` values as `value({ value: process.env.NAME })`.
2. Wrap each nested object, and `values` itself, in `group()`.

```diff
  createEnvironment({
-   values: {
+   values: group({
-     nodeEnv: process.env.NODE_ENV,
+     nodeEnv: value({ value: process.env.NODE_ENV }),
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
