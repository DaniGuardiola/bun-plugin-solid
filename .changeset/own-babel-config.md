---
"bun-plugin-solid": major
---

Ignore the project's Babel config. A `babel.config.js`, a `.babelrc` or a `babel` key in `package.json` could change or break the output of the plugin. If you relied on that to run other Babel plugins, run them in your own Bun plugin.
