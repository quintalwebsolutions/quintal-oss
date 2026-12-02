import { AsyncResult } from '../AsyncResult.ts';
import type { AnyErr, AnySyncResult } from '../types.ts';

/**
 * Create a result from a generator function, which emulates Rust's question mark operator (`?`).
 *
 * Inside the generator function, `yield*` unwraps a result: an `ok` evaluates to its value, while
 * an `err` stops the function execution and becomes the returned result.
 *
 * @example
 * const result = resultFromGenerator(function* () {
 *   const a = yield* ok(1); // `a` is `1`
 *   const b = yield* err('error'); // The function stops here and returns `err('error')`
 *   console.log('This is never logged'); // Never reached
 *   return ok(a + b); // Never reached
 * }); // `err('error')`
 * 
 * @example
 * const result = resultFromGenerator(function* () {
 *   const user = yield* findUser(id); // `Result<User, 'unknown-user'>`
 *   const age = yield* parseAge(user.age); // `Result<number, 'invalid-age'>`
 *   if (age < 18) return err('too-young');
 *   return ok({ user, age });
 * }); // `result` is of type `Result<{ user: User; age: number }, 'unknown-user' | 'invalid-age' | 'too-young'>`
 */
export function resultFromGenerator<TYield extends AnyErr, TReturn extends AnySyncResult>(
  body: () => Generator<TYield, TReturn>,
): TYield | TReturn {
  const generator = body();
  const step = generator.next();
  // Only an `err` can be yielded: finish the generator early, so its `finally` blocks still run
  if (!step.done) generator.return(undefined as never);
  return step.value;
}

/**
 * Create a result from an async generator function, which emulates Rust's question mark operator (`?`).
 *
 * Inside the generator function, `yield*` unwraps an (async) result: an (async) `ok` evaluates to its
 * value, while an async `err` stops the function execution and becomes the returned result.
 *
 * @example
 * const result = asyncResultFromGenerator(async function* () {
 *   const a = yield* asyncOk(1); // `a` is `1`
 *   const b = yield* asyncErr('error'); // The function stops here and returns `err('error')`
 *   console.log('This is never logged'); // Never reached
 *   return ok(a + b); // Never reached
 * }); // `AsyncResult` that resolves to `err('error')`
 * 
 * @example
 * const result = asyncResultFromGenerator(async function* () {
 *   const user = yield* findUser(id); // `AsyncResult<Result<User, 'unknown-user'>>`
 *   const age = yield* parseAge(user.age); // `Result<number, 'invalid-age'>`
 *   return ok({ user, age });
 * }); // `result` is of type `AsyncResult<Result<{ user: User; age: number }, 'unknown-user' | 'invalid-age'>>`
 */
export function asyncResultFromGenerator<TYield extends AnyErr, TReturn extends AnySyncResult>(
  body: () => AsyncGenerator<TYield, TReturn>,
): AsyncResult<TYield | TReturn> {
  return new AsyncResult(
    (async () => {
      const generator = body();
      const step = await generator.next();
      if (!step.done) await generator.return(undefined as never);
      return step.value;
    })(),
  );
}
