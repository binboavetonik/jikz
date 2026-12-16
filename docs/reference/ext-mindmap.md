# Reference: ext/mindmap

Mind maps — jikz's `\usetikzlibrary{mindmap}`. Full API:
<a href="../api/index.html" target="_blank">generated reference</a>.

```ts
import { mindmap, connectionBar } from '@ozan.e/jikz/mindmap'

mindmap(pic, {
  text: 'Root', color: '#dc2626',
  children: [{ text: 'A', color: '#2563eb', children: [{ text: 'A1' }, { text: 'A2' }] }, { text: 'B' }],
}, { at: point(300, 260), scale: 0.5, name: 'map' })

pic.edge('map-1-1', 'map-2', { style: { dash: 'dashed' } })   // from A1 to B
```

| TikZ | jikz |
|---|---|
| `concept` (`circle, fill=concept color, draw=concept color`) | the `concept` shape in `conceptShapes`; `mindmap()` sizes it by level |
| `root concept`, `level 1 concept` … `level 4 concept` (size, level distance, sibling angle, text width, font) | `CONCEPT_LEVELS`, overridable with `levels`; `scale` multiplies every length |
| `concept color=<c>` | `color` on a concept spec; children inherit, or a 30% tint when the parent is not the root |
| `circle connection bar`, `concept color` switch | `connectionBar(a, b, { from, to })` — a `Path` and the gradient to fill it |
| `grow cyclic`, `clockwise from` | `grow` (direction of the root's first child, 90 is down the page); the root's children spread evenly, deeper levels fan at the sibling angle |
| `\node (map) … child` named `map-1`, `map-1-2` | the same names, from `name` |

The bars lie under the concepts. Like a layout's, the sizes are px and
the directions those of the page, in a `frame: 'math'` picture too.

## Names

Concepts are named by their place, as the nodes of a
[tree](./layout.md) are: with `name: 'map'` the root is `map`, its
children `map-1`, `map-2`, …, and the first child of the second
`map-2-1`. A text is never a name, so it may occur twice. A concept can
have a `name` of its own, and what is under it is called after that.
Without any, concepts are drawn but cannot be addressed.

`mindmap()` returns the names, each concept's followed by those of what
is under it: `['map', 'map-1', 'map-1-1', 'map-1-2', 'map-2']`.

Demo: [`examples/mindmap.ts`](../../examples/mindmap.ts).
