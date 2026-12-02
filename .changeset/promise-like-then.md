---
"@quintal/monads": patch
---

Fix `AsyncResult.then` and `AsyncOption.then` signatures to match `PromiseLike.then` (handlers now accept `null | undefined`), and declare both classes as `implements PromiseLike`.
