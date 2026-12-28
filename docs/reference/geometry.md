# Reference: geometry

Everything in `src/geometry` is **inert data** — geometry objects
describe shapes; painting happens when you hand them to a verb
(`pic.draw`, `r.renderCircle`, …). Every geometry type is renderable;
types without a dedicated render path fall back to their outline via
`toSVGPath()`.

Full API details: <a href="../api/index.html" target="_blank">generated API reference</a> (`npm run docs:api`).

## Lines

| factory | purpose |
|---|---|
| `line(a, b)` | segment between two points |
| `lineFromAngle(p, deg, len)` | ray from `p` at screen-convention angle |
| `horizontalLine(y, x0, x1)` / `verticalLine(x, y0, y1)` | axis-aligned shortcuts |

## What they share

A word means one thing, whichever class has it:

| member | |
|---|---|
| `kind` | what it is: `'circle'`, `'line'`, `'path'`, a shape's own name |
| `contains(p, epsilon?)` | `p` is inside, or on the border; on a line, between its ends |
| `passesThrough(p, epsilon?)` | `p` is on the line itself: on the border of a figure, anywhere along a straight line |
| `pointAt(t)` | a share of the way along, 0 to 1, on lines, arcs and paths |
| `pointAtAngle(deg)`, `pointAtFraction(tx, ty)` | on a circle or an ellipse, in a rectangle |
| `bounds` | `[minX, minY, maxX, maxY]` |
| `translate(dx, dy)`, `rotate(deg, about?)` | a changed copy |
| `scale(factor, about?)`, `scale(sx, sy, about?)` | a changed copy; circles and conics take only the first |

Without `about` a figure turns and grows about its own middle; a path
and a plot, which have none, about the origin.

## Circles

| factory | purpose |
|---|---|
| `circle(c, r)` | center + radius |
| `circleFromCenterAndPoint(c, p)` | radius = `c.distanceTo(p)` |
| `circleFromDiameter(a, b)` | `ab` as diameter |
| `circleThrough(a, b, c)` | unique circle through 3 points (`null` if collinear) |
| `circleEnclosing2(a, b)` / `circleEnclosing3(a, b, c)` | minimal enclosing circle |

Properties: `center`, `radius`, `diameter`, `circumference`, `area`,
`foci` (both coincide); methods `pointAtAngle(deg)`, `contains(p)`.

## Arcs

| factory | purpose |
|---|---|
| `arc(c, r, fromDeg, toDeg)` | center, radius and angles — TikZ `arc (from:to:r)` |
| `arcThrough(a, b, c)` | arc from `a` through `b` to `c` (`null` if collinear) |
| `arcFromBulge(a, b, bulge)` | `bulge` = tan(sweep/4); positive turns clockwise on screen (`null` for 0) |
| `arcFromRadius(a, b, r, { largeArc, clockwise })` | SVG's endpoint form, the smaller arc and clockwise unless told otherwise (`null` if `r` is too small) |

The angles are taken as written: they say which way the arc turns and
how far, and may run past 360°. Properties: `startAngle`, `endAngle`,
`delta` (signed sweep), `sweep` (`|delta|`), `clockwise` (as seen on
screen), `isFullCircle`, `length`, `start`, `end`, `midpoint`, `circle`,
`bounds`; methods `pointAt(t)`, `angleAt(t)`, `parameterOfAngle(deg)`,
`passesThrough(p)`, `closestPoint(p)`, `reverse()`, `split(t)`,
`subArc(t1, t2)`.

## Rectangles

| factory | purpose |
|---|---|
| `rect(x, y, w, h)` | top-left + size |
| `rectFromCenter(c, w, h)` | centered |
| `rectFromCorners(a, b)` | any two opposite corners |
| `square(c, size)` | centered square |
| `rectFit(points)` | tight bbox around points (TikZ `fit` — see tutorial 7) |
| `rectFromBounds([x0, y0, x1, y1])` | from a bounds tuple |

## Polygons & triangles

`polygon(points)`, `regularPolygon(c, radius, sides, startAngle = -90)`,
`pentagon(c, radius)`, `hexagon(c, radius)`. A star is a
[shape](./shapes.md): `star({ center, width, points, pointRatio })`,
from `jikz/shapes`.

Triangles: `triangle(a, b, c)`, `rightTriangle(corner, legX, legY)`,
`isoscelesTriangle(baseMiddle, width, height)` and
`equilateralTriangle(c, radius)`, with the centers `centroid`,
`circumcenter`, `incenter` and `orthocenter` that the
[triangle-centers example](../../examples/triangle-centers.ts) marks.

## Conics

`ellipse(c, rx, ry, rotation)` — with `foci`, `pointAtAngle(deg)`,
`focalDistance`.
`parabola(vertex, focalLength)`, `hyperbola(c, a, b)`. The
[earth-orbit example](../../examples/earth-orbit.ts) sits the Sun on
`orbit.foci[1]`.

## Plots

`plot(fn, { domain, xScale, yScale, xOffset, yOffset })` — sampled
cartesian; `plotSin`, `plotCos`, `plotRose(petals, r, center)` —
polar. **Note**: y is not flipped (screen space); pass `(x) => -f(x)`
for math-convention plots. See
[`examples/riemann.ts`](../../examples/riemann.ts).

## Intersections

| function | computes |
|---|---|
| `intersect(a, b)` | any two outlines: shapes, paths, plots, edges, node borders |
| `intersectLineLine` / `intersectSegmentSegment` | line ∩ line |
| `intersectLineCircle` / `intersectSegmentCircle` | line ∩ circle |
| `intersectCircleCircle` | circle ∩ circle |
| `intersectLineArc` / `intersectSegmentArc` / `intersectArcArc` | arc variants |
| `intersectLineRect` | line ∩ rectangle |

All return `{ points, coincident }`; `points` is empty when the two do not
meet, and `coincident` says that they run along each other somewhere, in
which case the points are where the shared stretches begin and end.

`intersect()` is TikZ's `name intersections`, for curves too:

```ts
const wave = path().moveTo(point(0, 50)).curveTo(point(40, 130), point(60, -30), point(100, 50))
const [first, second] = intersect(wave, ellipse(point(50, 50), 30, 15)).points
const onBorder = intersect(pic.getNode('a')!, wave).points
```

The points come in order along the first of the two (TikZ `sort by`),
except between two lines, circles or arcs. A touch counts, once. A
`line()` goes on past its ends; `{ segmentMode: true }` keeps it between
them. In a `frame: 'math'` picture a node's outline is in screen px, not
in the units of the picture.

Demoed by
[`examples/intersections.ts`](../../examples/intersections.ts) and
[perp-bisectors](../../examples/perp-bisectors.ts).

## Complex shapes (node shapes)

The 33 entries of `allShapes` — `cylinder`, `diamond`, `star`, `cloud`,
callouts, arrows, … — are node shapes
(`picture({ shapes: allShapes }).node('x', { shape: 'cylinder' })`). Their
options, sizes and anchors are in [shapes](./shapes.md), as is how to
make your own.

## Rotated

`Rotated` wraps any shape with a rotation — `node({ rotate: 45 })`
uses it internally; anchors rotate with the shape, numeric anchors
stay screen-absolute.
