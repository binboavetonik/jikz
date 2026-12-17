# Changelog — @ozan.e/jikz-dataviz

## 0.1.0-rc.1 — 2026-12-18

The charts of jikz as a package of their own. They were
`@ozan.e/jikz/dataviz` in jikz 0.10; what changed since then, in names
and in drawings, is in
[jikz's changelog for 1.0](https://github.com/binboavetonik/jikz/blob/master/CHANGELOG.md).

- Needs `@ozan.e/jikz` 1.0, as a peer dependency; its release
  candidates, from 1.0.0-rc.1, will do.
- Imports: `@ozan.e/jikz/dataviz` → `@ozan.e/jikz-dataviz`, with the
  same names. jikz's upgrade script (`codemod-1.0.mjs`) rewrites them.
- ES modules only, on Node 20.19+ or 22.12+, as jikz.
- Fixed: an axis with `about: 'int'`, or `niceTicks(…, 'int')`, stepped
  by fractions of one on a range narrower than a few units. It steps by
  one at the least, as it says; on such a range that is two ticks round
  it, or none inside it if `exact`. Steps also lost their float noise:
  `niceNumber` gave `0.000009999999999999999` for `0.00001`.
