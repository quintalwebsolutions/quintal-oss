/** biome-ignore-all lint/style/noProcessEnv: This package reads from the env global */
import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';

import { createEnvironment, group, select, value } from '../src/index.ts';

describe('createEnvironment', () => {
  it('returns a strongly-typed environment object', () => {
    if (false as boolean) {
      const environment = createEnvironment({
        values: group({
          environment: value({
            value: process.env.NEXT_PUBLIC_ENVIRONMENT,
            schema: z.enum(['DEVELOPMENT', 'PREVIEW', 'PRODUCTION']).default('DEVELOPMENT'),
          }),
          port: value({
            value: process.env.PORT,
            schema: z.coerce.number().int().default(4000),
            isServerOnly: true,
          }),
          string: value({ value: process.env.STRING }),
          token: value({ value: process.env.TOKEN, isServerOnly: true }),
          isFeatureEnabled: value({
            value: process.env.IS_FEATURE_ENABLED,
            schema: z.stringbool(),
          }),
          baseUrl: group({
            self: value({ value: process.env.NEXT_PUBLIC_BASE_URL_SELF, schema: z.url() }),
            api: value({ value: process.env.NEXT_PUBLIC_BASE_URL_API, schema: z.url() }),
          }),
          database: group(
            { url: value({ value: process.env.DATABASE_URL, schema: z.url() }) },
            { isServerOnly: true },
          ),
        }),
      });

      expectTypeOf(environment).toEqualTypeOf<{
        environment: 'DEVELOPMENT' | 'PREVIEW' | 'PRODUCTION';
        port: number;
        string: string;
        token: string;
        isFeatureEnabled: boolean;
        baseUrl: { self: string; api: string };
        database: { url: string };
      }>();
    }
  });

  it('reports every invalid value at once', () => {
    expect(() =>
      createEnvironment({
        values: group({
          undefined: value({ value: undefined }),
          nested: group({ undefined: value({ value: undefined }) }),
          emptyString: value({ value: '' }),
          emptyStringToNumber: value({ value: '', schema: z.number() }),
          emptyStringWithDefault: value({ value: '', schema: z.string().default('test') }),
          emptyStringToNumberWithDefault: value({ value: '', schema: z.number().default(42) }),
        }),
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Error: ❌ Invalid environment variables:
      ✖ Invalid input: expected string, received undefined
        → at undefined
      ✖ Invalid input: expected string, received undefined
        → at emptyString
      ✖ Invalid input: expected number, received undefined
        → at emptyStringToNumber
      ✖ Invalid input: expected string, received undefined
        → at nested.undefined]
    `);
  });

  it('parses (nested) values to the correct type', () => {
    const environment = createEnvironment({
      values: group({
        string: value({ value: 'hello world' }),
        number: value({ value: '42', schema: z.coerce.number().int() }),
        boolean: value({ value: 'true', schema: z.stringbool() }),
        nested: group({
          string: value({ value: 'nested hello world' }),
          number: value({ value: '4242', schema: z.coerce.number().int() }),
          group: group({ boolean: value({ value: 'false', schema: z.stringbool() }) }),
        }),
      }),
    });

    expect(environment.string).toBe('hello world');
    expect(environment.number).toBe(42);
    expect(environment.boolean).toBe(true);
    expect(
      // @ts-expect-error -- testing invalid access
      environment.never,
    ).toBe(undefined);
    expect(environment.nested.string).toBe('nested hello world');
    expect(environment.nested.number).toBe(4242);
    expect(environment.nested.group.boolean).toBe(false);
  });

  it('allows any name, including the names of options', () => {
    const environment = createEnvironment({
      values: group({
        value: value({ value: 'a' }),
        cases: value({ value: 'b' }),
        refine: value({ value: 'c' }),
        mode: group({ schema: value({ value: 'd' }), isServerOnly: value({ value: 'e' }) }),
      }),
    });
    expect(environment).toEqual({
      value: 'a',
      cases: 'b',
      refine: 'c',
      mode: { schema: 'd', isServerOnly: 'e' },
    });
  });

  it('rejects plain objects and strings', () => {
    if (false as boolean) {
      // @ts-expect-error -- use value
      group({ a: process.env.A });
      // @ts-expect-error -- use value
      group({ a: 'a' });
      // @ts-expect-error -- use group
      createEnvironment({ values: { a: 'a' } });
      // @ts-expect-error -- use group
      group({ nested: { a: 'a' } });
      // @ts-expect-error -- a case is a group
      select({ value: 'a', key: 'mode', cases: { a: { b: 'b' } } });
      // @ts-expect-error -- a case is a group
      select({ value: 'a', key: 'mode', cases: { a: value({ value: 'b' }) } });
    }
  });

  it('accepts a single value or a group as the whole environment', () => {
    const port = createEnvironment({ values: value({ value: '42', schema: z.coerce.number() }) });
    expectTypeOf(port).toEqualTypeOf<number>();
    expect(port).toBe(42);

    const date = createEnvironment({
      values: group({ date: value({ value: '2026-01-01', schema: z.coerce.date() }) }),
    });
    expect(date.date.getFullYear()).toBe(2026);

    const grouped = createEnvironment({ values: group({ a: value({ value: 'a' }) }) });
    expectTypeOf(grouped).toEqualTypeOf<{ a: string }>();
    expect(grouped).toEqual({ a: 'a' });
  });

  it('can be disabled entirely for use with external tools', () => {
    const values = {
      string: value({ value: 'value', schema: z.string().includes('not') }),
      number: value({ value: '42', schema: z.coerce.number().int().min(100) }),
      undefined: value({ value: undefined }),
      nested: group({ number: value({ value: '4242', schema: z.coerce.number().int().max(100) }) }),
    };

    const environment = createEnvironment({ isDisabled: true, values: group(values) });
    expect(environment).toEqual({
      string: 'value',
      number: '42',
      undefined,
      nested: { number: '4242' },
    });

    expect(() =>
      createEnvironment({ isDisabled: false, values: group(values) }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Error: ❌ Invalid environment variables:
      ✖ Invalid string: must include "not"
        → at string
      ✖ Too small: expected number to be >=100
        → at number
      ✖ Invalid input: expected string, received undefined
        → at undefined
      ✖ Too big: expected number to be <=100
        → at nested.number]
    `);
  });
});

describe('isServerOnly', () => {
  const values = {
    serverOnly: value({ value: 'hello', isServerOnly: true }),
    notServerOnly: value({ value: 'world' }),
    nested: group({
      serverOnly: value({ value: '42', schema: z.coerce.number(), isServerOnly: true }),
      notServerOnly: value({ value: 'worldNested' }),
    }),
    serverOnlyGroup: group({ missing: value({ value: undefined }) }, { isServerOnly: true }),
  };

  it('throws when server-only values are read on the client', () => {
    const client = createEnvironment({ isServer: false, values: group(values) });
    expect(() => client.serverOnly).toThrowErrorMatchingInlineSnapshot(
      `[Error: ❌ Attempted to access server-side environment variable 'serverOnly' on the client]`,
    );
    expect(client.notServerOnly).toBe('world');
    expect(() => client.nested.serverOnly).toThrowErrorMatchingInlineSnapshot(
      `[Error: ❌ Attempted to access server-side environment variable 'nested.serverOnly' on the client]`,
    );
    expect(client.nested.notServerOnly).toBe('worldNested');
    expect(() => client.serverOnlyGroup).toThrowErrorMatchingInlineSnapshot(
      `[Error: ❌ Attempted to access server-side environment variable 'serverOnlyGroup' on the client]`,
    );
  });

  it('validates server-only values on the server', () => {
    expect(() => createEnvironment({ isServer: true, values: group(values) })).toThrow(
      'serverOnlyGroup.missing',
    );

    const server = createEnvironment({
      isServer: true,
      values: group({ ...values, serverOnlyGroup: value({ value: 'present' }) }),
    });
    expect(server.serverOnly).toBe('hello');
    expect(server.nested.serverOnly).toBe(42);
  });

  it('still guards server-only values when disabled', () => {
    const client = createEnvironment({ isDisabled: true, isServer: false, values: group(values) });
    expect(client.notServerOnly).toBe('world');
    expect(() => client.serverOnly).toThrow(`'serverOnly'`);
  });

  it('calls onAccessError', () => {
    const client = createEnvironment({
      isServer: false,
      values: group(values),
      onAccessError: (name) => {
        throw new Error(`custom ${name}`);
      },
    });
    expect(() => client.serverOnly).toThrow('custom serverOnly');
  });
});

describe('select', () => {
  const auth = (mode: string | undefined) =>
    select({
      key: 'mode',
      value: mode,
      cases: {
        live: group({
          issuerUrl: value({ value: 'https://auth.example.com', schema: z.url() }),
          clientSecret: value({ value: 'secret', isServerOnly: true }),
        }),
        mock: group({ user: value({ value: 'mock-user' }) }),
        broken: group({ required: value({ value: undefined }) }),
      },
    });

  it('narrows to a discriminated union', () => {
    if (false as boolean) {
      const environment = createEnvironment({ values: group({ auth: auth(process.env.AUTH) }) });

      expectTypeOf(environment.auth).toEqualTypeOf<
        | { mode: 'live'; issuerUrl: string; clientSecret: string }
        | { mode: 'mock'; user: string }
        | { mode: 'broken'; required: string }
      >();
      if (environment.auth.mode === 'live')
        expectTypeOf(environment.auth.issuerUrl).toEqualTypeOf<string>();
      // @ts-expect-error -- not narrowed yet
      expectTypeOf(environment.auth.issuerUrl);
    }
  });

  it('can be the whole environment', () => {
    const environment = createEnvironment({
      values: select({
        value: 'mock',
        key: 'mode',
        cases: {
          live: group({ issuerUrl: value({ value: undefined, schema: z.url() }) }),
          mock: group({}),
        },
      }),
    });
    expectTypeOf(environment).toEqualTypeOf<
      { mode: 'live'; issuerUrl: string } | { mode: 'mock' }
    >();
    expect(environment).toEqual({ mode: 'mock' });
  });

  it('uses a custom key', () => {
    const environment = createEnvironment({
      values: group({
        email: select({
          value: 'smtp',
          key: 'provider',
          cases: { smtp: group({ host: value({ value: 'localhost' }) }), console: group({}) },
        }),
      }),
    });
    expectTypeOf(environment.email).toEqualTypeOf<
      { provider: 'smtp'; host: string } | { provider: 'console' }
    >();
    expect(environment.email).toEqual({ provider: 'smtp', host: 'localhost' });
  });

  it('rejects a case that contains the key', () => {
    if (false as boolean) {
      // @ts-expect-error -- 'name' is the key
      select({ value: 'a', key: 'name', cases: { a: group({ name: 'x' }) } });
      // @ts-expect-error -- 'mode' is the key
      select({ value: 'a', key: 'mode', cases: { a: group({ mode: 'x' }) } });
    }
  });

  it('parses each case', () => {
    expect(
      createEnvironment({ isServer: true, values: group({ auth: auth('live') }) }).auth,
    ).toEqual({
      mode: 'live',
      issuerUrl: 'https://auth.example.com',
      clientSecret: 'secret',
    });
    expect(createEnvironment({ values: group({ auth: auth('mock') }) }).auth).toEqual({
      mode: 'mock',
      user: 'mock-user',
    });
  });

  it('only validates the selected case', () => {
    expect(() => createEnvironment({ values: group({ auth: auth('live') }) })).not.toThrow();
    expect(() =>
      createEnvironment({ values: group({ auth: auth('broken') }) }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Error: ❌ Invalid environment variables:
      ✖ Invalid input: expected string, received undefined
        → at auth.required]
    `);
  });

  it('fails on a value that is not a case', () => {
    expect(() =>
      createEnvironment({ values: group({ auth: auth('other') }) }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Error: ❌ Invalid environment variables:
      ✖ Invalid option: expected one of "live"|"mock"|"broken"
        → at auth.mode]
    `);
    expect(() => createEnvironment({ values: group({ auth: auth('') }) })).toThrow('auth.mode');
    expect(() => createEnvironment({ values: group({ auth: auth('toString') }) })).toThrow(
      'auth.mode',
    );
  });

  it('keeps server-only values inside cases server-only', () => {
    const client = createEnvironment({ isServer: false, values: group({ auth: auth('live') }) });
    expect(client.auth.mode).toBe('live');
    expect(client.auth.mode === 'live' && client.auth.issuerUrl).toBe('https://auth.example.com');
    expect(
      () => client.auth.mode === 'live' && client.auth.clientSecret,
    ).toThrowErrorMatchingInlineSnapshot(
      `[Error: ❌ Attempted to access server-side environment variable 'auth.clientSecret' on the client]`,
    );
  });

  it('can be server-only as a whole', () => {
    const values = {
      email: select({
        key: 'mode',
        value: undefined,
        isServerOnly: true,
        cases: { smtp: group({}), console: group({}) },
      }),
    };
    const client = createEnvironment({ isServer: false, values: group(values) });
    expect(() => client.email).toThrow(`'email'`);
    expect(() => createEnvironment({ isServer: true, values: group(values) })).toThrow(
      'email.mode',
    );
  });

  it('returns raw values with the key when disabled', () => {
    expect(
      createEnvironment({ isDisabled: true, values: group({ auth: auth('mock') }) }).auth,
    ).toEqual({
      mode: 'mock',
      user: 'mock-user',
    });
    expect(
      createEnvironment({ isDisabled: true, values: group({ auth: auth('other') }) }).auth,
    ).toEqual({
      mode: 'other',
    });
  });
});

describe('refine', () => {
  const base = {
    environment: value({ value: 'PRODUCTION', schema: z.enum(['DEVELOPMENT', 'PRODUCTION']) }),
    auth: select({
      key: 'mode',
      value: 'mock',
      cases: {
        live: group({ issuerUrl: value({ value: undefined, schema: z.url() }) }),
        mock: group({}),
      },
    }),
    secret: value({ value: 'secret', isServerOnly: true }),
  };

  it('receives typed, parsed values at every level', () => {
    const calls: unknown[] = [];
    createEnvironment({
      values: group(
        {
          ...base,
          range: group(
            {
              min: value({ value: '1', schema: z.coerce.number() }),
              max: value({ value: '2', schema: z.coerce.number() }),
            },
            {
              refine: (values, addIssue) => {
                expectTypeOf(values).toEqualTypeOf<{ min: number; max: number }>();
                expectTypeOf(addIssue).parameter(0).toEqualTypeOf<'min' | 'max'>();
                calls.push(values);
              },
            },
          ),
          email: select({
            value: 'smtp',
            key: 'provider',
            cases: {
              smtp: group(
                { port: value({ value: '25', schema: z.coerce.number() }) },
                {
                  refine: (values) => {
                    expectTypeOf(values).toEqualTypeOf<{ port: number }>();
                    calls.push(values);
                  },
                },
              ),
              console: group({}),
            },
            refine: (values, addIssue) => {
              expectTypeOf(values).toEqualTypeOf<
                { provider: 'smtp'; port: number } | { provider: 'console' }
              >();
              expectTypeOf(addIssue).parameter(0).toEqualTypeOf<'provider' | 'port'>();
              calls.push(values);
            },
          }),
        },
        {
          refine: (values, addIssue) => {
            expectTypeOf(values.environment).toEqualTypeOf<'DEVELOPMENT' | 'PRODUCTION'>();
            expectTypeOf(values.auth).toEqualTypeOf<
              { mode: 'live'; issuerUrl: string } | { mode: 'mock' }
            >();
            expectTypeOf(addIssue)
              .parameter(0)
              .toEqualTypeOf<
                | 'environment'
                | 'auth'
                | 'auth.mode'
                | 'auth.issuerUrl'
                | 'secret'
                | 'range'
                | 'range.min'
                | 'range.max'
                | 'email'
                | 'email.provider'
                | 'email.port'
              >();
            // @ts-expect-error -- not a path
            if (false as boolean) addIssue('auth.nope', '');
            calls.push(values.environment);
          },
        },
      ),
    });
    expect(calls).toEqual([
      { min: 1, max: 2 },
      { provider: 'smtp', port: 25 },
      { provider: 'smtp', port: 25 },
      'PRODUCTION',
    ]);
  });

  it('only has paths into groups and selects, not into values', () => {
    if (false as boolean)
      group(
        {
          date: value({ value: '2026-01-01', schema: z.coerce.date() }),
          url: value({
            value: 'https://example.com',
            schema: z.url().transform((u) => new URL(u)),
          }),
          json: value({ value: '{}', schema: z.string().transform(() => ({ a: 1 })) }),
        },
        {
          refine: (_values, addIssue) => {
            expectTypeOf(addIssue).parameter(0).toEqualTypeOf<'date' | 'url' | 'json'>();
          },
        },
      );
  });

  it('reports issues through onValidationError', () => {
    expect(() =>
      createEnvironment({
        values: group(
          {
            ...base,
            range: group(
              {
                min: value({ value: '3', schema: z.coerce.number() }),
                max: value({ value: '2', schema: z.coerce.number() }),
              },
              {
                refine: (values, addIssue) =>
                  values.min > values.max && addIssue('min', 'Must be <= max'),
              },
            ),
          },
          {
            refine: (values, addIssue) => {
              if (values.environment === 'PRODUCTION' && values.auth.mode !== 'live')
                addIssue('auth.mode', 'Must be live in production');
            },
          },
        ),
      }),
    ).toThrowErrorMatchingInlineSnapshot(`
      [Error: ❌ Invalid environment variables:
      ✖ Must be <= max
        → at range.min
      ✖ Must be live in production
        → at auth.mode]
    `);
  });

  it('only runs once its values are valid', () => {
    let hasRun = false;
    expect(() =>
      createEnvironment({
        values: group(
          { ...base, environment: value({ value: 'OTHER', schema: z.enum(['PRODUCTION']) }) },
          {
            refine: () => {
              hasRun = true;
            },
          },
        ),
      }),
    ).toThrow();
    expect(hasRun).toBe(false);
  });

  it('skips on the client when it reads server-only values', () => {
    const refined = group(base, {
      refine: (values, addIssue) => values.secret && addIssue('secret', 'reached'),
    });
    expect(() => createEnvironment({ isServer: false, values: refined })).not.toThrow();
    expect(() => createEnvironment({ isServer: true, values: refined })).toThrow('reached');
  });

  it('rethrows other errors', () => {
    expect(() =>
      createEnvironment({
        values: group(base, {
          refine: () => {
            throw new Error('boom');
          },
        }),
      }),
    ).toThrow('boom');
  });
});
