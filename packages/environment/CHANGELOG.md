# @quintal/environment

## 3.0.1

### Patch Changes

- 6b024ec: `createEnvironment` takes the root definition as its first argument, and the options as an optional second argument. The `values` option is gone.
  
  ```diff
  - createEnvironment({ values: group({ ... }), isServer: false });
  + createEnvironment(group({ ... }), { isServer: false });
  ```

## 3.0.0

### Major Changes

- 8785ff7: Breaking: this new major version ships a new API that defines values with helpers instead of plain objects and strings.
  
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

## 2.2.0

### Minor Changes

- c2639b6: Ship as ESM-only and bundle with tsdown

## 2.1.1

### Patch Changes

- baa470a: Tweak `isDisabled` implementation to pass the source object through, instead of just returning `null`

## 2.1.0

### Minor Changes

- ac94488: Add `isDisabled` property to fully disable the environment variable validation

## 2.0.0

### Major Changes

- dbddcd3: Bump Zod dependency to v4

### Patch Changes

- e290a5c: Chore: bump dependencies and update config files

## 1.0.1

### Patch Changes

- acde6bf: Externalize dependencies
- 2731baa: Fix codecov link in README

## 1.0.0

### Major Changes

- 033fc08: First major release

### Patch Changes

- 782dc4c: Update all packages and pipelines

## 0.2.0

### Minor Changes

- 5a10c60: Support providing the environment variable directly as a string

## 0.1.0

### Minor Changes

- a9eac34: Init package
