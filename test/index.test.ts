import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import type { BuildConfig } from "bun";
import { SolidPlugin, type SolidPluginOptions } from "../src/index.ts";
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

describe.each([{ version: 1, web: "solid-js/web" }] as const)(
  "Solid $version",
  ({ version, web }) => {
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
      await build(project, "server.tsx", ssr, {
        target: "bun",
        outdir: project,
      });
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
  },
);
