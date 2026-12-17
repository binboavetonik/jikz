# What jikz supports, and how it lines up with TikZ

jikz is not a TikZ interpreter. It is a TypeScript library built on
TikZ's *model* — nodes with anchors, paths as statements, one option
list per statement, styles that cascade by kind — rendered as SVG with
screen coordinates. This page is the honest inventory: what carries
over one-to-one, what carries over with a different spelling, what is
partial, and what is not there. For the spelling itself, see the
[TikZ → jikz mapping](./tikz-mapping.md); for what jikz does otherwise
on purpose, [where jikz differs](./differences.md).

Legend: ✅ supported · 🟡 partial (note says what is missing) ·
❌ not supported (with where it sits on the roadmap, if anywhere).

## Coordinates and calc

| TikZ | jikz | |
|---|---|---|
| `(x,y)` canvas coordinates | `point(x, y)` — px, y down | ✅ |
| `(θ:r)` polar | `polar(θ, r)` — in a `frame: 'math'` picture exactly TikZ's; in the default screen frame θ is clockwise | ✅ |
| `(A)`, `(A.north)`, `(A.30)` | `'A'`, `'A.north'`, `'A.30'` — numeric anchors follow the picture's frame (`A.90` is the top in `frame: 'math'`) | ✅ |
| `($(A)!0.5!(B)$)`, `!2cm!`, `!(P)!` projection | `A.toward(B, 0.5)`, `A.towardByDistance(B, 20)`, `P.project(A, B)` | ✅ |
| `!θ:` rotation modifier | `p.rotateAround(c, θ)` | ✅ |
| `(A \|- B)`, `(A -\| B)` | `A.withYOf(B)`, `A.withXOf(B)` | ✅ |
| `++(dx,dy)` relative | `rel(dx, dy)` as the point of any pen verb; `+(dx,dy)` (no pen move) is `pen.position.add(…)` | ✅ |
| `\coordinate (P) at …` | `pic.coordinate('P', p)`; mid-path `pen.coordinate('P')` | ✅ |
| `xyz`, `canvas polar`, `node cs`, `intersection cs`, `tangent cs` | intersections via `intersect*()` functions; the rest have no analogue | 🟡 |
| lengths `1cm`, `10pt`, `2em` | `cm(1)`, `pt(10)`, `em(2, fontSize)`, `length('3mm')`; `picture({ unit: cm(1) })` for coordinates | ✅ |
| colours `blue!30!white` | `color('blue!30!white')`, `mix(a, b, t)`, `definePalette`, `registerColor`, the 19 xcolor names, then the CSS ones | ✅ |
| y up, counter-clockwise, `A.90` = top | `picture({ frame: 'math' })`, 1 unit = 1 cm unless `unit` says otherwise — mapped at insertion; geometry stays screen space, `resolve()` reads back in the frame | ✅ |

## Paths and the pen

| TikZ | jikz | |
|---|---|---|
| `\draw`, `\fill`, `\filldraw`, `\path`, `\shade` | `pic.draw/fill/filldraw/path/shade(shape)` | ✅ |
| `(a) -- (b)`, `-\|`, `\|-`, `-- cycle` | `pen.lineTo`, `hvTo`, `vhTo`, `close()`; from border to border between nodes | ✅ |
| `.. controls (c) and (d) ..` | `pen.curveTo(c, d, end)` (`quadraticTo`, `smoothCurveTo` too) | ✅ |
| `to[out=, in=, bend left=, looseness=]` | `pen.to(p, { out, in, bend, looseness })`; `Path.to` the same | ✅ |
| `node[…]{x}` on a path | `pen.label('x', { at })`, `{ pos, swap \| at, sloped }` for text; `pen.node('n', { pos, shape, … })` for a real named node | ✅ |
| `coordinate (P)` on a path | `pen.coordinate('P')` | ✅ |
| `[opts]` mid-path | `pen.push({ style })` | ✅ |
| `rectangle`, `circle`, `ellipse`, `arc[start angle, end angle, radius]`, `grid`, `parabola`, `sin`, `cos` | `pen.rectangle()`, `.circle()`, `.ellipse()`, `.arc({ start, end, radius })`, `.grid()`, `.parabola()`, `.sin()`, `.cos()` | ✅ |
| `plot` | `plot()`, `plotParametric()`, `plotPolar()`, `plotFromPoints()` with `marks`; `smooth`, `smooth cycle`, `tension` are `smoothPath(plot, { tension })` | ✅ as shapes |
| `svg "…"` | `pathFromSVG(d)` | ✅ |
| `pic`, `let`, `foreach` | a pic is a value you hand to a verb (`angle(A, B, C)`); JS loops; `let` is a variable | ✅ by construction |
| `edge` from a path | `pic.edge(a, b, …)` as its own statement | ✅ |

