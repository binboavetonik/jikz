# Contributing to jikz

Thanks for your interest. This page covers the practical side: getting a
working checkout, the checks a change must pass, and the conventions
that keep the library coherent. Design questions are best raised as an
issue first.

## Setup

```sh
git clone git@github.com:binboavetonik/jikz.git
cd jikz
nvm use          # Node 24 (see .nvmrc); the dev toolchain needs 22.22+ or 24.15+ (jsdom), the library runs on 18+
npm ci
npm test         # 2000+ unit, snapshot and example tests, ~4 s
```

Useful scripts:

| Script | What it does |
|---|---|
| `npm run dev` | The docs site — gallery first — with the examples rendered against the live `src/` |
| `npm test` / `npm run test:watch` | Vitest, once or in watch mode |
| `npm run test:browser` | The tests in `test/browser/`, in headless Chrome |
| `npm run lint` | ESLint (correctness rules only; see below) |
| `npm run typecheck` | `tsc` over `src/` + `examples/`, then over `test/` (so `@ts-expect-error` assertions in tests are real) |
| `npm run build` | `npm run typecheck`, Vite library build, declaration post-processing |
| `npm run check:pkg` | publint + arethetypeswrong against the packed tarball |
| `npm run docs:cookbook` | Regenerate `docs/cookbook/` from `examples/manifest.ts` |
| `npm run docs:social` | Rebuild the README and link-preview pictures in `docs/public/` from the cookbook thumbnails |
| `npm run check:examples` | Measure every rendered example for label collisions and viewBox clipping |
| `npm run preview:examples` | Contact sheets of the gallery in `.preview/`, for eyeballing |
| `npm run docs:check` | Type-check every TypeScript block in the docs and the READMEs (see below) |
| `npm run docs:api` | The API reference, by TypeDoc; a warning is an error |
| `npm run docs:build` | Build the VitePress site |

CI (`.github/workflows/ci.yml`) runs lint, build, test, the browser
tests, `check:pkg`, the dist smoke test, the docs check and the docs
build on Node 24, and build + smoke test on
Node 20.19 and 22.12 (the `engines` floor — jsdom, which the vitest
suite needs, does not run there) with TypeScript 5.0, the oldest the
declarations are for.

## Layout

```
src/
  core/       Point, Transform, anchors, shared types
  geometry/   Shapes and intersections; complex/ holds the node shapes
  node/       Node, Edge, relative positioning
  path/       Path builder, operations, decorations, SVG path parsing
  picture/    Picture (the primary API), Pen, scopes
  render/     SVGRenderer, SVGBuilder, styles, patterns, arrow tips, pan/zoom
  layout/     chain, matrix, tree, layered, graph
  text/       Text measurement and label placement
  ext/        Opt-in vocabularies (circuits, gates) on the public seams
  index.ts, shapes.ts, layout/index.ts, decorations.ts, render/presets.ts,
  panzoom.ts, svg.ts, ext/*/index.ts
              The entries of the package: what they export is public, and
              nothing else is
test/         Mirrors src/ one-to-one
packages/
  dataviz/    @ozan.e/jikz-dataviz, the charts: a package of its own, with
              src/, test/, its API report, README and CHANGELOG
examples/     One self-contained module per gallery card, registered in manifest.ts
docs/         Concepts, tutorials, reference, generated cookbook
```

A package under `packages/` imports jikz by its published name,
`@ozan.e/jikz`, and only what jikz exports. Here that name is the live
source (`scripts/aliases.ts` gives it to Vite, Vitest and TypeScript);
its build leaves it an import of the jikz the user installs, and its
declarations are compiled against jikz's own, so an `@internal` name
fails the build. `npm run build` builds jikz and then the packages;
`npm test`, `npm run api:check`, `check:pkg` and `smoke:dist` take them
in too. There are no npm workspaces: the packages install nothing of
their own.

## Conventions

- **Coordinates are SVG screen space.** Units are pixels, y grows
  downward, angles are clockwise with 0° east and 270° north. Every
  geometric change must respect this; see
  `docs/concepts/coordinate-system.md` before porting math-convention
  code.
- **Style.** Two-space indent, no semicolons, single quotes, trailing
  commas in multi-line literals. `.editorconfig` covers the basics;
  there is deliberately no formatter, so match the surrounding code.
- **Types.** `tsc --strict` with `noUncheckedIndexedAccess` and
  `noUnusedLocals`. No `any` in `src/`. Public symbols get a JSDoc
  comment that says what the thing is *for*, not just what it does.
- **No import-time side effects in `src/`.** The package declares
  `sideEffects: false`. Registries fill their built-ins on first use
  (`ensureBuiltins()`); follow that pattern rather than calling
  `registerX(...)` at module scope. `test/build/tree-shaking.test.ts`
  will fail if this regresses.
