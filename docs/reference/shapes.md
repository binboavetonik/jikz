# Reference: shapes

What a node can look like. A picture knows the shapes of the set it is
given — `picture({ shapes: allShapes })` — and a node names one:

```ts
pic.node('A', { shape: 'star', text: 'new', shapeOptions: { points: 7 } })
```

`basicShapes` has the first four below and is in `jikz`;
`complexShapes`, the rest, and `allShapes`, all of them, are in
`jikz/shapes`. So is a factory for each of the rest, for a shape that
is no node: `pic.draw(star({ center: p, width: 80, points: 5 }))`. They are drawn, each round its own name, in
[shape-gallery](../../examples/shape-gallery.ts).

## Size

Without `width` and `height` a shape is as large as its text needs to
fit inside, `innerSep` (4) included, and no smaller than 20 — or
`minWidth`, `minHeight`. An ellipse is therefore √2 times as wide and as
high as the text's box, a triangle a good deal larger. Give one side and
the other follows from it and the text.

A `width` or `height` you give is the outer size, exactly, whether the
text fits or not. It is always the size of the shape itself: before
`rotate` turns it, and without the parts that stick out of its body, the
pointer of a callout and the arrows of an arrow box. `node.extent` is
the size of the box a turned node takes up, `node.bounds` the box round
everything drawn.

Shapes with fixed proportions — the circle, the regular polygon and the
star; the semicircle, the circular sector, the magnifying glass and the
magnetic tape — take the larger side, or the largest size that fits.

## Anchors

Every shape has `center`, `north`, `north east`, … and takes a number
for the border in that direction, `0` to the right and `90` down. A
compass point is where the border is in that direction from the centre,
as in TikZ. On shapes that are boxes at heart — rectangles, tapes,
callouts and the like — `north east` is the corner.

Edges end on the border that is drawn, and labels may sit at any anchor:
`labels: [{ at: 'apex', text: 'A' }]`.

The centre is the middle of the box. Text goes where the shape has room
for it, in a triangle below the centre: that is `node.textCenter`.

`outerSep` moves the anchors off the border, the same distance from
every side; at a corner to where the sides would then meet.

## The shapes

All angles are in degrees on the screen, clockwise, in a `frame: 'math'`
picture too: they describe the node, which keeps its size and stays
upright. Lengths are in px.