## Nodes

| TikZ | jikz | |
|---|---|---|
| `\node[shape, draw, fill] (A) at (p) {text}` | `pic.node('A', { at, shape, text, style })` — one option bag | ✅ |
| `\usetikzlibrary{shapes.*}` | `picture({ shapes: allShapes })` — [33 shapes](../reference/shapes.md) with TikZ's anchors; not `diamond split`, `ellipse split`, `circle solidus` | 🟡 |
| `shape border rotate` | `shapeOptions: { borderRotate }` | ✅ |
| `callout absolute pointer=(A.north)` | `shapeOptions: { pointer: 'A.north' }`, or `'A'` up to its border | ✅ |
| `minimum width/height/size`, `inner sep`, `outer sep` | `minWidth`, `minHeight`, `innerSep`, `outerSep` | ✅ |
| auto-size to text | omit `width`/`height`: the text fits inside whatever the shape | ✅ |
| `anchor=`, `at=` | `anchor`, `at` | ✅ |
| `rotate=` | `rotate` | ✅ |
| `transform shape` | a scope's `transform` moves nodes and leaves their size and angle, as TikZ; `canvas` turns and scales them with everything else; a node's own `rotate` always turns it; `rotateText: false` keeps its text level | 🟡 |
| `label=<angle>:<text>`, `label distance`, `every label` | `labels: [{ text, at, distance, style }]`, `labelDistance`, `every.text` | ✅ |
| `pin=` (label with a connecting line) | `pins: [{ text, at, edge }]` | ✅ |
| `text width`, `align`, `\\` line breaks | `textWidth` (wraps), `align`, `\n` | ✅ |
| `font=`, `text=` | `textStyle: { fontSize, fontFamily, fontWeight, fill }` | ✅ |
| `alias` | `alias: 'x'` or a list | ✅ |
| `name prefix` | — | ❌ |
| multipart nodes (`\nodepart`) | the `rectangle split` and `circle split` shapes; one text | 🟡 |
| `right=of A`, `node distance` (positioning) | `pic.node('B', { rightOf: 'A', distance: 40 })` and the seven other directions | ✅ |
| `fit=(a)(b)` | `rectFit(points)` | 🟡 takes points, not nodes |

## Edges and `to`

| TikZ | jikz | |
|---|---|---|
| `\draw (A) -- (B)` (border to border) | `pic.edge('A', 'B')` — no tip by default, as TikZ | ✅ |
| `\draw[->]`, `<-`, `<->` | `arrowEnd: '->'` / `'<-'` / `'<->'`, or `'stealth'`, `'latex'`, `'to'`, `'\|'`, `'\|\|'`, `'*'`, `'o'`, `'square'`, `'diamond'`, `'roundCap'`; on an edge or in any style | ✅ 10 tips, PGF's sizes |
| `{Stealth[length=3mm, open]}`, `>>` | `arrowEnd: { tip: 'stealth', length: 12, open: true }`, `['stealth', 'stealth']`; `width`, `scale`, `fill`, `color`, `reversed`, `sep` | ✅ |
| `bend left=`, `out=`/`in=`, `looseness=`, `min distance=` | `bend`, `out`/`in`, `looseness`, `minDistance` | ✅ |
| `(A) -\| (B)`, `(A) \|- (B)` (cut at the borders) | `routing: 'horizontal-vertical'`, `'vertical-horizontal'` | ✅ |
| `loop above` … | `loop: 'above'` | ✅ TikZ's angles and size |
| `node[midway, above]{x}`, `node[auto, swap]` on an edge, several of them | `label: { text, pos, at \| swap, distance, style }`, `labels: [...]` | ✅ |
| `pos=` | `pos`: a share of the length; `pos: { t }` for TikZ's curve parameter | ✅ |
| `sloped` labels | `label: { text, pos, sloped: true }` on edges, pens and draw verbs | ✅ |
| `shorten <`, `shorten >` | `shortenStart`, `shortenEnd` on edges and pen statements | ✅ |
| custom `to path` | `route: (from, to) => Path`; `straightRouter`, `orthogonalRouter()`, `busRouter()` | ✅ |

## Styles and keys