- **Shapes are values.** A shape is a `ShapeKind` (`defineShape(name,
  factory)`) and a *name* is a key in a `ShapeSet` the picture is given:
  `picture({ shapes: allShapes })`. Nothing is registered globally, so
  add new shapes to a set rather than to a table, and keep each set in
  a module that pulls in only the shapes it names — `allShapes` lives
  apart from `basicShapes` for exactly that reason.
- **Values or registry?** Shapes and fill patterns are values you hand
  to a picture or a style (`defineShape`, `definePattern`), because a
  drawing that never uses one should not carry it. Arrow tips and path
  decorations stay global registries on purpose: their tables are small
  (under 5 kB for all ten tips) and nearly every edge draws a tip, so
  passing one around would cost more in ceremony than it saves in bytes.
- **Typing a helper that takes a picture.** `Picture` is generic in its
  shape set, and a bare `Picture` means `Picture<{}>` — no names. Name
  the set you expect (`Picture<typeof allShapes>`) or take a parameter
  (`<S extends ShapeSet>(pic: Picture<S>)`) to accept any.
- **Extensions** live under `src/ext/` and export a shape set
  (`circuitShapes`, `gateShapes`) plus their symbol classes. They stay
  on public seams only — `defineShape`, port anchors, `node({ rotate })`.
- **Published declarations.** The build post-processes `dist/**/*.d.ts`
  (`scripts/postbuild-dts.mjs`), adding the extensions Node16 resolution
  needs. The package is ES modules only, with no `require` condition:
  Node 20.19+ and 22.12+ `require()` them. Keep `rollupTypes` off in
  `vite.config.ts`: per-file declarations mirror the per-module ES build,
  so consumers can drop what they never import. `npm run check:pkg`
  (publint + attw) is the gate.

## Tests

- Add or extend a test in the mirrored location under `test/`.
  `test/known/` holds values worked out by hand (an incentre, the
  hits of a line on a circle); add one when a number is easy to know
  and costly to get wrong.
- Rendering changes usually move snapshots. Inspect the diff, then
  `npx vitest run -u` to accept it. A snapshot change with no
  explanation in the PR is a review blocker.
- Every module in `examples/` is type-checked and snapshot-tested. If
  you add an example, register it in `examples/manifest.ts` (wrap any
  HTML or SVG element names in the description in backticks; the
  cookbook generator rejects raw `<tags>`), then run
  `npm run docs:cookbook` and commit the regenerated page and thumbnail.
- **Linking to the generated API reference.** It is TypeDoc output in
  `docs/public/api`, a static site VitePress copies verbatim — not a
  VitePress route. Link it as
  `<a href="../api/index.html" target="_blank">…</a>`, never as a
  markdown link: VitePress's SPA router intercepts same-origin clicks
  and renders its own 404 for `/api/`, and `vitepress dev` has no
  directory-index fallback for `public/` subdirectories, so the bare
  `/api/` serves an empty shell locally. Both halves of that markup are
  load-bearing; the same rule applies to anything else added under
  `docs/public/`.
- **Never edit a file under `docs/cookbook/`.** Page and thumbnails are
  both generated from `examples/*.ts`; a hand-tweaked SVG is a lie the
  next regeneration silently reverts. Fix the example instead.
- **Look at what you changed.** A snapshot diff proves the output moved,
  not that it is right — every example defect this repo has shipped
  (a label under its own marker, a curve outside the viewBox, a "brace"
  that was a straight line) passed the snapshot suite. Run
  `npm run check:examples` for the measurable half and
  `npm run preview:examples` for the rest.
- **Invariants.** `test/invariants/` draws many seeded random cases and
  checks what must hold for all of them: edges start and end on borders
  and labels keep off their lines, decorations stay on their guides,
  line widths keep their order, layouts do not overlap, SVG path data
  reads as written. A failure names its seed, which reproduces it. When
  one fails, decide first whether the rule or the code is wrong; where
  TikZ does the same, narrow the rule and say why in the test.
- **Pixels.** `test/raster/` renders a few pictures with resvg, where
  SVG text can be right and the drawing wrong (open tips, dashes, double
  lines, text with formulas, shapes round text), and compares them with
  the reference images in `test/raster/images/`. Text is set in KaTeX's
  sans serif from `node_modules`, so every machine draws the same
  pixels; it is narrower than the Helvetica jikz measures, so text next
  to a formula shows small gaps a browser does not. When a picture
  changes, look at the `.actual.png` the test leaves; if it is right,
  rerun with `RASTER_UPDATE=1` and commit the new reference.
- **Browser.** `npm run test:browser` runs `test/browser/` in headless
  Chrome through Playwright (`vitest.browser.config.ts`): every example
  mounted, the mounted DOM against `toSVG`, pan and zoom under real
  wheel and pointer events, text measured against what Chrome draws,
  KaTeX formulas on the baseline of the text beside them. It drives the
  Chrome you have installed, so it downloads no browser; `npm test`
  leaves these out.
