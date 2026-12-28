# Reference: node

<!-- snippets assume: const a: import('@ozan.e/jikz').Node -->

The `Node` — jikz's TikZ `\node`: a named, anchored, optionally
text-bearing shape. Full API details: <a href="../api/index.html" target="_blank">generated API</a>
(`npm run docs:api`).

## NodeOptions

| key | type | purpose |
|---|---|---|
| `at` | `PointLike` | placement (the node's `center` unless `anchor` redirects it) |
| `shape` | `ShapeSpec` | a shape kind (`allShapes.star`, your own `defineShape(...)`) or a `Shape` instance. Through `pic.node`, also any name in the picture's shape set |
| `shapeOptions` | the shape's | its own options: `points`, `sides`, a circuit's `variant` — see [shapes](./shapes.md) |
| `width` / `height` | `number` | the exact outer size; left out, the shape grows until its text fits inside |
| `minWidth` / `minHeight` | `number` | the least size (TikZ `minimum width`). Default 20 where no size is given |
| `innerSep` / `outerSep` | `number` | space from the text to the border, 4 / from the border to the anchors, 0 (TikZ `inner/outer sep`) |
| `text` | `string` | node content; `$...$` goes through KaTeX |
| `math` | `boolean` | the whole `text` is a formula, `$`s or not |
| `mathRenderer` | `MathRenderer` | what its formulas are sized for; default the picture's, else the [page's](./text.md) |
| `labels` | `Label[]` | TikZ `label=<angle>:<text>` — see below |
| `style` / `textStyle` / `className` / `id` / `animate` | `RenderOptions` | paint, in the same bag (through `pic.node`) |
| `rightOf` / `leftOf` / `above` / `below` / `aboveLeft` / … + `distance` | `PlacementOptions` | TikZ `right=of A` (through `pic.node`) |
| `labelDistance` | `number` | default gap for all labels (TikZ `label distance`) |
| `rotate` | `number` | degrees; the anchor compass rotates with the shape |
| `textWidth` / `align` | `number` / `'left' \| 'center' \| 'right'` | wrap width (TikZ `text width`) and block alignment |
| `textStyle` | `TextStyle` | font and colour of the node's text — used for measuring too |
| `pins` | `Pin[]` | TikZ `pin=`: a label with a line to the border; `edge` styles the line |
| `alias` | `string \| string[]` | extra names (through `pic.node`) |
| `anchor` | `AnchorSpec` | place the node *by* this anchor (TikZ `at + anchor=`) |

`node(opts)` makes one without a picture.

## Labels

```ts
labels: [
  { text: '$\\alpha$', at: 'north' },
  { text: 'rim', at: 'south east', style: { fontSize: 9 } },
  { text: 'far', at: 'east', distance: 18 },
]
```

- `at`: named anchor, alias (`'ne'`), one of the shape's own
  (`'corner 2'`), or numeric angle (screen convention, 270 = north).
- `distance`: **border-to-border gap** — outer sep included, font size
  accounted for; diagonally, to the near corner of the text. Default:
  the node's `labelDistance`.
- `math: true`: the whole text is a formula, as if in `$...$`. Nodes
  take it too.
- `style`: a `TextStyle` — `fill`, `fontSize`, `fontFamily`, `fontWeight`.
- The same `Label` type [rides edges](../tutorials/04-edges-and-routing.md#labels-on-edges)
  (`pos`, `swap`) and draw verbs.

## Anchors

`node.anchor(spec)` resolves `'north'` … `'south west'`, aliases
(`'ne'`), and numeric angles (`45`, `270`: the border in that direction
from the centre) to boundary points. Also:
the shape's own names (`'apex'`, `'tip'`, see [shapes](./shapes.md)),
`width` and `height` before any `rotate`, `extent` after it, `bounds`
(including the pointers of callouts), `center`, `textCenter`,
`contains(p)`.

## Positioning

TikZ's `positioning` library, where `distance` is the gap between the
borders:

```ts
pic.node('B', { rightOf: 'A', distance: 40, text: 'B' })   // [right=40 of A]
const b = a.rightOf(40, { text: 'B' })                     // the same, node to node
```

`leftOf`, `above` and `below` are there too, in both forms, and
`aboveLeft`, `aboveRight`, `belowLeft` and `belowRight` in a picture.
For rows, grids and trees there are the [layouts](./layout.md).

## Examples

- [anchors](../../examples/anchors.ts) — the compass on one node
- [node-labels](../../examples/node-labels.ts) — distance semantics
- [node-auto-size](../../examples/node-auto-size.ts) — text-fitted sizing
