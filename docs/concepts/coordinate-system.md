# Coordinate system

<!-- snippets assume: const cx: number; const cy: number -->

Read this once. Every surprising behavior in jikz traces back to one
decision: **jikz draws in SVG screen space, natively.**

## The rules

- **Units are pixels.** `2` means 2px. Scale is your choice:
  `picture({ unit: cm(1) })`, `picture({ scale: 2 })`, plot
  `xScale`/`yScale`, or multiply.
- **y grows downward**, like SVG, canvas, and every browser API.
- **Angles are screen-convention**: `0°` = east, `90°` = south (down),
  `180°` = west, `270°` = north (up). Positive angles rotate
  **clockwise** — matching `Math.atan2(dy, dx)` and SVG `rotate()`.

```ts
import { point, polar } from '@ozan.e/jikz'

const O = point(100, 100)
O.add(polar(0, 40))    // 40px to the RIGHT
O.add(polar(90, 40))   // 40px DOWN
O.add(polar(270, 40))  // 40px UP  (270° = north)
```

## Why not math convention (y up, ccw)?

Because jikz's output *is* SVG — not a format translated to SVG at the
end. Anchors, text placement, arrowheads, and decorations all compute
in the same space the renderer emits. One space, no silent flips, and
`angleTo` agrees with `Math.atan2` so your own math never needs an
adapter.

## Porting TikZ (math-convention) code

TikZ angles run counterclockwise with y up. Two mechanical rewrites:

| TikZ | jikz |
|---|---|
| `(θ:r)` polar coordinate | `polar(-θ, r)` |
| `arc(α:β:r)` | `arc(center, r, -α, -β)` — negate both angles |
| `(A.45)` numeric anchor | `'A.-45'` (or keep named anchors — `'north east'` is unchanged) |

**Named anchors are immune.** `north`, `south east`, `'ne'` mean the
same thing in both systems; only *numeric* anchors flip (90° ↔ 270°).
Prefer named anchors in portable code.

The [unit-circle example](../../examples/unit-circle-derivative.ts)
ports a Beamer TikZ slide line-for-line using exactly these rules.

## Where this shows up

- **Edge routing**: `out: 315, in: 225` leaves to the upper right and
  comes in on the target's upper left — both angles are seen from their
  own end, as TikZ's `out=45, in=135`;
  `bend` positive bends left of travel — same as TikZ, because
  "left of travel" is convention-free.
- **Arcs**: `arc(c, r, from, to)` goes from `from` to `to` as written,
  as TikZ's `arc (from:to:r)` does: `0, 90` turns clockwise, `90, 0`
  goes back the same way, `0, 360` is the whole circle. To cross east,
  count past it — `300, 420`, or `-60, 60`, not `300, 60`.
- **Labels**: `pic.text(p, 'h', { at: 'north' })` places above —
  compass names are safe everywhere.

## The math frame

Since 0.9 a picture can be *written* in TikZ's frame:

```ts
import { picture, point, polar } from '@ozan.e/jikz'

const pic = picture({ frame: 'math' })  // unit: cm(1), as in TikZ
pic.pen().moveTo(0, 0).lineTo(2, 1).arc({ start: 0, end: 90, radius: 1 })
pic.node('A', { at: polar(60, 2), text: 'A' })
pic.edge('A.90', point(0, 3))          // A.90 is the top
```

Every coordinate, angle and numeric anchor that enters through a
picture verb — `node`, `edge`, `coordinate`, `text`, `draw`, the pen,
a scope's `transform` and `clip` — is mapped **once, at insertion**: y
is negated, coordinates are multiplied by `unit`, angles are negated.
The geometry the picture holds is screen space as always, so nothing
in rendering changes: text stays upright, stroke widths and font sizes
stay px.

`resolve('A')` reads a name back in the frame's own coordinates, so the
result goes straight into the next call. `pic.point('A')` gives the
same place in screen px; `pic.point(x, y)` maps a frame coordinate by
hand and `pic.length(v)` a coordinate length.

A scope's `transform` works the same way: the scope gets a frame of its
own. See [Scopes](../reference/picture.md#scopes--picscopeoptions-build).

Three rules follow. Lengths given as *options* — `width`, `innerSep`,
`distance`, `strokeWidth` — are px, not units, as TikZ keeps `line
width` and `inner sep` in absolute units.

A geometry object handed to `draw()` is mapped too
(`circle(point(1, 1), 0.5)` becomes a circle of radius `0.5 × unit` at
the mapped centre); conics and node shapes are drawn as their outline,
and marks and text along a path keep their size. Geometry you have
already built in px goes in as `screen(obj)`. A shape that picks its
own "up" — `regularPolygon`, `star` — picks the screen's, so it is
drawn upside down; give it a rotation.

A node keeps its size and stays upright in any frame, so the angles in
its `shapeOptions` (`borderRotate`, `pointerAngle`) are the screen's. A
callout's `pointer` is a place in the picture, in its coordinates.

A layout (`pic.add(tree({ at }).…)`) goes where its `at` is in the
picture's coordinates; its gaps are px and its "down" is the page's.
A list of nodes and edges built by hand is in px whatever the frame.

## The escape hatch

If your data lives in math coordinates (plots, physics), either negate
y at the source — `plot((x) => -f(x), ...)` — or flip the picture's
coordinates around an origin of your choice:

```ts
picture({ transform: Transform.translation(cx, cy).scale(1, -1) })
```

Coordinates move; text, nodes and stroke widths keep their size and
stay upright. `picture({ canvas })` transforms the finished drawing
instead, text and strokes included.