- **Security.** `test/security/` puts hostile text, ids, classes,
  attribute names and values, colours and TeX everywhere they reach the
  output, through `toSVG` and `mount` (see [SECURITY.md](SECURITY.md)
  for what it promises), and lays every example and a thousand random
  pictures side by side on one page to check that no two definitions
  share an id. A failure names the seed that reproduces it.
- **Bundle size.** `test/build/bundle-size.test.ts` builds small
  programs against the source (`scripts/bundles.ts`) and fails when one
  is more than 2% larger or smaller than recorded in
  `test/build/bundle-sizes.json`. If yours grew, look for savings first:
  `npm run size` shows the sizes. If the growth is worth it, run
  `npm run size:update` and say in the commit message what grew and
  why. Record a saving the same way. No size is promised to users, but
  every growth is seen.
- **Prefer `label` over a hand-placed `pic.text`.** `pic.draw(obj,
  { label })`, `node({ labels })` and `pic.text(p, s, { at })` all
  measure the text and place it off the shape's own border, so the gap
  survives a font change, a longer string or a moved vertex. A text
  item at `p.add(point(12, -8))` does not, and is how most of them
  ended up on top of something.

## Code in the docs

Every ```` ```ts ```` block in `docs/` and the READMEs is compiled
against the live source by `npm run docs:check`, by the published names:
`@ozan.e/jikz`, never a bare `jikz`, which a reader cannot import. A
block may use what the blocks above it on the page import and declare,
any name a jikz entry exports, and `pic`, a picture with every shape.
Data a page does not build goes in a comment the reader does not see,
`<!-- snippets assume: const series: [number, number][] -->`; a block
that is an outline or a signature, not code, says so on the line above
its fence, `<!-- not type-checked: a signature -->`. The examples import
by the published names too, since the gallery shows their source.

## README links

Every link in `README.md` must be absolute (`https://…`). npm renders
the README on the package page and resolves relative links against the
package `homepage`, which turns `docs/…` and `examples/` into dead
links there.

## Versions and what they promise

[What you can count on](docs/concepts/stability.md) is the promise to
users; a change that breaks a line of it waits for the next major. What
follows from it here:

- **Public is what an entry exports**, as recorded in
  `api-report/jikz.api.md` (`npm run api:check` diffs it in CI; `npm run
  api:update` accepts a change on purpose). A new name goes into one
  entry, the one its user would look in. `api:check` fails on a name that
  two of them export, on a type that a signature mentions and no entry
  exports, and on a stable name that mentions an experimental one. An
  entry is listed once, in `scripts/aliases.ts`, and
  `test/build/entry-points.test.ts` says where else it has to be.
- **`@internal`** is for what has to be public for another module's sake.
  It is taken out of the published declarations.
- **`@experimental`** is for what may still change in a minor. Say what is
  open. It goes on an export, on a member, or, for a whole entry, on the
  comment its file begins with. What returns or takes an experimental
  thing is experimental.
- **An interface that users implement** (the list is on that page) gets no
  new required member before a major; an optional one is fine if
  everything works without it. One that they only read may grow.
- **Option bags and unions of names may grow.** A value in front of the
  options, a narrower type or a required option is breaking.
- **Defaults are documented, not exported**, and a constant that is
  exported is a `number` or a `string` to TypeScript, so that its value is
  nobody's type.
- **Drawn output is behaviour.** A fix that moves something goes into a
  minor, under *Output changes* in the changelog, with what moves and why.
  A new default is an option in a minor and the default in the next major.
  What changes only the text of the SVG may go into any version, with the
  snapshots reviewed.
- **Deprecate in a minor, remove in the next major.** The `@deprecated` tag
  and the changelog name the replacement. A major ships nothing
  deprecated.
- **Floors.** `engines.node` is raised in a major. The TypeScript floor of
  the declarations may go up in a minor, to a version two years old; CI
  compiles them and a program that uses them with the oldest one
  (`SMOKE_TS`, in `scripts/smoke-dist.mjs`).

## Changelog

`CHANGELOG.md` has an *Unreleased* section with *Added*, *Changed*,
*Output changes* and *Fixed* headings. Add an entry for anything a user
of the package could notice, and say *why* as well as what. Do not bump
the version in a feature PR; releases are cut separately.

## Pull requests

- One topic per PR. Refactors and behaviour changes go in separate
  commits so the snapshot diff is attributable.
- Run `npm run lint && npm run build && npm test` locally; CI runs the
  same plus `check:pkg` and the docs build.
- Reference the issue, if there is one, and include a rendered SVG or a
  screenshot for anything visual.

## Reporting bugs

Open an issue with the smallest `picture()` or geometry snippet that
reproduces it, the SVG you got, and what you expected. For security
issues, see [SECURITY.md](SECURITY.md) instead of opening an issue.
