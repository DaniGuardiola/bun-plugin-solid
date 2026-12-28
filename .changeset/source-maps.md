---
"bun-plugin-solid": patch
---

Fix the line numbers of errors. Source maps from `Bun.build` now point to your original code instead of the compiled code. With Solid 1, the line numbers are also right at run time and in the dev server.
