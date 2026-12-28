import { dirname } from "node:path";
import type { BunPlugin } from "bun";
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
      build.onLoad({ filter: /\.[jt]sx$/ }, async ({ path }) => {
        const file = { path, source: await Bun.file(path).text() };
        const version =
          solidVersion ?? (await installedSolidVersion(dirname(path)));
        const { code } =
          version === 1
            ? await compileSolid1(file, options)
            : await compileSolid2(file, options as Solid2CompilerOptions);

        return {
          contents: code,
          loader: path.endsWith(".tsx") ? "ts" : "js",
        };
      });
    },
  };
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
