import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { BuildConfig } from "bun";
import solid, { SolidPlugin, type SolidPluginOptions } from "../src/index.ts";
import { createProject, openPage, run } from "./project.ts";

const source = join(import.meta.dir, "../src/index.ts");

/** Builds one file of a project and returns the code. */
async function build(
  project: string,
  entrypoint: string,
  options?: SolidPluginOptions,
  config?: Partial<BuildConfig>,
): Promise<string> {
  const { outputs } = await Bun.build({
    entrypoints: [join(project, entrypoint)],
    plugins: [SolidPlugin(options)],
    ...config,
  });
  return outputs[0]!.text();
}

const counter = `
  import { createSignal } from "solid-js";

  export function Counter(props: { name: string }) {
    const [count, setCount] = createSignal<number>(0);
    return (
      <button class={count() > 0 ? "used" : "new"} onClick={() => setCount((previous) => previous + 1)}>
        {props.name}: {count()}
        <Show when={count() > 1}>!</Show>
      </button>
    );
  }
`;

const preload = `
  import { SolidPlugin } from "${source}";
  Bun.plugin(SolidPlugin({ generate: "ssr" }));
`;

/** Prints the line of an error thrown on line 14. */
const failing = `
  interface Props {
    name: string;
  }

  function View(props: Props) {
    const greeting = (
      <p>
        <b>Hello</b> {props.name}
      </p>
    );
    if (greeting) {
      // TypeScript, JSX and comments all change the number of lines
      throw new Error("Oh no");
    }
    return greeting;
  }

  try {
    View({ name: "Solid" });
  } catch (error) {
    console.log((error as Error).stack?.match(/fail\\.\\w+:\\d+/)?.[0]);
  }
`;

interface RawSourceMap {
  sources: string[];
  sourcesContent: string[];
}

