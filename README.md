# jikz

[![CI](https://github.com/binboavetonik/jikz/actions/workflows/ci.yml/badge.svg)](https://github.com/binboavetonik/jikz/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/%40ozan.e%2Fjikz)](https://www.npmjs.com/package/@ozan.e/jikz)

**Precise diagrams in TypeScript.** [TikZ](https://tikz.dev)'s model,
SVG output, no LaTeX and no DOM needed.

[![Six diagrams drawn with jikz: a cube on three axes, a neural network, TCP states, an op-amp circuit, a Riemann sum and a mind map](https://raw.githubusercontent.com/binboavetonik/jikz/master/docs/public/gallery.png)](https://binboavetonik.github.io/jikz/)

**[Playground](https://binboavetonik.github.io/jikz/playground)** ·
[Gallery](https://binboavetonik.github.io/jikz/) ·
[First picture](https://binboavetonik.github.io/jikz/tutorials/01-first-picture) ·
[Coming from TikZ](https://binboavetonik.github.io/jikz/concepts/tikz-mapping) ·
[Reference](https://binboavetonik.github.io/jikz/reference/picture)

## Quick start

```sh
npm install @ozan.e/jikz@next
```

`@next` is the 1.0 release candidate, which this page describes.

```ts
import { picture, point, basicShapes } from '@ozan.e/jikz'

const svg = picture({
  shapes: basicShapes,
  every: { node: { fill: '#dbeafe', stroke: '#2563eb' } },
})
  .node('idle', { at: point(60, 60), shape: 'circle', text: 'idle' })
  .node('busy', { rightOf: 'idle', distance: 110, shape: 'circle', text: 'busy' })
  .edge('idle', 'busy', { bend: 25, arrowEnd: 'stealth', label: 'start' })
  .edge('busy', 'idle', { bend: 25, arrowEnd: 'stealth', label: 'done' })
  .toSVG({ fit: true, padding: 12 })
```

<img src="https://raw.githubusercontent.com/binboavetonik/jikz/master/docs/public/quick-start.png" width="218" alt="Two circles, idle and busy, joined by two curved arrows labelled start and done">

[Change it in the playground](https://binboavetonik.github.io/jikz/playground), with nothing to install.

`toSVG()` returns a string, in Node, a worker or the browser. In a page,
`.mount(element, { fit: true })` draws into an element instead.

## Why jikz

- **You say where things go.** Nodes have names and anchors, edges stop
  at the border of what they connect, and `rightOf: 'A'` places one node
  by another.
- **Typed.** Shape names, options and styles autocomplete, and a
  misspelt one is a compile error.
- **Runs anywhere, with no runtime dependencies.** The output is the same
  on the server and in the browser. Tree-shakeable: you ship what you
  import.
- **Made for technical figures.** 33 node shapes, automatic layouts
  (trees, layered graphs, matrices), circuits, logic gates, automata,
  Petri nets, ER diagrams and mind maps, and formulas through KaTeX or
  MathJax.
- **TikZ carries over.** `picture({ frame: 'math' })` takes y-up
  coordinates in centimetres, so a `\draw` ports line for line. The
  [support matrix](https://binboavetonik.github.io/jikz/concepts/tikz-support)
  says what is there and what is not.

### Or something else?

| If you want | Use |
|---|---|
| a diagram from a few lines of text, laid out for you | [Mermaid](https://mermaid.js.org) |
| to bind data to elements and build your own visualisation | [D3](https://d3js.org) |
| to render TikZ source you already have | [TikZJax](https://tikzjax.com), which runs TeX in the browser |
| to place every part of a figure, in typed code | jikz |

jikz does not read TikZ source: you write TypeScript with TikZ's ideas.

## What to import

| Import | What is in it |
|---|---|
| `@ozan.e/jikz` | `picture`, points, figures, nodes, edges, paths, styles and text, and `basicShapes` |
| `/shapes` | `allShapes`: TikZ's other 29 node shapes, and a factory for each |
| `/layout` | `chain`, `matrix`, `tree`, `layered`, `graph` |
| `/decorations` | `snakePath`, `bracePath`, `markPath`, `textAlongPath` and the rest |
| `/styles` | the style presets as objects: `thick`, `dashed`, `red` |
| `/panzoom` | `attachPanZoom`, for the browser |
| `/svg` | `SVGRenderer` and `SVGBuilder`, the level below `picture` |
| `/circuits`, `/gates`, `/petri`, `/angles`, `/automata`, `/er`, `/turtle`, `/spy`, `/projection`, `/mindmap` | the extensions |

Charts are a package of their own, at 0.x:
[`@ozan.e/jikz-dataviz`](https://binboavetonik.github.io/jikz/reference/ext-dataviz).

jikz is ES modules only, for any bundler and for Node 20.19+ or 22.12+,
where `require()` works too. There is a
[`<script>` build](https://binboavetonik.github.io/jikz/concepts/node-ssr-browser#from-a-script-tag)
for CDNs.

## Good to know

- Coordinates are SVG's unless you ask for `frame: 'math'`: pixels, y
  **down**, angles clockwise
  ([more](https://binboavetonik.github.io/jikz/concepts/coordinate-system)).
- `$...$` in a text is a formula once you
  [hand over KaTeX or MathJax](https://binboavetonik.github.io/jikz/concepts/node-ssr-browser#formulas).
- Shapes, arrow tips, patterns and decorations can be
  [your own](https://binboavetonik.github.io/jikz/concepts/extending).

## Status

1.0 is a release candidate. From 0.10, see
[Upgrading to 1.0](https://binboavetonik.github.io/jikz/upgrading). From
1.0 the package follows semver, drawings included:
[What you can count on](https://binboavetonik.github.io/jikz/concepts/stability).

Drawn something with it, or missing something from TikZ?
[Open an issue](https://github.com/binboavetonik/jikz/issues).
To work on jikz itself, see
[CONTRIBUTING.md](https://github.com/binboavetonik/jikz/blob/master/CONTRIBUTING.md).

## License

MIT
