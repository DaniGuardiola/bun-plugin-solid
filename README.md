# bun-plugin-solid

Compile [Solid](https://www.solidjs.com) JSX with Bun: in the bundler, the dev server, the runtime and the tests. Works with Solid 1.9 and Solid 2.

```ts
import { SolidPlugin } from "bun-plugin-solid";

await Bun.build({
  entrypoints: ["./src/client.tsx"],
  outdir: "./dist",
  plugins: [SolidPlugin()],
});
```

Bun compiles JSX to function calls, but Solid needs its own compiler. This plugin runs it on your `.jsx` and `.tsx` files.

## Install

```sh
bun add -D bun-plugin-solid
```

You need Bun 1.5 or later, and Solid in your project: `solid-js` 1.9.16 or later, or `solid-js` 2 with `@solidjs/web`. The plugin picks the right compiler for the version you have.

## Dev server

To use it in the HTML pages of `Bun.serve`, add it to `bunfig.toml`:

```toml
[serve.static]
plugins = ["bun-plugin-solid"]
```

If you need options, point `plugins` to a file of yours that has `export default SolidPlugin({ ... })`.

When you save a file, the page reloads and its state is lost. Hot reloading that keeps the state isn't supported yet.

## Server rendering

Build the app twice, for the server and for the browser. Set `hydratable` in both:

```ts
import { SolidPlugin } from "bun-plugin-solid";

await Bun.build({
  entrypoints: ["./src/server.tsx"],
  outdir: "./dist/server",
  target: "bun",
  plugins: [SolidPlugin({ generate: "ssr", hydratable: true })],
});

await Bun.build({
  entrypoints: ["./src/client.tsx"],
  outdir: "./dist/client",
  plugins: [SolidPlugin({ hydratable: true })],
});
```

To run server code without building it, register the plugin in a file:

```ts
// preload.ts
import { SolidPlugin } from "bun-plugin-solid";

Bun.plugin(SolidPlugin({ generate: "ssr", hydratable: true }));
```

```sh
bun --preload ./preload.ts src/server.tsx
```

## Tests

To test components with `bun test`, register the plugin and a DOM, such as [Happy DOM](https://github.com/capricorn86/happy-dom/wiki/Global-Registrator):

```ts
// test-setup.ts
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import solid from "bun-plugin-solid";

GlobalRegistrator.register();
Bun.plugin(solid);
```

```sh
bun test --preload ./test-setup.ts --conditions browser
```

Without `--conditions browser`, Bun loads the server version of Solid, which can't render to the DOM.

## Options

| Option                | What it does                                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `generate`            | `"dom"` (default) for the browser, `"ssr"` for the server, `"universal"` or `"dynamic"` for custom renderers.              |
| `hydratable`          | Set it to `true` in both builds if the browser hydrates HTML from the server.                                              |
| `moduleName`          | Where the compiled code imports the renderer from. Default: `"solid-js/web"` in Solid 1, `"@solidjs/web"` in Solid 2.      |
| `include`             | A regular expression. Only files whose absolute path matches are compiled.                                                 |
| `exclude`             | A regular expression. Files whose absolute path matches are left to Bun, for example React components in the same project. |
| `requireImportSource` | For example, `"solid-js"` only compiles files with a `/** @jsxImportSource solid-js */` comment.                           |
| `solidVersion`        | `1` or `2`. By default, it's the version of `solid-js` that the file would import.                                         |

Any other option goes to the compiler: [`babel-plugin-jsx-dom-expressions`](https://github.com/ryansolid/dom-expressions/tree/main/packages/babel-plugin-jsx-dom-expressions#plugin-options) for Solid 1, or [`@solidjs/compiler`](https://www.npmjs.com/package/@solidjs/compiler) for Solid 2.

## Good to know

- **Libraries that ship JSX:** some Solid libraries have their original JSX under the `solid` export condition. Add `conditions: ["solid"]` to `Bun.build` to use it.
- **Platforms:** Solid 2 needs macOS, Linux with glibc, or Windows x64. Its compiler doesn't run in Bun on Alpine or on Windows for ARM. Solid 1 has no such limit.
- **Source maps:** with the `sourcemap` option of `Bun.build`, errors point to your original code. At run time and in the dev server Bun ignores the source maps of plugins, so with Solid 2 the line numbers can be off there. With Solid 1 they are right.
- **Babel:** Solid 1 is compiled with Babel, but your own Babel config is ignored.
