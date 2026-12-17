# Reference: path

<!-- snippets assume: const p: Point; const c1: Point; const c2: Point; const c: Point; const a: Point; const b: Point; const radius: number -->

Paths are jikz's compound geometry: multi-segment, multi-subpath
curves. Two construction styles — the builder (`path()`) for paths as
*data*, the pen (`pic.pen()`) for paths as *statements*. Full API:
<a href="../api/index.html" target="_blank">generated reference</a> (`npm run docs:api`).

## `Path` builder

```ts
path()
  .moveTo(p)            // lift + start subpath
  .lineTo(p)            // straight segment
  .curveTo(c1, c2, p)   // cubic Bézier
  .quadraticTo(c, p)    // quadratic Bézier
  .arcTo(p, { radius })  // an arc, by where it ends
  .close()              // Z
```

Where a verb takes one point it takes `(x, y)` too, as the pen's do.
`arcTo` is SVG's arc: the shorter way round and clockwise on the page,
unless `largeArc` or `clockwise: false`; `xRadius`, `yRadius` and
`rotation` make it an ellipse's.

It has TikZ's operations too, the same ones as the pen: `to` (with
`out`/`in`/`bend`), `hvTo`, `vhTo`, `rectangle`, `circle`, `ellipse`,
`arc({ start, end | delta, radius })`, `grid`, `parabola`, `sin` and
`cos`. `transform(t)`, `translate`, `scale`, `rotate` and `reverse` give
a changed copy (`scale(factor, about)` or `scale(sx, sy, about)`, about
the origin without a point), and `subpaths` the pieces drawn without lifting.

Inspection: `segments`, `bounds` (tight: what the curve covers, not its
control points), `toSVGPath()`, and by distance along it: `length`,
`pointAt(t)`, `tangentAt(t)` with `t` from 0 to 1. `fractionAt(t)`
turns TikZ's `pos=t`, the curves' own parameter, into such a fraction.

## Path operations (`src/path/PathOperations.ts`)

| function | purpose |
|---|---|
| `offsetPath(p, d)` | a parallel `d` to the right of the way it runs, `-d` to the left; arcs stay arcs, corners are mitred |
| `smoothPath(guide, { tension })` | TikZ `plot[smooth, tension=…]`, 0.5 unless given, through the points of a path or a `plot()`; `smooth cycle` for a closed one |
| `subdividePath(p, n)` | `n` straight steps of equal length |
| `subPath(p, t0, t1)` | the `t0..t1` portion by distance; curves stay curves |
| `shortenPath(p, start, end)` | cut px off either end, along the path |
| `roundCorners(p, inset)` | TikZ `rounded corners`, also where a line meets a curve |
| `joinPaths([a, b, …], { close })` | one line through all of them, across any gaps, and back to the start with `close` |

They work on every piece of a path drawn in several. Demoed in [`examples/path-operations.ts`](../../examples/path-operations.ts).

## Decorations (`jikz/decorations`)

TikZ's `decorate`: a path, a shape or a line drawn as something else.

```ts
import { bracePath, snakePath, zigzagPath } from '@ozan.e/jikz/decorations'

pic.draw(snakePath(line(a, b)))
pic.draw(zigzagPath(circle(c, 40), { amplitude: 4 }))
pic.draw(bracePath(line(a, b), { raise: 6 }))
```

| function | TikZ decoration |
|---|---|
| `snakePath(guide, options)` | `snake` |
| `zigzagPath(guide, options)` | `zigzag` |
| `sawPath(guide, options)` | `saw` |
| `bumpsPath(guide, options)` | `bumps` |
| `coilPath(guide, { aspect, … })` | `coil` |
| `randomStepsPath(guide, { seed, … })` | `random steps`; with the style `roundedCorners` it looks drawn by hand |
| `bracePath(guide, { aspect, … })` | `brace` |
| `bracketPath(guide, options)` | a square bracket; TikZ has none |

They share TikZ's options, all px:

| option | default | |
|---|---|---|
| `amplitude` | 2.5pt; 10 for brace and bracket | how far it goes to either side |
| `segmentLength` | 10pt | about how long one wave, tooth or coil is |
| `raise` | 0 | distance from the guide |
| `mirror` | `false` | on the right of the way the guide runs, not the left |
| `preLength`, `postLength` | 0 | how much of either end stays as it is |
| `pre`, `post` | `'lineto'` | `'moveto'` leaves those ends out |

