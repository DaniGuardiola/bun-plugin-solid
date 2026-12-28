import { onTestFinished } from "bun:test";
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { Window } from "happy-dom";

export type SolidVersion = 1 | 2;

const installs = new Map<SolidVersion, Promise<string>>();

/** Installs one of the versions of Solid in its folder, `solid-1` or `solid-2`. */
function installSolid(version: SolidVersion): Promise<string> {
  let install = installs.get(version);
  if (!install) {
    const directory = join(import.meta.dir, `solid-${version}`);
    install = $`${process.execPath} ci`
      .cwd(directory)
      .quiet()
      .then(() => join(directory, "node_modules"));
    installs.set(version, install);
  }
  return install;
}

/** Writes a temporary project, with a version of Solid installed or without any. */
export async function createProject(
  solid: SolidVersion | undefined,
  files: Record<string, string>,
): Promise<string> {
  const directory = await realpath(
    await mkdtemp(join(tmpdir(), "bun-plugin-solid-")),
  );
  onTestFinished(() => rm(directory, { recursive: true }));
  for (const [path, content] of Object.entries(files)) {
    await Bun.write(join(directory, path), content);
  }
  if (solid)
    await symlink(await installSolid(solid), join(directory, "node_modules"));
  return directory;
}

/** Runs a file with Bun and returns what it prints. */
export async function run(cwd: string, ...args: string[]): Promise<string> {
  const { stdout, stderr, exitCode } = await $`${process.execPath} ${args}`
    .cwd(cwd)
    .quiet()
    .nothrow();
  if (exitCode !== 0) throw new Error(stderr.toString());
  return stdout.toString().trim();
}

/** A page with some HTML inside of `#root`. */
export function openPage(html = ""): Window {
  const window = new Window({
    settings: {
      enableJavaScriptEvaluation: true,
      suppressInsecureJavaScriptEnvironmentWarning: true,
    },
  });
  onTestFinished(() => window.happyDOM.close());
  window.document.body.innerHTML = `<div id="root">${html}</div>`;
  return window;
}
