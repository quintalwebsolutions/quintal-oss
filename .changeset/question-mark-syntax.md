---
"@quintal/monads": minor
---

Emulate Rust's question mark operator with `resultFromGenerator` and `asyncResultFromGenerator`.

Results are now iterable, so `yield*` unwraps one inside of a generator function: an `ok` evaluates to its value, while an `err` stops the function early and becomes the returned result. The error type is inferred as the union of every error that can be yielded or returned. Async results can be unwrapped in `asyncResultFromGenerator`'s async generator function.

```ts
const result = resultFromGenerator(function* () {
  const user = yield* findUser(id);
  const age = yield* parseAge(user.age);
  return ok({ user, age });
});
```