| TikZ | jikz | |
|---|---|---|
| `[thick, dashed, red]` | `style: ['thick', 'dashed', 'red']` or the preset objects from `@ozan.e/jikz/styles` | ✅ |
| `\tikzset{brand/.style={…}}` | `picture({ styles: { brand: {…} } })` per picture, `registerStyle('brand', …)` globally; recipes may name other styles | ✅ |
| `every node`, `every edge`, `every path`, `every label` | `picture({ every: { node, edge, path, text } })`; scopes add their own, and the nearest level wins | ✅ |
| `line width`, `ultra thin` … `ultra thick` | `strokeWidth`, the named presets — TikZ's ratios on a 1px `thin` | ✅ |
| `dashed`, `densely dotted`, `dash pattern=`, `dash phase` | `dash: 'dashed'`, `strokeDasharray`, `strokeDashoffset` — named dashes grow with the line | ✅ |
| `fill opacity`, `draw opacity`, `opacity` | `fillOpacity`, `strokeOpacity`, `opacity` | ✅ |
| `rounded corners=<inset>` | `roundedCorners: inset` on any path | ✅ |
| `double`, `double distance` | `doubleLine: true`, `doubleLine: { gap, innerColor }` | ✅ |
| `pattern=`, `pattern color=` | `fillPattern: fillPatterns['north east lines']`, or `{ pattern, color, scale }` — all 12 tiles | ✅ |
| `shade`, `left color`, `ball color`, `shading angle` | `pic.shade(shape, { leftColor, … })`; `gradient` specs | ✅ |
| `drop shadow` | `dropShadow` | ✅ |
| `\clip` | `style: { clip: shape }` on an item, `clip` on a scope | ✅ |
| `preaction`/`postaction` | `preactions: [style]`, `postactions: [style]` on any item; a postaction inherits the item's style | ✅ |
| `path picture` | `pathPicture: (inside) => …` on a draw verb, clipped, between fill and stroke | ✅ |
| `use as bounding box` | `useAsBoundingBox: true` | ✅ |
| `even odd rule` | `fillRule: 'evenodd'` | ✅ |
| `path fading`, `scope fading` | `style: { fading }`, `scope({ fading })` | ✅ |
| `blend mode` | — | ❌ |
| unknown key | a `JikzError` with code `unknown-name` listing what is known | ✅ |

## Scopes and transformations

| TikZ | jikz | |
|---|---|---|
| `\begin{scope}[style, shift, rotate, scale]` | `pic.scope({ style, every, transform, scale, opacity, clip }, s => …)` — coordinates move, strokes and nodes keep their size | ✅ |
| `transform canvas` | `pic.scope({ canvas }, s => …)`, or `picture({ canvas })` for the whole drawing | ✅ |
| `pgfonlayer`, `on background layer` | `SVGRenderer.defineLayers/onLayer` (renderer level only) | 🟡 |
| `spy` scopes | `spy()`, on the picture or on a scope of it | ✅ |
| `local bounding box` | `pic.contentBounds()` for the whole picture | 🟡 |
| `baseline`, `trim` | `{ fit: true, padding }` | 🟡 |

## Layouts and graph drawing

| TikZ | jikz | |
|---|---|---|
| `chains`, `matrix of nodes`, `trees` (`child {…}`) | `chain()`, `matrix()`, `tree()` builders; `pic.add(result)` puts them in the picture | ✅ |
| graphdrawing `layered layout`, `spring layout`, `simple necklace layout` | `layered()`, `graph().force()`, `graph().circular()` | ✅ |
| `\graph { a -> b }` DSL | builder calls | 🟡 no string DSL |

## Decorations, markings, text along paths

| TikZ | jikz | |
|---|---|---|
| `decorations.pathmorphing`: `snake`, `zigzag`, `saw`, `coil`, `bumps`, `random steps` | `snakePath()`, `zigzagPath()`, … and `decoratePath(path, name)`, with TikZ's options; register your own. Not `bent`, `straight zigzag`; waves are fitted to the path, see [decorations](../reference/path.md) | 🟡 |
| `decorations.pathreplacing` | `brace` is `bracePath()`; not `ticks`, `border`, `waves`, `expanding waves`, `show path construction` | 🟡 |
| `decorations.markings` | `markPath(path, marks)` | ✅ |
| `decorations.text` | `textAlongPath()` | ✅ |
| `decorations.fractals` | `lsystem(LSYSTEMS.kochCurve, …)` and friends draw the same curves as paths | 🟡 as generators, not decorations |
| `decorations.footprints` | `footprints(path, { footLength, stride, sep, angle, foot })` | ✅ |
| `decorations.shapes` | `shapesAlongPath(path, { shape, sep })` | ✅ |

## Libraries with a jikz module

