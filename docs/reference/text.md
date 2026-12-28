# Reference: text & math

Text rendering and measurement. Full API: <a href="../api/index.html" target="_blank">generated reference</a> (`npm run docs:api`).

## Measuring — `measureText(text, options?)`

```ts
measureText('hello', { fontSize: 14, fontFamily: 'Arial' })
// → { width, height }
```

Deterministic everywhere by default: the same text, font and size
measure the same in Node, a worker and the browser, so SSR output and
client output agree. Widths come from a built-in per-character table
(Adobe core-14 AFM metrics) — exact for Helvetica/Arial/Liberation Sans,
Times New Roman/Nimbus Roman and Courier clones, an estimate for other
faces in the same generic family. Bold widens proportional faces by 5%;
full-width forms (CJK, kana, Hangul) advance a whole em.

Text that names no font is 14px `Helvetica, Arial, Liberation Sans,
sans-serif` — node text, labels, pins, edge labels and bare text alike —
so it is as wide as it was measured. `every: { text: { … } }` changes it
for a picture or a scope, and nodes are sized for what it says.

Multi-line text (`\n`): width = widest line, height =
`lines × fontSize × 1.25`. This powers auto-sized nodes,
label placement and `{ fit: true }` viewBoxes.

`setTextMeasurementBackend('canvas')` switches to the browser's own
`<canvas>` measurement — more accurate for unusual webfont stacks, but
DOM-only, so it makes SSR and client renders disagree. See
[Node, SSR & browser](../concepts/node-ssr-browser.md#text-measurement).
`getTextMeasurementBackend()` reports the current setting.

## Placing — `pic.text(point, text, { at, distance, anchor })`

Bare text goes round a point by the compass or by an angle: TikZ's
`\node[below right] at (p) {h}` is `pic.text(p, 'h', { at: 'south
east' })`. `distance` is the gap to the text's box: to its side
straight up or across, to its near corner diagonally.

`anchor` is TikZ's: the part of the text that goes on the point.

| `anchor` | the text |
|---|---|
| `'center'` (default) | is centred on the point |
| `'west'`, `'east'` | runs right from it, or left up to it |
| `'north'`, `'south'` | hangs below it, or stands above it |
| `'south west'`, … | has that corner there |
| `'base'`, `'base west'`, `'base east'` | has its baseline there, its last line's if it has several |

Formulas and labels with formulas in them stand the same way. Given
with `at`, `anchor` says what goes there and `at` with `distance` only
where that is: `{ at: 'south', distance: 10, anchor: 'west' }` begins
10px below the point.

## Math — `$...$` via KaTeX

A `$...$` in a label renders through the math renderer you
**inject** — jikz never reads a global `katex` or `MathJax`, so
loading one on the page is not enough:

```ts
import katex from 'katex'
import { picture, katexAdapter, setDefaultMathRenderer } from '@ozan.e/jikz'

picture({ mathRenderer: katexAdapter(katex) })                           // this picture
pic.toSVG({ fit: true, mathRenderer: katexAdapter(katex) })              // this render
setDefaultMathRenderer(katexAdapter(katex))                              // every picture in the process
new SVGRenderer(undefined, undefined, { mathRenderer: katexAdapter(katex) })  // renderer level, from @ozan.e/jikz/svg
```

`katexAdapter` puts KaTeX's HTML in a `foreignObject` — right for a
live page that loads `katex.min.css`; `mathjaxAdapter` inlines
MathJax's SVG glyph paths — right for anything else an SVG goes. See
[which renderer](../concepts/tikz-mapping.md#which-renderer-and-why-it-matters).

Math is text: it takes the colour and size plain text would have in
its place — `textStyle.fill` (or a bare text's `style.fill`), else the
pen's stroke, else black — and never the page's CSS `color`, so a
formula reads the same on a dark-themed page as on a light one.

A label may mix the two: `CuSO$_4$`, `time $t$ in s`, `mean $$\frac
a b$$ of two`. Text is set as text and each formula goes through the
renderer, side by side on one baseline, in one font size and ink.
`$$…$$` is display style. Such a label breaks at `\n` and wraps to a
node's `textWidth` like plain text, but never inside a formula, and a
node auto-sizes to it without counting the `$`s.

What counts as a formula:

| label | |
|---|---|
| `$x^2$`, `$ x $`, `$$\sum_i$$` | delimited end to end: a formula |
| `\alpha`, `C:\temp` | no `$`: text. `{ text: '\\alpha', math: true }` makes it a formula without the `$`s, on any label, node or `pic.text` |
| `speed $v$ in m/s` | text and a formula |
| `from $5 to $10`, `cost $5` | text. Among text, a formula has no space just inside its `$`s and no digit right after the closing one |
| `\$5 for $n$` | `\$` is a literal dollar sign: “$5 for” and a formula |

Labels leave the room the renderer says a formula takes (its `measure`),
and a node without a size of its own fits it. Both adapters know the size
without a browser, so a drawing made on a server has the boxes the page
would give it. A renderer without `measure` gets an estimate from the
letters.

A node is sized when it is made: by `mathRenderer` among its own options,
else by the picture's, else by the default. Nodes of a
[layout](./layout.md) are made before a picture sees them, so give theirs
as `nodeOptions: { mathRenderer }`, or set the default. One passed to
`toSVG()` or `mount()` paints the formulas and places the labels, but
comes too late to size a node.

Without a renderer, a formula falls back to its TeX in italics: with
its `$`s when it is the whole label, without them among text. Works in
Node too (the markup is a string either way). See [Node, SSR &
browser](../concepts/node-ssr-browser.md) and
[`examples/katex-math.ts`](../../examples/katex-math.ts).

## Shape labels — `src/text/shapeLabels.ts`

The machinery behind `{ label: { text, at, distance } }` on draw verbs
and node `labels`: boundary-aware placement with border-to-border
gaps. Covered conceptually in [tutorial
3](../tutorials/03-nodes-anchors-labels.md).
