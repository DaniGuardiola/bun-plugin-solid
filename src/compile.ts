import { pathToFileURL } from "node:url";
import type { ParserOptions } from "@babel/core";
import type {
  Solid1CompilerOptions,
  Solid2CompilerOptions,
} from "./options.ts";

interface SourceFile {
  path: string;
  source: string;
  /** Whether to generate a source map. */
  sourceMap: boolean;
}

interface Compiled {
  code: string;
  /** The source map, as JSON. */
  map?: string | null;
}

// Both compilers leave the TypeScript syntax in place, for Bun to compile like in any other file.
// They are imported on demand because Babel is slow to load, and the Solid 2 compiler is a native
// module that isn't available on every platform.

export async function compileSolid1(
  { path, source, sourceMap }: SourceFile,
  options: Solid1CompilerOptions,
): Promise<Compiled> {
  const { transformAsync } = await import("@babel/core");
  const { default: jsxDomExpressions } =
    await import("babel-plugin-jsx-dom-expressions");

  const syntax: ParserOptions["plugins"] = [
    "jsx",
    "decorators",
    "decoratorAutoAccessors",
  ];
  if (path.endsWith(".tsx")) syntax.push("typescript");

  const result = await transformAsync(source, {
    filename: path,
    babelrc: false,
    configFile: false,
    parserOpts: { plugins: syntax },
    plugins: [[jsxDomExpressions, { ...solid1Defaults, ...options }]],
    sourceMaps: sourceMap,
    sourceFileName: sourceUrl(path),
    // Keeps line numbers right where Bun ignores source maps: at run time and in the dev server.
    retainLines: true,
  });
  return {
    code: result!.code!,
    map: result!.map ? JSON.stringify(result!.map) : null,
  };
}

/** What `babel-preset-solid` sets. */
const solid1Defaults: Solid1CompilerOptions = {
  moduleName: "solid-js/web",
  generate: "dom",
  builtIns: [
    "For",
    "Show",
    "Switch",
    "Match",
    "Suspense",
    "SuspenseList",
    "Portal",
    "Index",
    "Dynamic",
    "ErrorBoundary",
  ],
  contextToCustomElements: true,
  wrapConditionals: true,
};

export async function compileSolid2(
  { path, source, sourceMap }: SourceFile,
  options: Solid2CompilerOptions,
): Promise<Compiled> {
  const { transform } = await import("@solidjs/compiler");
  const { code, map } = transform(source, {
    ...options,
    filename: path,
    sourceMap,
  });
  if (!map) return { code };

  const parsed = JSON.parse(map) as { sources: string[] };
  parsed.sources = parsed.sources.map((name) =>
    name === path ? sourceUrl(path) : name,
  );
  return { code, map: JSON.stringify(parsed) };
}

/** The names in a source map are URLs, so characters like `%` and `:` have to be encoded. */
function sourceUrl(path: string): string {
  return pathToFileURL(path).href;
}