**Turn** marks the shapes that take `borderRotate`, TikZ's `shape border
rotate`: it turns the border and leaves the text upright, where `rotate`
turns both. The triangle and the dart point up and the cylinder stands,
where TikZ's point to the right: `borderRotate: 90` gives TikZ's.

| shape | `shapeOptions`, with defaults | its own anchors | turn |
|---|---|---|---|
| `rectangle`, `circle`, `ellipse` | | | |
| `diamond` | `aspect`: width over height when it is sized by its text. Default: the text's, from 1 to 2 | `north east`, …: the middles of the sides | |
| `trapezium` | `leftAngle` 60, `rightAngle` 60: the inside angles at the bottom | `top left corner`, …, `left side`, `top side`, … | ✓ |
| `parallelogram` | `slant` 15: degrees the sides lean to the right | as the trapezium's | ✓ |
| `regular polygon` | `sides` 6 | `corner 1`, …, `side 1`, … | ✓ |
| `star` | `points` 5, `pointRatio` 1.5: how many times as far out the points are as the notches | `outer point 1`, …, `inner point 1`, … | ✓ |
| `starburst` | `points` 10, `pointRatio` 1.5, `randomness` 0 (to 1), `seed` 100 | as the star's | ✓ |
| `isosceles triangle` | `apexAngle` 60, unless width and height are both given | `apex`, `left corner`, `right corner`, `left side`, `right side`, `lower side` | ✓ |
| `kite` | `vertexPosition` 0.35: how far down it is widest | `upper vertex`, `left vertex`, …, `upper left side`, … | ✓ |
| `dart` | `tailIndent` 0.3: share of its length | `tip`, `left tail`, `right tail`, `tail center`, `left side`, `right side` | ✓ |
| `semicircle` | | `apex`, `arc start` (right), `arc end`, `chord center` | ✓ |
| `circular sector` | `startAngle` −60, `endAngle` 60 | `sector center`, `arc start`, `arc center`, `arc end` | |
| `cylinder` | `aspect` 0.25: height over width of its round ends | `top`, `bottom` | ✓ |
| `single arrow` | `tipAngle` 90, `headExtend` 10, `headIndent` 0 | `tip`, `tail`, and clockwise `after tail`, `before head`, `before tip`, `after tip`, `after head`, `before tail` | ✓ |
| `double arrow` | as the single arrow's | `tip 1` (right), `tip 2`, `before head 1`, … | ✓ |
| `signal` | `to` `'east'`, `from` `'nowhere'`: the sides that point out and in, one or a list; `pointerAngle` 90 | | |
| `tape` | `bendTop`, `bendBottom` `'in and out'`, or `'out and in'`, `'none'`; `bendHeight` 8 | | |
| `magnetic tape` | `tail` 0.15: thickness as a share of the radius; `tailExtend` 0 | `tail east`, `tail north east`, `tail south east` | |
| `cloud` | `puffs` 10, `puffArc` 135 | `puff 1`, … | |
| `rounded rectangle` | `cornerRadius`: round ends unless given. To round the corners of any shape use the style `roundedCorners` | | |
| `chamfered rectangle` | `chamferSize` 8 | `before north east`, `after north east`, … | |
| `cross out`, `strike out` | | | |
| `forbidden sign` | `slashAngle` 45, to the lower right: TikZ's `correct forbidden sign` | | |
| `magnifying glass` | `handleAngle` 45, `handleLength` 0.7 and `handleWidth` 0.15 in radii | `lens center`, `handle` | |
| `rectangle callout`, `ellipse callout` | `pointer`, `pointerAngle` 90, `pointerLength` 20, `pointerWidth` 15 | `pointer` | |
| `cloud callout` | `pointer`, `pointerAngle` 135, `pointerLength` 30, `bubbleCount` 3, and the cloud's | `pointer`, `puff 1`, … | |
| `arrow box` | `arrows`: `{ east: 30, south: 20 }`, default 20 on every side; `shaftWidth` 5, `tipAngle` 90, `headExtend` 5, `headIndent` 0 | `north arrow tip`, … | |
| `circle split` | | `text`, `lower` | |
| `rectangle split` | `parts` 2, `horizontal` false | `one`, `two`, … | |

Corners, points and puffs are numbered from the top counter-clockwise,
as in TikZ. The split shapes draw their lines, but a node has one text:
parts with a text each are to come, and these two will change with them.

## Callouts

A callout is the size of its bubble, and its pointer sticks out.
`pointer` is what it points at, a place or, in a picture, a name:

```ts
pic.node('A', { at: point(40, 100), shape: 'circle', text: 'A' })
pic.node('C', {
  at: point(140, 40), shape: 'ellipse callout', text: 'look here',
  shapeOptions: { pointer: 'A' },          // up to A's border; or 'A.north'
})
```

Without it the callout points `pointerLength` px beyond its bubble in
the direction `pointerAngle`.

## Your own

A shape with straight sides needs its corners:

```ts
import { AnchoredPolygon, defineShape, point } from '@ozan.e/jikz'

class House extends AnchoredPolygon {
  readonly type = 'house'
  get vertices() {
    const { x, y } = this.center
    const hw = this.width / 2, hh = this.height / 2
    return [
      point(x - hw, y + hh), point(x - hw, y), point(x, y - hh),
      point(x + hw, y), point(x + hw, y + hh),
    ]
  }
}

const house = defineShape('house', (o) => new House(o), {
  fit: ({ width, height }) => ({ width: 2 * width, height: 2 * height }),
})
```

`fit` says how large it has to be to hold a box of text; without it the
shape is made the size of that box. `customAnchor(name)` adds anchors.

Any other outline is a path, drawn about the origin by a subclass of
`OutlineShape`. Anchors, hit-testing, bounds, copies and SVG follow from
the drawing:

```ts
import { OutlineShape, path, point } from '@ozan.e/jikz'

class Drop extends OutlineShape {
  readonly type = 'drop'
  protected draw(w: number, h: number) {
    const r = w / 2
    return {
      outline: path().moveTo(point(0, -h / 2)).lineTo(point(r, h / 2 - r))
        .arcTo(r, r, 0, false, true, point(-r, h / 2 - r)).close(),
      text: point(0, h / 2 - r),
      anchors: { tip: point(0, -h / 2) },
    }
  }
}
```

A shape that has options of its own reads them from `this.options`:
`class Drop extends OutlineShape<DropOptions>`, with
`interface DropOptions extends ShapeOptions`.
