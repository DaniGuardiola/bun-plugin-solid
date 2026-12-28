---
"bun-plugin-solid": patch
---

Fix two problems with the version of Babel:

- `.tsx` files didn't compile on a clean install, because it got Babel 8.
- Import attributes such as `with { type: "json" }` turned into invalid code with Babel older than 7.27.1 (#3). Thanks to Atulin for reporting it, and for the fix proposed in #4.