| TikZ | jikz | |
|---|---|---|
| `circuits.ee`, `.IEC` | `@ozan.e/jikz/circuits` — nine symbols and their variants in ANSI and IEC, typed ports, `wire()`; not yet symbols on a path (`to[resistor]`), bulbs, batteries, meters | 🟡 |
| `shapes.gates.logic.US/IEC` | `@ozan.e/jikz/gates` — `gates`, `iecGates`, with `inputs` and `inverted` | ✅ |
| `petri` | `@ozan.e/jikz/petri` | ✅ |
| `datavisualization` | `@ozan.e/jikz-dataviz` — `chart()`, `axes()`, `legend()`; scientific and school-book axes, logarithmic and time axes, band axes, minor ticks, `also at`/`include value`/`about` strategies, style sheets (`vary hue`, `cross marks`, …), `label in data`, `function` data | ✅ |
| `datavisualization.sparklines`, `.barcharts` (`candle stick plot`) | `@ozan.e/jikz-dataviz` — `sparkline()`, `candlestick()` | ✅ |
| `datavisualization.polar` | — | 🔴 planned |
| *(beyond TikZ)* tooltips, crosshair, legend toggles, zoom, brush, responsive, enter animations | `@ozan.e/jikz-dataviz` — `attachChart()`, `chartView()`, `enter` | ✅ |
| `calc`, `through`, `positioning`, `fit`, `patterns`, `shadings`, `shadows`, `arrows` (legacy set), `svg.path`, `plotmarks` | core | ✅ |
| `intersections` (`name path`, `name intersections`) | `intersect(a, b)` and the `intersect*()` pairs, in core: lines, segments, circles, arcs and rectangles. Not any two paths, curves and node borders among them; planned after 1.0 | 🟡 |
| `angles` | `@ozan.e/jikz/angles` — `angle()`, `rightAngle()` as one paintable value | ✅ |
| `automata` | `@ozan.e/jikz/automata` — `state`, `accepting`, `state with output`, `initialArrow()` | ✅ |
| `er` | `@ozan.e/jikz/er` — `entity`, `relationship`, `attribute`, `key attribute` | ✅ |
| `turtle`, `lindenmayersystems` | `@ozan.e/jikz/turtle` — `turtle()`, `lsystem()`, the classic systems | ✅ |
| `spy` | `@ozan.e/jikz/spy` — `spy(pic, { on, in, magnification, size })` | ✅ |
| `mindmap` | `@ozan.e/jikz/mindmap` — `mindmap()`, `connectionBar()`, `CONCEPT_LEVELS` | ✅ |
| `fadings` | `fading` style key and `scope({ fading })` — `west`, `east`, `north`, `south`, `fade out`, `fade in`, `circle with fuzzy edge`, or custom stops | ✅ |
| `3d` / tikz-3dplot main coords | `@ozan.e/jikz/projection` — `tdplot(θ, φ)`, `projection({ x, y, z })` | ✅ projection only |
| `calendar`, `folding` | — | ❌ |

## Text and math

| TikZ | jikz | |
|---|---|---|
| `$…$` in a node | KaTeX (`katexAdapter`) or MathJax SVG (`mathjaxAdapter`), injected per picture | ✅ |
| mixed text and math in one label (`time $t$`, `CuSO$_4$`) | text as text, each `$…$` through the math renderer, on one baseline; line breaks and `textWidth` apply | ✅ |
| LaTeX inside a node (`\tabular`, `\textbf`) | plain text only | ❌ by design |

## Not supported, and why

- **3D surfaces**: `\addplot3[surf]`, `\tdplotsphericalsurfaceplot`.
  The projection stage exists (`@ozan.e/jikz/projection`); surface
  plots with depth ordering are out for good.
- **pgfplots**: the 2D subset maps onto `@ozan.e/jikz-dataviz`; the
  option surface itself will not be replicated.
- **TeX macros** (`\def`, `\newcommand`, `\pgfmathsetmacro`): you have
  a programming language already.
- **`external`, `remember picture`/`overlay`, `babel`**: document-level
  TeX concerns with no meaning in a standalone SVG.
- **`animations` library**: jikz emits SMIL directly via `animate` on
  any item, which covers more than the TikZ library does.

## Where jikz goes beyond TikZ

String output with no DOM (`toSVG()` in Node, workers and SSR);
auto-fit viewBox; programmatic composition from data; typed shape sets
and ports (`gate().in1` is a compile error when the gate has no
`in1`); deterministic text measurement; pan/zoom on mounted pictures;
per-picture styles and arrow tips that cannot collide across libraries.
