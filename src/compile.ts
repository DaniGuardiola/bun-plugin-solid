import type { ParserOptions } from "@babel/core";
import type {
  Solid1CompilerOptions,
  Solid2CompilerOptions,
} from "./options.ts";

interface SourceFile {
  path: string;
  source: string;
}

interface Compiled {
  code: string;
}

// Both compilers leave the TypeScript syntax in place, for Bun to compile like in any other file.
// They are imported on demand because Babel is slow to load, and the Solid 2 compiler is a native
// module that isn't available on every platform.

export async function compileSolid1(
  { path, source }: SourceFile,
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
    parserOpts: { plugins: syntax },
    plugins: [[jsxDomExpressions, { ...solid1Defaults, ...options }]],
  });
  return { code: result!.code! };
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
  { path, source }: SourceFile,
  options: Solid2CompilerOptions,
): Promise<Compiled> {
  const { transform } = await import("@solidjs/compiler");
  return transform(source, { ...options, filename: path });
}
