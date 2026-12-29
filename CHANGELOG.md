# bun-plugin-solid

## 2.0.0

### Major Changes

- Ignore the project's Babel config. A `babel.config.js`, a `.babelrc` or a `babel` key in `package.json` could change or break the output of the plugin. If you relied on that to run other Babel plugins, run them in your own Bun plugin.
- Support Solid 2. The plugin now picks the compiler for the version of `solid-js` that is installed, or for the one in the new `solidVersion` option. The Solid 2 compiler doesn't run in Bun on Alpine or on Windows for ARM.

  **If you update from 1.x:**

  - You need Bun 1.5 or later. On an older Bun, stay on `bun-plugin-solid` 1.x.
  - `solid-js` is now a peer dependency: 1.9.16 or later, or 2.x. If you have an older 1.x, update it with `bun add solid-js@^1.9.16`.
  - Bun now compiles the TypeScript in `.tsx` files, instead of Babel. Decorators work (except on parameters, with Solid 1), and class fields, enums and `tsconfig.json` options behave like in your `.ts` files.
  - `SolidPluginOptions` is now a union, with the options of each Solid version, so an interface can't extend it. Use `type Options = SolidPluginOptions & { ... }` instead.

### Minor Changes

- Add a default export, so the plugin works in the dev server with `plugins = ["bun-plugin-solid"]` under `[serve.static]` in `bunfig.toml`.
- Add options to choose which files are compiled, for projects that mix Solid with React, for example. `include` and `exclude` match the path: `exclude: /\/react\//` leaves the files in that folder to Bun. `requireImportSource: "solid-js"` only compiles files with a `/** @jsxImportSource solid-js */` comment. All the options of the Solid compilers are now typed too, such as `moduleName` and `generate: "universal"`.

### Patch Changes

- Fix the line numbers of errors. Source maps from `Bun.build` now point to your original code instead of the compiled code. With Solid 1, the line numbers are also right at run time and in the dev server.

## 1.0.1

### Patch Changes

- Fix every `.tsx` file failing with `Unterminated regular expression` on a clean install. The dependency ranges had no upper limit, so new installs got Babel 8, which this version doesn't work with. They now stay on Babel 7.
- Fix import attributes such as `with { type: "json" }` turning into invalid code with Babel older than 7.27.1 ([#3](https://github.com/DaniGuardiola/bun-plugin-solid/issues/3)). Thanks to Atulin for the report and for a fix in [#4](https://github.com/DaniGuardiola/bun-plugin-solid/pull/4).

## 1.0.0

### Major Changes

- 48b9cec: Initial release
