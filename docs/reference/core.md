# Reference: core

<!-- snippets assume: const t: Transform; const other: Transform -->

The value layer everything stands on. Full API: <a href="../api/index.html" target="_blank">generated reference</a> (`npm run docs:api`).

## Point

Immutable 2D point + the calc operators:

```ts
point(40, 130)
polar(-35, 190)        // screen-convention polar
origin                 // point(0, 0)
```

| method | TikZ calc |
|---|---|
| `a.toward(b, t)` | `(a)!t!(b)` |
| `a.towardByDistance(b, d)` | `(a)!d!(b)` |
| `a.midpoint(b)` | `(a)!0.5!(b)` |
| `a.withYOf(b)` / `a.withXOf(b)` | `(a \|- b)` / `(a -\| b)`: `a`, with the y or the x of `b` |
| `a.add(p)` | `(a)+(p)` |
| `a.distanceTo(b)` | veclen |
| `a.angleTo(b)` | direction a→b, screen-convention degrees |

`PointLike` is anything with an `x` and a `y` — accepted everywhere a
point is.

## Transform

Affine matrix (`a b c d e f`) with composition:

```ts
Transform.translation(160, 100)
Transform.scaling(2)
t.compose(other)
```

Passed to `picture({ transform })` or a scope's `transform`, it moves
the coordinates inside; as `canvas` it maps the finished drawing,
strokes and markers included. See
[Coordinate system](../concepts/coordinate-system.md#the-escape-hatch).

## Colours

xcolor's expressions, evaluated to hex:

```ts
color('blue!30')            // 30% blue over white
color('steelblue!50!black')
mix('#2563eb', 'white', 0.3)

// names of your own, known to this function alone:
const ink = definePalette({ brand: '#2563eb', soft: 'brand!20' })
ink('soft')
```

A colour is `#hex`, `rgb()`, `hsl()`, a `registerColor()` name, one of
xcolor's 19 names, or a CSS name, looked up in that order. Nine names
are in both lists with different values — `green`, `lime`, `orange`,
`purple`, `violet`, `brown`, `pink`, `darkgray`, `lightgray` — and
`color()` gives xcolor's: `color('green')` is `#00ff00`, CSS's `green`
is `#008000`. A colour with transparency throws; use `fillOpacity` or
`strokeOpacity`.

## Anchors

`AnchorSpec` — the union every anchor-accepting API takes:
`'north' | 'north east' | … | 'ne' | number` (numeric = degrees,
screen convention). `anchorOnRect` is the fallback resolver; unknown
names throw `AnchorError` listing the valid ones.
