---
"@quintal/environment": patch
---

`createEnvironment` takes the root definition as its first argument, and the options as an optional second argument. The `values` option is gone.

```diff
- createEnvironment({ values: group({ ... }), isServer: false });
+ createEnvironment(group({ ... }), { isServer: false });
```
