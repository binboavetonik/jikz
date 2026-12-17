# Writing an extension

An extension is a module that exports values. Nothing registers itself,
so importing one changes no picture that does not use it. The library's
own — circuits, gates, angles, turtle — are written with what is on this
page and nothing else; `spy` alone looks inside a picture.

There are five ways in. Most extensions need one or two.

## Shapes, as a set with builders

A domain symbol is a shape. Export the kinds as a set, and a builder for
each that returns options for `pic.node()`:

```ts
import {
  defineShape, path, picture, point, PortedShape,
  type BuilderOptions, type BuiltNode, type PointLike, type ShapeOptions, type ShapeSet,
} from '@ozan.e/jikz'

export class Valve extends PortedShape {
  readonly kind = 'valve'

  protected portTable() {
    const { center: c, width: w } = this
    return { in: point(c.x - w / 2, c.y), out: point(c.x + w / 2, c.y) }
  }

  toSVGPath() {
    const { center: { x, y }, width: w, height: h } = this
    return path()
      .moveTo(point(x - w / 2, y - h / 2)).lineTo(point(x + w / 2, y + h / 2))
      .lineTo(point(x + w / 2, y - h / 2)).lineTo(point(x - w / 2, y + h / 2)).close()
      .toSVGPath()
  }

  protected recreate(center: PointLike, width: number, height: number) {
    return new Valve(center, width, height)
  }
}

export const valveShapes = {
  valve: defineShape('valve', (o: ShapeOptions) => new Valve(o.center ?? point(0, 0), o.width ?? 40, o.height ?? 20), {
    textAutoSize: false,
  }),
} as const satisfies ShapeSet

export const valves = {
  valve: (options: BuilderOptions = {}): BuiltNode => ({ ...options, shape: valveShapes.valve }),
}

picture()
  .node('V1', valves.valve({ at: point(60, 40), style: 'thick' }))
  .node('V2', valves.valve({ rightOf: 'V1', distance: 40 }))
  .edge('V1.out', 'V2.in')
```

- `BuilderOptions` is everything a node takes but its shape: place, text,
  labels, style. `BuiltNode` goes into a picture over any set.
- `PortedShape` is for symbols with connection points. The names in
  `portTable()` are anchors, so `'V1.out'` is an end of an edge.
- A shape whose text is inside it is an `AnchoredPolygon` or an
  `OutlineShape`, with a `fit` — see [Shapes](../reference/shapes.md#your-own).

## Plain values

What is one outline needs no shape. Return a `Path`, or points, and let
the caller draw it: `turtle()` and `lsystem()` do, and so do the
projections. A path works in every verb, at any depth of scopes, with
markings and decorations. Any other object with an outline is as good:

```ts
import { picture } from '@ozan.e/jikz'

const chevron = { bounds: [0, 0, 20, 10] as const, toSVGPath: () => 'M 0 0 L 20 5 L 0 10' }
picture().draw(chevron)
```

## Objects that paint themselves

More than one outline in one style — a wedge that is filled, an arc that
is stroked and a label — is a `Paintable`. It gets the resolved style and
a renderer, and draws its parts with it:

```ts
import {
  circle, picture, point,
  type Bounds, type Frame, type PaintContext, type Paintable, type Point, type PointLike,
} from '@ozan.e/jikz'

export class Terminal implements Paintable {
  readonly at: Point

  constructor(at: PointLike, readonly label: string) {
    this.at = point(at.x, at.y)
  }

  get bounds(): Bounds {
    const { x, y } = this.at
    return [x - 8, y - 8, x + 8, y + 24]
  }

  paint({ renderer, style }: PaintContext) {
    renderer.render(circle(this.at, 8), { style })
    renderer.render(circle(this.at, 3), { style: { ...style, fill: style.stroke } })
    renderer.renderText(this.label, this.at.add(point(0, 18)), {
      style: { fill: style.stroke },
    })
  }

  /** For pictures with `frame: 'math'`, a scale or a transform. */
  mapFrame(frame: Frame) {
    return new Terminal(frame.point(this.at), this.label)
  }
}

picture({ frame: 'math' }).draw(new Terminal(point(1, 2), 'A'), { style: 'blue' })
```

`render()` draws with the style it is given and no other, so hand it the
one you got, or some of it. `mapFrame()` carries the object from the
coordinates of the picture to px; without it, what is drawn is in px.

## Functions of a picture

Take the picture only when names have to be looked up in it, and then use
the verbs everyone has. Type it `ItemContainer`, so that scopes do too:

```ts
import { line, picture, point, screen, type ItemContainer, type ShapeSet } from '@ozan.e/jikz'

export function dimension<S extends ShapeSet>(pic: ItemContainer<S>, a: string, b: string, off = 20) {
  const down = point(0, off)
  const [from, to] = [pic.point(a).add(down), pic.point(b).add(down)]
  pic.draw(screen(line(from, to)), {
    style: { arrowStart: 'bar', arrowEnd: 'bar' },
    label: `${Math.round(from.distanceTo(to))}`,
  })
}

const pic = picture().node('A', { at: point(40, 40) }).node('B', { at: point(160, 40) })
dimension(pic, 'A.south', 'B.south')
```

`pic.point()` gives px, and `screen()` says that what it draws is in px.
`pic.resolve()` gives the coordinates of the picture, to draw as they are.

What such a function has to remember for a whole picture, a count for
one, goes by its `root`, which is the same for the picture and every
scope in it:

```ts
const figures = new WeakMap<object, number>()

export function numbered(pic: ItemContainer, at: PointLike) {
  const n = (figures.get(pic.root) ?? 0) + 1
  figures.set(pic.root, n)
  return pic.text(at, `Figure ${n}`)
}
```

Text you lay out yourself is measured with `measureLabel(text, { fontSize })`,
which counts `$…$` formulas as the picture will set them. A warning goes
through `warn(message)`, so that it ends up where the user sends jikz's
own (`setWarningHandler`).

An extension of size is a package of its own, with jikz as a peer
dependency, so that it draws with the user's jikz and not a copy. The
charts are one: `@ozan.e/jikz-dataviz`, in `packages/dataviz` of the
repository, uses nothing but what jikz exports.

## Another backend

A picture draws through a `PictureRenderer`, and `SVGRenderer` is one.
Four methods make another: `renderNode`, `renderEdge`, `render` and
`renderText`. Hand it to `pic.renderWith()`. `beginGroup` and `endGroup`
are for scopes with a clip, an opacity or a canvas transform. Styles come
resolved, and a `Paintable` is drawn by calling its
`paint({ renderer, style, options })`.
