# Node, SSR & browser

<!-- snippets assume: const el: HTMLElement; const res: { setHeader(name: string, value: string): void; end(body: string): void } -->

jikz is **string-first**: rendering compiles a picture to an SVG
string through its own `SVGBuilder`. The DOM is only involved when you
explicitly ask for it.

## The two output paths

| | `toSVG(options)` | `mount(el, options)` |
|---|---|---|
| Returns | `string` | live SVG element in `el` |
| Needs DOM | no | yes |
| Runs in | Node, workers, SSR, tests | browser |
| KaTeX labels | rendered into `foreignObject` markup | same, plus live |

Both take the same options (`{ width, height }` or `{ fit, padding }`,
and those below) and produce identical markup.

## For those who cannot see it

```ts
pic.toSVG({ fit: true, title: 'Login flow', desc: 'From the form over the server to the home page.' })
```

`title` makes the drawing one image of that name to a screen reader
(`role="img"`), with `desc` for more; the texts in the drawing are not
read out then. Leave `title` away where they should be, or where the page
says the same next to it. Browsers show the title as a tooltip.

## Several drawings on one page

Arrow tips, gradients, clips and the like are definitions with an id, and
ids count for the whole page. jikz names them by their content, so two
drawings share a definition if it is the same, and never get each
other's otherwise.

One case needs more. A browser does not paint with the definitions of a
drawing that is hidden by `display: none`, as in a closed tab. If that
drawing comes first and another one shares them, the other loses its
arrow tips, gradients, clips and fadings. Give each its own ids:

```ts
pic.mount(el, { fit: true, idPrefix: 'tab1-' })
```

The ids you put on items and nodes are not changed.

## Node / SSR

jikz is ES modules only and runs on Node 20.19+ or 22.12+. A CommonJS
program there can `require('@ozan.e/jikz')` as well; it gets the same
modules as `import`.

```ts
import { picture, point, basicShapes } from '@ozan.e/jikz'

const svg = picture({ shapes: basicShapes })
  .node('A', { at: point(60, 60),  shape: 'circle',    width: 60, height: 60, text: 'A' })
  .node('B', { at: point(200, 60), shape: 'rectangle', width: 80, height: 50, text: 'B' })
  .edge('A', 'B', { arrowEnd: 'stealth' })
  .toSVG({ fit: true, padding: 8 })

// Express/Fastify/Next route handler, static-site generator, test:
res.setHeader('Content-Type', 'image/svg+xml')
res.end(svg)
```

No `document`, no canvas, no headless browser — the string *is* the
artifact. This is what makes the example gallery snapshot-testable:
every card in `examples/` renders into jsdom in CI.

## Text measurement

Auto-sized nodes (no `width`/`height`) measure their text, and so do
labels and `{ fit: true }` viewBoxes. **Measurement is deterministic:
the same picture measures the same in Node, a worker and the browser**,
so an SSR render and the client render agree and the diagram does not
reflow on hydration.

That works because the default backend is a built-in table of
per-character advance widths (the Adobe core-14 AFM metrics), not the
host's font engine. It is exact for Helvetica, Arial and Liberation Sans
— which are metrically compatible with each other — for Times New Roman
and Nimbus Roman, and for any Courier clone; for other faces it is an
estimate from the same generic family.

If you render only in the browser and use a webfont whose metrics differ
from those, you can opt into measuring the font the browser actually
resolved:

```ts
import { setTextMeasurementBackend } from '@ozan.e/jikz'

setTextMeasurementBackend('canvas')   // browser-only; breaks SSR agreement
```

Don't do that if anything renders outside a DOM: canvas measurement is
unavailable there, so the two environments would disagree again — which
is exactly the bug the default avoids. (Earlier versions picked canvas
automatically whenever a `document` existed, so SSR and client output
disagreed by construction.)

## Formulas

jikz depends on no package. A formula `$...$` is set by what you install
and hand over: [KaTeX](https://katex.org) 0.16 or later, as HTML in an SVG
`foreignObject`, or MathJax 3, as paths:

```sh
npm install katex
```

```ts
import { picture, katexAdapter, setDefaultMathRenderer } from '@ozan.e/jikz'
import katex from 'katex'
import 'katex/dist/katex.min.css'   // the foreignObject needs it

const pic = picture({ mathRenderer: katexAdapter(katex) })
// or once, for every picture on the page:
setDefaultMathRenderer(katexAdapter(katex))
```

- **Without a renderer**: `$...$` falls back to plain italic text,
  dollar signs included. The diagram renders either way.
- **A `<script>` tag is not enough.** jikz never reads a global
  `katex` (it did, deprecated, before 0.9): with KaTeX loaded from a
  CDN, hand it over — `setDefaultMathRenderer(katexAdapter(window.katex))`.
- **Headless, or for a standalone `.svg`**: use `mathjaxAdapter` with
  MathJax's SVG output; KaTeX's HTML needs a live document.

## What holds for the whole process

Two requests that a server answers at once share its modules, so what one
changes there the other sees. A picture keeps nothing of that kind; these
do, and are meant to be set once, when the program starts:

| for every picture | for one |
|---|---|
| `registerStyle(name, style)` | `picture({ styles })` |
| `registerArrowTip(name, tip)` | `picture({ arrowTips })` |
| `registerColor(name, colour)` | `definePalette({ … })`, a `color()` with names of its own |
| `registerDecoration(name, fn)` | call `fn` |
| `setDefaultMathRenderer(math)` | `picture({ mathRenderer })` |
| `setTextMeasurementBackend('canvas')` | – |
| `setWarningHandler(fn)` | – |

In a drawing made for one request, use the second column. A test that
registers something puts it back with `unregisterStyle(name)`,
`unregisterArrowTip`, `unregisterColor` and `unregisterDecoration`, which
give a built-in of that name its place again;
`setDefaultMathRenderer(undefined)` and `setWarningHandler()` go back to
what was there at first, and `'metrics'` is the first backend.

## From a `<script>` tag

unpkg and jsDelivr serve `dist/jikz.umd.cjs` by default. It is the global
`Jikz`: `Jikz.picture`, and `Jikz.shapes`, `Jikz.layout`,
`Jikz.decorations`, `Jikz.panzoom` and `Jikz.svg` for those subpaths. The
extensions are not in it.

## Workers & edge runtimes

`toSVG` has zero runtime dependencies and touches no platform APIs
outside text measurement (which degrades gracefully). Cloudflare
Workers, Deno, Bun, Vercel Edge — all fine.

## What does NOT work headless

- `mount()` (needs a DOM element),
- `getBoundingClientRect`-style queries on the output (it's a string),
- interactive demos like the slider in the Snell example — those are
  page code, not library code.