describe.each([
  { version: 1, web: "solid-js/web" },
  { version: 2, web: "@solidjs/web" },
] as const)("Solid $version", ({ version, web }) => {
  test("renders and updates in the browser", async () => {
    const project = await createProject(version, {
      "Counter.tsx": counter,
      "client.tsx": `
        import { render } from "${web}";
        import { Counter } from "./Counter.tsx";
        render(() => <Counter name="Clicks" />, document.getElementById("root")!);
      `,
    });
    const window = openPage();
    window.eval(await build(project, "client.tsx", {}, { format: "iife" }));

    const button = window.document.querySelector("button")!;
    expect(button.textContent).toBe("Clicks: 0");
    expect(button.className).toBe("new");
    button.click();
    button.click();
    await Bun.sleep(0);
    expect(button.textContent).toBe("Clicks: 2!");
    expect(button.className).toBe("used");
  });

  test("renders on the server and hydrates in the browser", async () => {
    const project = await createProject(version, {
      "Counter.tsx": counter,
      "server.tsx": `
        import { generateHydrationScript, renderToString } from "${web}";
        import { Counter } from "./Counter.tsx";
        const html = renderToString(() => <Counter name="Clicks" />);
        const [script] = generateHydrationScript().match(/(?<=<script.*?>).*?(?=<\\/script>)/s);
        console.log(JSON.stringify({ html, script }));
      `,
      "client.tsx": `
        import { hydrate } from "${web}";
        import { Counter } from "./Counter.tsx";
        hydrate(() => <Counter name="Clicks" />, document.getElementById("root")!);
      `,
    });
    const ssr = { generate: "ssr", hydratable: true } as const;
    await build(project, "server.tsx", ssr, { target: "bun", outdir: project });
    const { html, script } = JSON.parse(
      await run(project, "server.js"),
    ) as Record<string, string>;
    const window = openPage(html);
    const button = window.document.querySelector("button")!;
    expect(button.textContent).toBe("Clicks: 0");

    window.eval(script!);
    window.eval(
      await build(
        project,
        "client.tsx",
        { hydratable: true },
        { format: "iife" },
      ),
    );
    button.click();
    await Bun.sleep(0);
    expect(window.document.querySelector("button")).toBe(button);
    expect(button.textContent).toBe("Clicks: 1");
  });

  test("reports the original lines in a build with source maps", async () => {
    const project = await createProject(version, {
      "fail.tsx": failing,
    });
    const config = {
      target: "bun",
      sourcemap: "linked",
      outdir: project,
    } as const;
    await build(project, "fail.tsx", { generate: "ssr" }, config);
    expect(await run(project, "fail.js")).toBe("fail.tsx:14");

    const map = (await Bun.file(
      join(project, "fail.js.map"),
    ).json()) as RawSourceMap;
    expect(map.sourcesContent[map.sources.indexOf("fail.tsx")]).toBe(failing);
  });

  test("keeps special characters in the paths of source maps", async () => {
    const project = await createProject(version, {
      "src/50%25 a:b.tsx": failing,
    });
    const config = { sourcemap: "linked", outdir: project } as const;
    await build(project, "src/50%25 a:b.tsx", {}, config);

    const [file] = new Bun.Glob("**/*.map").scanSync(project);
    const map = (await Bun.file(join(project, file!)).json()) as RawSourceMap;
    expect(map.sources).toContain("src/50%2525 a:b.tsx");
  });

  test("passes the options to the compiler", async () => {
    const project = await createProject(version, {
      "view.jsx": `const view = <p><View><b /></View></p>;`,
    });
    const custom = {
      generate: "dynamic",
      moduleName: "my-renderer",
      renderers: [{ name: "dom", moduleName: "my-dom", elements: ["b"] }],
    } as const satisfies SolidPluginOptions;
    const code = await build(project, "view.jsx", custom, { external: ["*"] });
    expect(code).toContain(`from "my-renderer"`);
    expect(code).toContain(`from "my-dom"`);
  });

  test("keeps import attributes", async () => {
    const project = await createProject(version, {
      "data.json": `{ "name": "json" }`,
      "macro.ts": `export const shout = (text: string) => text.toUpperCase();`,
      "server.tsx": `
        import { renderToString } from "${web}";
        import data from "./data.json" with { type: "json" };
        import text from "./data.json" with { type: "text" };
        import { shout } from "./macro.ts" with { type: "macro" };
        console.log(renderToString(() => <p>{data.name} {text.length} {shout("macro")}</p>));
      `,
    });
    await build(
      project,
      "server.tsx",
      { generate: "ssr" },
      { target: "bun", outdir: project },
    );
    expect(await run(project, "server.js")).toContain("json 18 MACRO");
  });

  test("compiles at run time", async () => {
    const project = await createProject(version, {
      "preload.ts": preload,
      "server.tsx": `
        import { renderToString } from "${web}";
        console.log(renderToString(() => <p>Hello</p>));
      `,
    });
    expect(
      await run(project, "--preload", "./preload.ts", "server.tsx"),
    ).toContain("Hello</p>");
  });

  test("leaves TypeScript and decorators to Bun", async () => {
    const project = await createProject(version, {
      "decorated.tsx": `
        const names: string[] = [];
        function log(_: unknown, { name }: DecoratorContext) {
          names.push(String(name));
        }
        class View {
          @log accessor title = "Solid";
          @log render() {
            return <p />;
          }
        }
        console.log(names.join(), new View().title);
      `,
    });
    const config = { target: "bun", outdir: project } as const;
    await build(project, "decorated.tsx", { generate: "ssr" }, config);
    expect(await run(project, "decorated.js")).toBe("title,render Solid");
  });

  test("works in bunfig.toml without options", async () => {
    const project = await createProject(version, {
      "bunfig.toml": `
        [serve.static]
        plugins = ["${source}"]
      `,
      "index.html": `<script type="module" src="./client.tsx"></script>`,
      "client.tsx": `
        import { render } from "${web}";
        render(() => <p>Hello</p>, document.getElementById("root")!);
      `,
      "server.ts": `
        import page from "./index.html";
        const server = Bun.serve({ port: 0, development: false, routes: { "/": page } });
        const html = await (await fetch(server.url)).text();
        const [, script] = html.match(/src="(.+?)"/)!;
        console.log(await (await fetch(new URL(script!, server.url))).text());
        process.exit();
      `,
    });
    const window = openPage();
    window.eval(await run(project, "server.ts"));
    expect(window.document.getElementById("root")!.innerHTML).toBe(
      "<p>Hello</p>",
    );
  });
});

