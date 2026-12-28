#!/bin/sh
# Packs the package and checks the tarball, the way someone installing it gets it.
set -e

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT

npm pack --pack-destination "$dir" # builds first, with prepack
mv "$dir"/*.tgz "$dir/package.tgz"

publint --strict "$dir/package.tgz"
attw "$dir/package.tgz" --profile esm-only

# Compile a component from outside this repository, so only its own dependencies are there.
for solid in solid-1 solid-2; do
  mkdir "$dir/$solid"
  cp "test/$solid/package.json" "$dir/$solid"
  (
    cd "$dir/$solid"
    npm install --no-audit --no-fund ../package.tgz
    echo 'const name: string = "Solid"; export const view = <p>{name}</p>;' > view.tsx
    bun -e "
      import { SolidPlugin } from '$npm_package_name';
      const { outputs } = await Bun.build({ entrypoints: ['view.tsx'], plugins: [SolidPlugin()] });
      if (!(await outputs[0].text()).includes('<p>')) throw new Error('The JSX was not compiled');
    "
  )
done