A decorated path begins and ends where its guide does, and a closed one
closes. Random steps are the same on every run: `seed` picks others.

Two things differ from TikZ on purpose. TikZ draws waves of exactly
`segment length` and a straight bit at the end; jikz stretches them a
little so that a whole number fits. And jikz fits each side of a guide
with corners by itself, so a zigzag round a box keeps the box's corners.

Sizes are px, and left is left as seen, in a `frame: 'math'` picture and
a scaled scope too: the decoration is drawn round the guide as it lies
on the page. So decorate last — move or cut the guide, not the result.

`registerDecoration(name, fn)` adds one of your own, from a path in px
to the one drawn instead, and `decoratePath(guide, name, options)` draws
any by name. See
[`examples/path-decorations.ts`](../../examples/path-decorations.ts) and
[`examples/braces.ts`](../../examples/braces.ts).

## SVG path import (`pathFromSVG`)

`pathFromSVG(d)` parses any SVG `d` string — absolute and relative
commands, the `H`/`V` shorthands, the `S`/`T` smooth forms, and elliptical
arcs — into a `Path`. That makes an icon exported from a drawing tool
a first-class jikz path: drawable, decoratable, measurable,
splittable.

Data with an error is read as a browser draws it: up to the last
segment written in full. A warning says where it stopped (see
`setWarningHandler`). Data that does not start with `M` is no path.

```ts
import { pathFromSVG, subPath } from '@ozan.e/jikz'

const glyph = pathFromSVG('M 10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80')
pic.draw(subPath(glyph, 0.2, 0.8), { style: { stroke: '#2563eb' } })
```

## The pen (`pic.pen()`)

Verbs: `moveTo`, `lineTo`/`to` (with `out`/`in`/`bend`), `hvTo`,
`vhTo`, `curveTo`, `smoothCurveTo`, `quadraticTo`, `through`, `arcTo`
(SVG's endpoint form), `close`; TikZ's
operations `rectangle`, `circle`, `ellipse`, `arc({ start, end |
delta, radius | xRadius, yRadius })`, `grid`, `parabola`, `sin`,
`cos`; `label`, `node` (a real named node), `coordinate`, `push`.
Points are `PointLike`, a name (`'A.north'`) or `rel(dx, dy)`, a step
from the pen — as the second control point of a curve, from the curve's
end.
Options: `mode`, `style`, `shortenStart`, `shortenEnd`.

Covered in [tutorial 5](../tutorials/05-paths-and-pen.md). Summary:
one statement compiles to one path per style run; `label({ at })` hangs
on the pen position, `label({ pos })` rides the last segment;
`coordinate(name)` names the position; `push(options)` restyles
mid-statement; `toPath()` is what was drawn, to decorate or offset.

At a node named without an anchor a line stops at the border and the
next sets off from it again, as in TikZ: `moveTo('A').hvTo('B')` is
`(A) -| (B)`. A statement through such a node is not one line there, so
to fill it go through `'A.center'`. `close()` runs back to the border of
the node it began at.

## Shapes and footprints along a path (`jikz/decorations`)

`shapesAlongPath(guide, { shape, sep, scale, trim })` repeats a mark
every `sep` px (TikZ `decorations.shapes`); `footprints(guide, {
foot, footLength, stride, sep, angle })` alternates prints left and
right of the path (TikZ `decorations.footprints`, feet `human`,
`bird`, `gnome` or path data of your own for a right foot). They stand
in for the path, as in TikZ, in its style: filled in its `fill`, or
without one in its `stroke`. `markPath` (TikZ's `markings`) keeps the
path under its marks. All return a `MarkedPath`.
Guides are paths, anything with an outline, or a line.

## Routers (`src/node/routers.ts`)

`edge(a, b, { route })` takes an `EdgeRouter`, `(from, to, edge) =>
Path`, in place of the built-in routing — TikZ's `to path`.
`straightRouter`, `orthogonalRouter({ first })` and `busRouter({ x |
y })` are exported. `from` and `to` are the nodes' centres, or the
anchors the edge names; the edge cuts the path off where it crosses the
borders, so a router only has to say which way to go. Arrows, labels
(`pos`), bounds and `shorten*` follow the result, `edge.path`.

## rotatePath

`rotatePath(p, deg, center?)` — rotate a path around a point (or its
bounds center).
