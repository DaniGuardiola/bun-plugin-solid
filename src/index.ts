import { dirname } from "node:path";
import type { BuildConfig, BunPlugin } from "bun";
import { compileSolid1, compileSolid2 } from "./compile.ts";
import type {
  Solid1CompilerOptions,
  Solid2CompilerOptions,
  SolidPluginOptions,
} from "./options.ts";

export type {
  Solid1CompilerOptions,
  Solid2CompilerOptions,
  SolidPluginOptions,
};

/** Compiles the JSX in `.jsx` and `.tsx` files with the Solid compiler. */
export function SolidPlugin({
  solidVersion,
  ...options
}: SolidPluginOptions = {}): BunPlugin {
  return {
    name: "bun-plugin-solid",
    setup(build) {
      const sourceMap = followSourceMaps(build.config);

      build.onLoad({ filter: /\.[jt]sx$/ }, async ({ path }) => {
        const file = { path, source: await Bun.file(path).text(), sourceMap };
        const version =
          solidVersion ?? (await installedSolidVersion(dirname(path)));
        const { code, map } =
          version === 1
            ? await compileSolid1(file, options)
            : await compileSolid2(file, options as Solid2CompilerOptions);

        return {
          contents: map ? `${code}\n${sourceMapComment(map)}` : code,
          loader: path.endsWith(".tsx") ? "ts" : "js",
        };
      });
    },
  };
}

/** Ready to use in the `plugins` of `bunfig.toml`, which can't pass options. */
const plugin: BunPlugin = SolidPlugin();
export default plugin;

/**
 * Makes `Bun.build` follow the source maps of the compiled files, if it is going to generate one.
 * There is no config at run time.
 */
function followSourceMaps(config: BuildConfig | undefined): boolean {
  if (!config?.sourcemap || config.sourcemap === "none") return false;
  config.inputSourcemaps ??= true;
  return config.inputSourcemaps;
}

function sourceMapComment(map: string): string {
  return `//# sourceMappingURL=data:application/json;base64,${Buffer.from(map).toString("base64")}`;
}

/** The major version of Solid that the files in a directory import. */
async function installedSolidVersion(directory: string): Promise<1 | 2> {
  let manifest: string;
  try {
    manifest = Bun.resolveSync("solid-js/package.json", directory);
  } catch {
    throw new Error(
      `Can't find solid-js from ${directory}. Install it, or set the solidVersion option of bun-plugin-solid.`,
    );
  }
  const { version } = (await Bun.file(manifest).json()) as { version: string };
  return version.startsWith("1.") ? 1 : 2;
}
