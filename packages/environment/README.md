<!--
THIS FILE IS (PARTIALLY) AUTO-GENERATED USING `pnpm generate`.
TO EDIT THE CONTENT, PLEASE MODIFY `/workspace.ts` OR `/scripts/generate.ts`
-->

# Quintal Environment

[![NPM version](https://img.shields.io/npm/v/@quintal/environment?style=flat-square)](https://npmjs.com/@quintal/environment)
[![NPM downloads](https://img.shields.io/npm/dt/@quintal/environment?style=flat-square)](https://npmjs.com/@quintal/environment)
[![License](https://img.shields.io/npm/l/@quintal/environment?style=flat-square)](https://github.com/quintalwebsolutions/quintal-oss/blob/main/LICENSE)
[![Bundle size](https://img.shields.io/bundlephobia/minzip/@quintal/environment?style=flat-square)](https://bundlephobia.com/package/@quintal/environment)
[![Code coverage](https://img.shields.io/codecov/c/github/quintalwebsolutions/quintal-oss?style=flat-square&token=3ORY9UP6H7&flag=environment&logo=codecov)](https://app.codecov.io/gh/quintalwebsolutions/quintal-oss/flags?historicalTrend=LAST_7_DAYS&flags%5B0%5D=environment)
[![Pull requests welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](https://github.com/quintalwebsolutions/quintal-oss/blob/main/CONTRIBUTING.md)

Framework-agnostic environment variable validation for TypeScript powered by Zod

## Features

- 🔍 Use Zod to validate and transform environment variables,
- 🔒 Secure environment variables by marking them as server-only,
- 📦 Nest environment variables into groups,
- 🔀 Switch between sets of variables by mode, typed as a discriminated union,
- 🔗 Validate rules across variables,
- ✅ ES Modules support,
- ⚖️ Super lightweight (only ~10kb gzipped),
- 🧪 100% test coverage,
- 🛡️ Enjoy full type-safety in every step of the process.

## Table of Contents

- [Getting Started](#getting-started)
- [Usage](#usage)
- [Values](#values)
  - [Common schemas](#common-schemas)
- [Server-only values](#server-only-values)
- [Select](#select)
- [Cross-field rules](#cross-field-rules)
- [Options](#options)
  - [Skipping validation](#skipping-validation)
  - [Custom error handling](#custom-error-handling)
- [Migrating from v2](#migrating-from-v2)

## Getting Started

```sh
pnpm add @quintal/environment
# or
bun add @quintal/environment
# or
yarn add @quintal/environment
# or
npm install @quintal/environment
```

<!-- END AUTO-GENERATED: Add custom documentation after this comment -->
## Usage

Declare each environment variable once, with its schema. Import the result instead of reading `process.env`.

```ts
// environment.ts
import { createEnvironment, group, value } from '@quintal/environment';
import { z } from 'zod';

export const environment = createEnvironment({
  values: group({
    nodeEnv: process.env.NODE_ENV,
    port: value({ value: process.env.PORT, schema: z.coerce.number().int().default(3000) }),
    database: group({
      url: value({ value: process.env.DATABASE_URL, schema: z.url(), isServerOnly: true }),
    }),
  }),
});

environment.nodeEnv; // string
environment.port; // number
environment.database.url; // string
```

Everything is validated when `createEnvironment` runs. One error lists every issue:

```txt
❌ Invalid environment variables:
✖ Invalid input: expected string, received undefined
  → at database.url
```

> [!NOTE]
> Write `process.env.NAME` out in full. Bundlers like Next.js only inline variables they can see.

## Values

| Definition | Type |
| --- | --- |
| `process.env.NAME` | `string` |
| `value({ value, schema?, isServerOnly? })` | Output of `schema` (default `z.string()`) |
| `group({ ... }, { isServerOnly?, refine? })` | Object |
| `select({ value, key, cases, isServerOnly?, refine? })` | Discriminated union (see [Select](#select)) |

- Every value is required, unless its schema has a default or is optional.
- Empty strings count as missing: `NAME=` fails or falls back to the default.
- Any name is allowed. There are no reserved keys.

### Common schemas

```ts
port: value({ value: process.env.PORT, schema: z.coerce.number().int().default(3000) }),
isMaintenance: value({ value: process.env.MAINTENANCE, schema: z.stringbool().default(false) }),
stage: value({ value: process.env.NEXT_PUBLIC_STAGE, schema: z.enum(['preview', 'production']) }),
baseUrl: value({ value: process.env.NEXT_PUBLIC_BASE_URL, schema: z.url() }),
apiKey: value({ value: process.env.API_KEY, schema: z.string().optional() }), // string | undefined
```

## Server-only values

Secrets must never reach the client. Mark them with `isServerOnly: true` on a `value`, `group` or `select`. On the client they are not validated, and reading one throws:

```txt
❌ Attempted to access server-side environment variable 'database.url' on the client
```

The server is detected with `typeof window === 'undefined'`. Override it with the `isServer` option.

## Select

Some variables depend on a mode: a real auth provider in production, a mock locally. `select` picks one set of values:

```ts
import { createEnvironment, group, select, value } from '@quintal/environment';

export const environment = createEnvironment({
  values: group({
    auth: select({
      value: process.env.NEXT_PUBLIC_AUTH_PROVIDER,
      key: 'provider',
      cases: {
        kinde: group({
          issuerUrl: value({ value: process.env.NEXT_PUBLIC_KINDE_ISSUER_URL, schema: z.url() }),
          clientSecret: value({ value: process.env.KINDE_CLIENT_SECRET, isServerOnly: true }),
        }),
        mock: group({}),
      },
    }),
  }),
});

environment.auth;
// { provider: 'kinde'; issuerUrl: string; clientSecret: string } | { provider: 'mock' }

if (environment.auth.provider === 'kinde') environment.auth.issuerUrl; // string
```

- Only the selected case is validated. In `mock` mode, `KINDE_CLIENT_SECRET` may be missing.
- A value that is not a case fails validation.
- `key` names the discriminant in the result. A case containing it is a type error.
- Each case is a `group`.
- `values` can be a `select` too, to make the whole environment a discriminated union.
- Default the mode in code: `value: process.env.NEXT_PUBLIC_AUTH_PROVIDER ?? 'mock'`.

## Cross-field rules

`refine` checks rules across values. It gets the parsed, typed values and an `addIssue(path, message)` function. Put it next to the values it checks, on a `group` or `select`; for rules across the whole environment, on the root `group`.

```ts
export const environment = createEnvironment({
  values: group(
    {
      stage: value({ value: process.env.NEXT_PUBLIC_STAGE, schema: z.enum(['preview', 'production']) }),
      auth: select({ value: process.env.NEXT_PUBLIC_AUTH_PROVIDER, key: 'provider', cases: { kinde: group({}), mock: group({}) } }),
      pool: group(
        {
          min: value({ value: process.env.POOL_MIN, schema: z.coerce.number() }),
          max: value({ value: process.env.POOL_MAX, schema: z.coerce.number() }),
        },
        { refine: (values, addIssue) => values.min > values.max && addIssue('min', 'Must be <= max') },
      ),
    },
    {
      refine: (values, addIssue) => {
        if (values.stage === 'production' && values.auth.provider === 'mock')
          addIssue('auth.provider', 'No mock in production');
      },
    },
  ),
});
```

- `path` is a dotted path relative to the `refine`, typed as a union of the valid paths (`'stage' | 'auth' | 'auth.provider' | …`).
- Issues are reported like any other validation error. Call `addIssue` once per issue.
- A rule only runs once its own values are valid.
- On the client, a rule that reads a server-only value is skipped.

## Options

| Option | Default | |
| --- | --- | --- |
| `values` | | The environment variables: usually a `group`, but any [definition](#values) works |
| `isServer` | `typeof window === 'undefined'` | Whether server-only values are available |
| `isDisabled` | `false` | Skip validation (see below) |
| `onValidationError` | Throws | Called with the `ZodError` |
| `onAccessError` | Throws | Called with the variable name |

### Skipping validation

For builds, linting or Docker images where variables aren't set:

```ts
createEnvironment({ isDisabled: process.env.SKIP_ENV_VALIDATION === 'true', values });
```

Values are returned as raw strings or `undefined`, with `key` set on selects. Types are not adjusted. Server-only values still throw on the client.

### Custom error handling

```ts
createEnvironment({
  values,
  onValidationError: (error) => {
    console.error(z.prettifyError(error));
    process.exit(1);
  },
});
```

## Migrating from v2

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

Behaviour changes: an empty `process.env.NAME` now counts as missing, and `isDisabled` still guards server-only values on the client.
