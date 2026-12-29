import type { TransformOptions } from "@solidjs/compiler";

/** The compiler options for Solid 1. */
export interface Solid1CompilerOptions {
  /** Default: `"dom"`. */
  generate?: "dom" | "ssr" | "universal" | "dynamic";
  /** Set it in both the server and the client build to hydrate. Default: `false`. */
  hydratable?: boolean;
  /** Where the compiled code imports the renderer from. Default: `"solid-js/web"`. */
  moduleName?: string;
  /** Which elements go to which renderer, with `generate: "dynamic"`. */
  renderers?: { name: string; moduleName?: string; elements: string[] }[];
  /** Components that can be used without importing them. Default: `For`, `Show` and so on. */
  builtIns?: string[];
  contextToCustomElements?: boolean;
  delegateEvents?: boolean;
  delegatedEvents?: string[];
  effectWrapper?: string | false;
  inlineStyles?: boolean;
  memoWrapper?: string | false;
  omitAttributeSpacing?: boolean;
  omitLastClosingTag?: boolean;
  omitNestedClosingTags?: boolean;
  omitQuotes?: boolean;
  omitServerOnlyTemplates?: boolean;
  staticMarker?: string;
  validate?: boolean;
  wrapConditionals?: boolean;
}

/** The compiler options for Solid 2. */
export type Solid2CompilerOptions = Omit<
  TransformOptions,
  | "filename"
  | "requireImportSource"
  | "serverComponents"
  | "sourceMap"
  | "syntax"
>;

interface FileOptions {
  /** Only compile files whose absolute path matches. It has `/` as the separator on Windows too. */
  include?: RegExp;
  /** Don't compile files whose absolute path matches. */
  exclude?: RegExp;
  /** Only compile files with this value in a `@jsxImportSource` comment at the top, for example `"solid-js"`. */
  requireImportSource?: string;
}

interface Solid1Options extends FileOptions, Solid1CompilerOptions {
  /** The major version of Solid to compile for. Default: the one that is installed. */
  solidVersion?: 1;
}

interface Solid2Options extends FileOptions, Solid2CompilerOptions {
  /** The major version of Solid to compile for. Default: the one that is installed. */
  solidVersion?: 2;
}

export type SolidPluginOptions = Solid1Options | Solid2Options;
