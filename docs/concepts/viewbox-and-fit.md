# ViewBox, sizing & fit

<!-- snippets assume: const res: { setHeader(name: string, value: string): void; end(body: string): void } -->

TikZ auto-sizes every picture to its content. SVG normally can't —
you declare a `viewBox` up front and anything outside it is clipped.
jikz offers both models on both output paths (`toSVG` and `mount`
take the same options).

## Fixed size

```ts
pic.toSVG({ width: 280, height: 120 })
```

The viewBox is exactly `0 0 280 120`. Choose this when the diagram is
laid out for a known frame — the common case for hand-placed figures.

## Auto-fit

```ts
pic.mount(container, { fit: true, padding: 12 })
```

jikz measures the content bounds — geometry, edges along their whole
route, nodes, and labels pushed out by their `distance` — and emits a
viewBox that wraps them, plus `padding`. Choose this when:

- content size is data-driven (graphs, generated diagrams),
- you're iterating and tired of nudging `width`/`height`,
- you're porting TikZ and expect TikZ's auto-sizing behavior.

`fit` measures the *compiled* scene, so labels, decorations and arrow
tips count, a tip as wide and as long as it is meant to be, as TikZ
counts it. Stroke widths do not, in TikZ either: leave a few px of
`padding` for them.

## Canvas transforms interact with fit

If the picture was created with a canvas transform —
`picture({ canvas: Transform.scaling(2) })` — fit maps the content
bounds *through* it before sizing. `transform` and `scale` move the
coordinates themselves, so fit sees the result directly. Either way a
scene drawn around a local origin `(0,0)` fits wherever it lands, and a
fitted picture needs no transform to centre it.

## Node / SSR

`toSVG()` returns a string and never touches the DOM — both sizing
modes work in Node, workers, and SSR identically:

```ts
const svg = picture({ shapes: basicShapes })
  .node('A', { at: point(60, 60), shape: 'circle', width: 60, height: 60, text: 'A' })
  .toSVG({ fit: true, padding: 8 })

res.setHeader('Content-Type', 'image/svg+xml')
res.end(svg)
```

## Rules of thumb

- Hand-placed figure, known frame → `{ width, height }`.
- Generated or ported content → `{ fit: true, padding: 8–12 }`.
- Mixing fixed axes with flexible content → fix the axis direction
  you control, fit the rest by composing: measure with `fit`, then
  re-emit with your fixed width if you need an exact size.
