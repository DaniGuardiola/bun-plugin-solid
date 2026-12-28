---
"bun-plugin-solid": minor
---

Add options to choose which files are compiled, for projects that mix Solid with React, for example. `include` and `exclude` match the path: `exclude: /\/react\//` leaves the files in that folder to Bun. `requireImportSource: "solid-js"` only compiles files with a `/** @jsxImportSource solid-js */` comment. All the options of the Solid compilers are now typed too, such as `moduleName` and `generate: "universal"`.
