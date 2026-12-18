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
- [Basic usage](#basic-usage)
- [Helpers](#helpers)
- [Select](#select)
- [Cross-field rules](#cross-field-rules)
- [Server-only values](#server-only-values)
- [Validation error handling](#validation-error-handling)
- [Skipping validation](#skipping-validation)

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
## Basic usage

Declare each environment variable once, with its schema. Import the validated and type-safe result instead of reading `process.env` directly.

```ts
// environment.ts
import { createEnvironment, group, value } from '@quintal/environment';
import { z } from 'zod';

export const environment = createEnvironment({
  values: group({
    nodeEnv: value({ value: process.env.NODE_ENV }),
    port: value({ value: process.env.PORT, schema: z.coerce.number().int().default(3000) }),
    isMaintenance: value({ value: process.env.MAINTENANCE, schema: z.stringbool().default(false) }),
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

## Helpers

- `value({ value, schema?, isServerOnly? })`: Validate and transform a single environment value according to a given Zod `schema` (which defaults to `z.string()`, a required string), or mark as server-only. Providing an empty string (`""`) to `value` counts as missing, and fails or falls back to the default.
- `group({ ... }, { isServerOnly?, refine? })`: Create a nested group of values and mark them all as server-only, or perform cross-value validation using `refine`.
- `select({ value, key, cases, isServerOnly?, refine? })`: Create a discriminated union of objects with `key` as the discriminator (see [Select](#select)).

## Select

Some variables depend on a mode, for example: a real auth provider in production, a mock locally. `select` picks one set of values:

```ts
import { createEnvironment, group, select, value } from '@quintal/environment';

export const environment = createEnvironment({
  values: group({
    auth: select({
      value: process.env.NEXT_PUBLIC_AUTH_PROVIDER,
      key: 'provider',
      cases: {
        live: group({
          clientSecret: value({ value: process.env.CLIENT_SECRET, isServerOnly: true }),
        }),
        mock: group({}),
      },
    }),
  }),
});

environment.auth;
// { provider: 'live'; clientSecret: string } | { provider: 'mock' }

if (environment.auth.provider === 'kinde') environment.auth.clientSecret; // string
```

- Only the selected case is validated. In this example: in `mock` mode, `CLIENT_SECRET` may be missing.
- A value that is not a provided case fails validation.
- `key` names the discriminant in the result. A case containing it is a type error.
- Each case must be a `group`.

## Cross-field rules

`refine` checks rules across values. It gets the parsed, typed values and an `addIssue(path, message)` function. You can use it next to the values it checks, on any `group` or `select`.

```ts
export const environment = createEnvironment({
  values: group(
    {
      stage: value({ value: process.env.NEXT_PUBLIC_STAGE, schema: z.enum(['preview', 'production']) }),
      auth: select({ 
        value: process.env.NEXT_PUBLIC_AUTH_PROVIDER, 
        key: 'provider', 
        cases: {
          live: group({ clientSecret: value({ value: process.env.CLIENT_SECRET, isServerOnly: true }) }),
          mock: group({}), 
        },
      }),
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

- `path` is a dotted path relative to the `refine`, typed as a union of the valid paths (`'stage' | 'auth' | 'auth.provider' | ...`).
- Issues are reported like any other validation error. Call `addIssue` once per issue.
- A rule only runs once its own values are valid.
- On the client, a rule that reads a server-only value is skipped.

## Server-only values

Secrets must never reach the client. Mark them with `isServerOnly: true` on a `value`, `group` or `select`. On the client, these values are not validated.

Reading a server-only variable on the client throws an error by default. You can change this default behaviour by supplying an `onAccessError` callback to the root config object.

The server is detected with `typeof window === 'undefined'` by default. Override it with the `isServer` option on the root config object.

## Validation error handling

By default, a schema validation error is thrown. You can customize this behaviour by supplying an `onValidationError` callback to the root config object:

```ts
createEnvironment({
  values,
  onValidationError: (error) => {
    console.error(z.prettifyError(error));
    process.exit(1);
  },
});
```

## Skipping validation

For builds, linting or Docker images where variables typically aren't set, use the root `isDisabled` option to disable environment variable validation:

```ts
createEnvironment({ isDisabled: process.env.SKIP_ENV_VALIDATION === 'true', values });
```

Values are then returned as raw strings or `undefined`, with `key` set on selects. Types are not adjusted. Server-only values still throw on the client.