test("reports the original lines at run time with Solid 1", async () => {
  const project = await createProject(1, {
    "preload.ts": preload,
    "fail.tsx": failing,
  });
  expect(await run(project, "--preload", "./preload.ts", "fail.tsx")).toBe(
    "fail.tsx:14",
  );
});

test("ignores the Babel config of the project", async () => {
  const project = await createProject(1, {
    "package.json": `{ "babel": { "plugins": ["./missing.js"] } }`,
    "babel.config.json": `{ "plugins": ["./missing.js"] }`,
    "view.jsx": `export const view = <p />;`,
  });
  const cwd = process.cwd();
  process.chdir(project);
  try {
    expect(await build(project, "view.jsx")).toContain("<p>");
  } finally {
    process.chdir(cwd);
  }
});

test("solidVersion overrides the installed version", async () => {
  const project = await createProject(1, {
    "view.jsx": `export const view = <p />;`,
  });
  const config = { external: ["*"] };
  expect(await build(project, "view.jsx", {}, config)).toContain(
    `"solid-js/web"`,
  );
  expect(
    await build(project, "view.jsx", { solidVersion: 2 }, config),
  ).toContain(`"@solidjs/web"`);
});

test("explains what to do when Solid is not installed", async () => {
  const project = await createProject(undefined, {
    "view.jsx": `export const view = <p />;`,
  });
  const result = await Bun.build({
    entrypoints: [join(project, "view.jsx")],
    plugins: [solid],
    throw: false,
  });
  expect(result.logs[0]?.message).toContain(
    `Can't find solid-js from ${project}. Install it`,
  );
});

test("only compiles the files that match include and not exclude", async () => {
  const project = await createProject(1, {
    "index.ts": `
      export * from "./app/view.jsx";
      export * from "./app/react/view.jsx";
      export * from "./other/view.jsx";
    `,
    "app/view.jsx": `export const compiled = <p>app</p>;`,
    "app/react/view.jsx": `export const excluded = <p>react</p>;`,
    "other/view.jsx": `export const notIncluded = <p>other</p>;`,
  });
  const options = { include: /\/app\//, exclude: /\/react\// };
  const code = await build(project, "index.ts", options, {
    external: ["react/*", "solid-js/web"],
  });
  expect(code).toContain("<p>app");
  expect(code).not.toContain("<p>react");
  expect(code).not.toContain("<p>other");
});

test("requireImportSource leaves the other files to Bun", async () => {
  const project = await createProject(1, {
    "index.ts": `
      export * from "./solid.tsx";
      export * from "./react.tsx";
      export * from "./neither.tsx";
      export * from "./quoted.tsx";
    `,
    "solid.tsx": `
      // A license.
      /**
       * @jsxImportSource solid-js
       */
      export const Solid = () => <p>solid</p>;`,
    "react.tsx": `/** @jsxImportSource react */ export const React = () => <p>react</p>;`,
    "neither.tsx": `export const Neither = () => <p>neither</p>;`,
    "quoted.tsx": `
      export const code = "/** @jsxImportSource solid-js */";
      export const Quoted = () => <p>quoted</p>;`,
  });
  const options = { requireImportSource: "solid-js" };
  const code = await build(project, "index.ts", options, {
    external: ["react/*", "solid-js/web"],
  });
  expect(code).toContain("<p>solid");
  expect(code).toContain(`children: "react"`);
  expect(code).toContain(`children: "neither"`);
  expect(code).toContain(`children: "quoted"`);
});

test("doesn't add React fast refresh to Solid components", async () => {
  const project = await createProject(1, {
    "View.tsx": `export function View() { return <p>solid</p>; }`,
  });
  const config = {
    development: true,
    reactFastRefresh: true,
    external: ["*"],
  };
  const code = await build(project, "View.tsx", {}, config);
  expect(code).toContain("<p>solid");
  expect(code).not.toContain("$RefreshReg$");
});
