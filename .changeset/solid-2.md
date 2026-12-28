---
"bun-plugin-solid": major
---

Support Solid 2. The plugin now picks the compiler for the version of `solid-js` that is installed, or for the one in the new `solidVersion` option. The Solid 2 compiler doesn't run in Bun on Alpine or on Windows for ARM.

**If you update from 1.x:**

- You need Bun 1.5 or later. On an older Bun, stay on `bun-plugin-solid` 1.x.
- `solid-js` is now a peer dependency: 1.9.16 or later, or 2.x. If you have an older 1.x, update it with `bun add solid-js@^1.9.16`.
- Bun now compiles the TypeScript in `.tsx` files, instead of Babel. Decorators work (except on parameters, with Solid 1), and class fields, enums and `tsconfig.json` options behave like in your `.ts` files.
- `SolidPluginOptions` is now a union, with the options of each Solid version, so an interface can't extend it. Use `type Options = SolidPluginOptions & { ... }` instead.
