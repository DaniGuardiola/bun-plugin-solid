# bun-plugin-solid

## 1.0.1

### Patch Changes

- Fix every `.tsx` file failing with `Unterminated regular expression` on a clean install. The dependency ranges had no upper limit, so new installs got Babel 8, which this version doesn't work with. They now stay on Babel 7.
- Fix import attributes such as `with { type: "json" }` turning into invalid code with Babel older than 7.27.1 ([#3](https://github.com/DaniGuardiola/bun-plugin-solid/issues/3)). Thanks to Atulin for the report and for a fix in [#4](https://github.com/DaniGuardiola/bun-plugin-solid/pull/4).

## 1.0.0

### Major Changes

- 48b9cec: Initial release
