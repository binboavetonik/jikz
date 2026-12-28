# Changelog

## 1.0.0-rc.2 — 2026-12-29

The second candidate for 1.0: `npm i @ozan.e/jikz@next`. Coming from
rc.1, two things may look or come out different: nodes with formulas in
them are the size of the formula, and `intersect()` of two rectangles
gives other points. No name has gone or changed. Coming from 0.10, start
at [Upgrading to 1.0](#upgrading-to-10).

### Added

- **`intersect()` takes any two outlines**: paths with curves in them,
  conics, polygons, plots, edges and nodes (`pic.getNode('a')`), besides
  lines, circles, arcs and rectangles. The points come in order along
  the first of the two.

### Changed

- **A node fits its formula.** It was as wide as the TeX: for
  `\operatorname{coker} a`, three times the formula. Nodes without a
  `width` that hold math are smaller now, text with math wraps to
  `textWidth` by the width of its formulas, and the `base` anchor of a
  formula is on its baseline. `mathRenderer` is a node option too, for
  nodes made outside a picture and, in `nodeOptions`, for layouts.
- **`katexAdapter` measures without a browser**, from KaTeX's own layout.
  Labels and nodes come out the same on a server and in the page, and do
  not depend on whether the fonts have been loaded. A KaTeX instance that
  does not export its layout is measured as before.

### Fixed

- `intersect()` of two rectangles gives the points where their borders
  cross. It gave the corners of the area they share.
- `intersect()` of an arc and a rectangle found nothing, and in JavaScript
  so did any shape it did not know; now they work, and something without
  an outline is an error.
- An unknown `dash` name is a `JikzError` that lists the known ones, not a
  `TypeError`.
- A math renderer that throws when it measures no longer stops the
  drawing: the TeX is painted, as when it throws on rendering.
- Lines of text with tall formulas on them, `$\frac{a}{b}$` say, were drawn
  over one another; each line now has the height of what is on it.
- The fill pattern `sixpointed stars` drew triangles: the two that make
  the star lay on top of each other. The second now stands upside down,
  as in TikZ.

## 1.0.0-rc.1 — 2026-12-18

The release candidate for 1.0, on the npm tag `next`:
`npm i @ozan.e/jikz@next`. Names and drawings change here once, so that
they do not change again within 1.x; until 1.0.0 a later candidate may
still change them, if trying this one shows they are wrong.

### Upgrading to 1.0

Most of this is done by a script, to run while 0.10 is still installed:
[how to upgrade](https://binboavetonik.github.io/jikz/upgrading).

<!-- #region upgrade -->

**Node 20.19 or 22.12 first.** 1.0 is ES modules only. Those Node
versions, and later ones, load it with `import` and with `require()`;
on older ones a CommonJS program needs `await import('@ozan.e/jikz')`.
TypeScript checks a `require()` of an ES module from 5.8 on, with
`module: nodenext`; before that, use `import()` or a bundler.

**Imports next.** Every name now has one place it is imported from.
TypeScript names each import that has to change, and most need only the
other path:

| From `@ozan.e/jikz` to | What moved |
|---|---|
| `@ozan.e/jikz/shapes` | `allShapes`, `complexShapes`, `star()`, `cloud()`, `callout()` and the other factories, their classes and options. `basicShapes`, `node`, `rect`, `circle`, `ellipse` and `diamond` stay |
| `@ozan.e/jikz/layout` | `chain`, `matrix`, `tree`, `layered`, `graph`, `chainFrom`, `treeFromSpec`, `matrixFromData` and their types, which were there too |
| `@ozan.e/jikz/decorations` | `snakePath`, `zigzagPath`, `bracePath` and the others, `decoratePath`, `registerDecoration`, `markPath`, `shapesAlongPath`, `footprints`, `textAlongPath` and their types. `pathFromSVG`, `offsetPath`, `smoothPath`, `roundCorners` and their kind stay |
| `@ozan.e/jikz/svg` | `SVGRenderer`, `SVGBuilder`, `DefsManager`, `LayerStack`, `styleToSVGAttributes`, `styleToCSSString` |
| `@ozan.e/jikz/panzoom` | `attachPanZoom` and the functions on views, `zoomAtScreenPoint`, `meetFit`, … |

`point` is no longer in `/automata` and `/spy` as well, nor `RenderStyle`
in `/styles`: both are in `@ozan.e/jikz`. In a `<script>` tag the moved
names are in `Jikz.shapes`, `Jikz.layout`, `Jikz.decorations`,
`Jikz.svg` and `Jikz.panzoom`.

**Charts are a package of their own**, at 0.x:
`npm i @ozan.e/jikz-dataviz`, and import from `@ozan.e/jikz-dataviz`
what came from `@ozan.e/jikz/dataviz`. The names are the same.

**Names that are gone**, each a second way to write something:

| 0.10 | 1.0 |
|---|---|
| `nodeRight(a, 40, opts)`, `nodeLeft`, `nodeAbove`, `nodeBelow`, `nodeAt` | `a.rightOf(40, opts)`, `leftOf`, `above`, `below`; in a picture `{ rightOf: 'A', distance: 40 }` |
| `nodeAboveLeft`, `nodeAboveRight`, `nodeBelowLeft`, `nodeBelowRight` | `{ aboveLeft: 'A' }` and so on, in a picture |
| `nodeRow`, `nodeColumn`, `nodeGrid` | `chain()` and `matrix()` from `/layout` |
| `nodeCircle(center, 90, names)` | `graph().circular()`, or `center.add(polar(angle, 90))` in a loop |
| `circleNode(opts)`, `rectNode`, `ellipseNode`, `diamondNode` | `node({ ...opts, shape: basicShapes.circle })` |
| `arrow(a, b)`, `biEdge`, `bentEdge`, `bendLeft`, `bendRight`, `toEdge`, `loopEdge` | `edge(a, b, { arrowEnd: 'stealth' })` with `arrowStart`, `bend: 30` (or `'left'`) or `-30`, `out` and `in`, `loop: 'above'` |
| `arrowDecoration(path)`, `stealthDecoration`, `tickDecoration`, `barDecoration`, `circleDecoration`, `squareDecoration`, `decoration` | `markPath(path, { mark: 'stealth', at: 1 })` from `/decorations` |
| `doublePath(path, 8)` | `offsetPath(path, 4)` and `offsetPath(path, -4)`, or the style `doubleLine` |
| `star(center, 40, 16, 5)`, a polygon | `star({ center, width: 80, pointRatio: 2.5, points: 5 })` from `/shapes` |
| `equilateral(c, r)` | `equilateralTriangle(c, r)`, a `Triangle` now, where it was a `Polygon` |
| `regularSquare(c, r)` | `regularPolygon(c, r, 4, -45)`, or `square(c, side)` |
| `octagon()`, a node shape | `regularPolygon({ sides: 8 })` from `/shapes` |
| `new Star(options)` and the classes of the other shapes in `/shapes`, `new Pen()`, `Frame`, `Scope`, `ItemContainer` | the factories, `pic.pen()`, `pic.scope()`; the classes are there as types |
| `createSVGRenderer()`, `createSVGBuilder()` | `new SVGRenderer()`, `new SVGBuilder()` |
| `pic.registerNode`, `registerCoordinate`, `lookupNode`, `lookupCoordinate`, `hasName`, `knownNames`, `shapeSet`, `resolveEvery`, `resolveStyles`, `items`, `include`, and the types `PictureItem`, `ContainerRoot` | nothing: the inside of a picture. `pic.node()`, `pic.coordinate()`, `pic.getNode()` and `pic.names` are its names |
| the type `BuiltNode` from `/automata` and `/er` | `BuiltNode` from `@ozan.e/jikz`, what every builder returns |
| the types `Renderer` and `GroupOptions` from `/svg` | `PictureRenderer`, from `@ozan.e/jikz`: what `renderWith()` takes is the one thing a backend has to be |
| `paint({ target, attrs, renderer })` of a `Paintable` | `paint({ renderer, style, options })`: `renderer.render(circle(p, 3), { style })` for `target.circle(6).attr({ ...attrs, cx, cy })`. It has `render`, `renderText`, `renderNode`, `renderEdge`, `beginGroup` and `endGroup` |
| `SVGRenderer.getContext()`, `renderPicture(pic)`, `group()`, `setGroup()`, `clearGroup()` | `builder`, `pic.renderWith(renderer)`, `beginGroup()` and `endGroup()` |
| the class `SVGElement` in the types of `SVGRenderer` | `SVGHandle`, from `/svg`: it was no browser's `SVGElement` |
| `RESISTOR_DEFAULT_WIDTH` and the other `*_DEFAULT_*` sizes of circuits and gates; `DEFAULT_LAYERS`; `TOKEN_DISTANCE_DEFAULT`, `TOKEN_COLOR_DEFAULT`, `TOKEN_TEXT_COLOR_DEFAULT` | the sizes are in the docs: 60×20, sources 60×36, ground 24×18, op amp 60×50, gates 70×50. A token is `#000000` with `#ffffff` text, `TOKEN_DISTANCE_RATIO` × `TOKEN_SIZE` apart |
| `TWO_TERMINAL_PORTS`, `VOLTAGE_SOURCE_PORTS`, `OPAMP_PORTS`, `GROUND_PORTS`, `CIRCUIT_PORTS` | `resistor().portNames`, and the types `TwoTerminalPort`, `OpAmpPort`, … |
| `applyPreset`, `applyPresets`, `STYLE_PRESETS`, `getArrowTip`, `estimateLabelSize`, `placeText`, `LINE_HEIGHT`, `EPSILON`, `degToRad`, `clamp`, `lerp`, `warn`, `resolveShading`, `normalizeFading`, `parseAnchorSpec`, `DEFAULT_STYLE`, `DEFAULT_LABEL_DISTANCE`, … and their types | nothing: they were the library's own tools. `resolveStyle`, `pic.text()` and `measureText` do what drawings need of them |

**Names that changed**, so that a word means the same thing everywhere:

| 0.10 | 1.0 |
|---|---|
| `shape.type`, and `readonly type = 'house'` in a shape of your own | `kind`, as points, lines, paths and nodes have it. Gradients, fadings and animations keep their `type` |
| `bendAngle` on an edge | `bend`: degrees, or `'left'` and `'right'`, as `to()` has it |
| `a.horAt(b)`, `a.verAt(b)` | `a.withYOf(b)`, `a.withXOf(b)` |
| `containsPoint` on a circle, an ellipse, an arc and a conic: `p` is on the line | `passesThrough(p)` |
| `containsPointInside(p)`; a rectangle's `containsPoint(p)` | `contains(p)`: inside, or on the border |
| a rectangle's `containsPointOnBoundary(p)`, a polygon's `containsOnBoundary(p)` | `passesThrough(p)` |
| a rectangle's `containsPointStrict(p)` | `r.contains(p) && !r.passesThrough(p)` |
| a polygon's `contains(p)` was false on some of its sides | true on every one |
| a line's `containsPoint(p)`, `containsPointSegment(p)` | `passesThrough(p)`, anywhere along it, and `contains(p)`, between its ends |
| a hyperbola's `containsPointInside(p)`, which was true between the branches | gone |
| `circle.pointAt(30)`, `ellipse.pointAt(30)`, in degrees | `pointAtAngle(30)`; `pointAt(t)` is always a share of the way, 0 to 1 |
| `rectangle.pointAt(0.5, 1)`, `line.at(0.5)` | `pointAtFraction(0.5, 1)`, `pointAt(0.5)` |
| `scaleAround(p, 2)`, `plot.scaleXY(2, 3)`, `path.scale(2, 2, p)` | `scale(2, p)`, `scale(2, 3)`, `scale(2, 3, p)` |
| a hyperbola's `scaleAxes(2, 3)` | `hyperbola(h.center, h.a * 2, h.b * 3, h.rotation)` |
| an ellipse's `a` and `b` | `rx` and `ry` |
| `getBounds(t0, t1)` of a conic, `plot.length` | `boundsBetween(t0, t1)`, `plot.points.length` |
| `arcTo(60, 30, 0, false, true, p)`, `circularArcTo(50, false, true, p)`, on a path and a pen | `arcTo(p, { xRadius: 60, yRadius: 30 })`, `arcTo(p, { radius: 50 })`, with `rotation`, `largeArc` and `clockwise: false`. In a `frame: 'math'` picture a pen's `sweep` was turned over; `clockwise` is as seen |
| `bendTo(p, 30)` | `to(p, { bend: 30 })` |
| `arcFromRadius(a, b, r, true, false)` | `arcFromRadius(a, b, r, { largeArc: true, clockwise: false })` |
| `smoothPath(p, 0.7)`, `joinPaths([a, b], true)` | `smoothPath(p, { tension: 0.7 })`, `joinPaths([a, b], { close: true })` |
| `plotFromPoints(ps, true, marks)`, `plotFromCoords`, `new Plot` | `plotFromPoints(ps, { closed: true, marks })` |
| `textAnchor: 'start'`, `'end'`, `dominantBaseline: 'hanging'`, `'auto'`, on `pic.text` and `renderText` | `anchor: 'west'`, `'east'`, `'north'`, `'base'`, and both at once: `'base west'` |
| `renderer.renderText(t, p)` stood plain text on `p` by the start of its baseline, formulas by their middle | every text by its middle; `anchor: 'base west'` is the old place |
| `pic.text(p, t, { at, textAnchor })` put the text's middle beside the point, and began there | `at` and `distance` say where, `anchor` what goes there |
| `registeredStyleNames()`, `defineColor()` | `registeredStyles()`, `registerColor()`: what is called `register` holds for every picture, what is called `define` gives you a value |
| the type `AngleOptions` of `/angles`, `createSwitch()` of `/circuits` | `AngleMarkOptions`, `switchSymbol()` |
| `circle(diameter)`, `rect(w, h)`, `ellipse`, `line`, `path`, `text`, `foreignObject`, `marker`, `font`, `move` and `center` of an `SVGBuilder` | `el('circle', { cx, cy, r })`, `el('text', { x, y }, 'content')`: the elements and attributes of SVG |

**Then what drawings do:**

| 0.10 | 1.0 |
|---|---|
| `arc(c, r, 300, 60)` wrapped through east | angles are taken as written, so that goes 240° back; write `300, 420` (or `-60, 60`) |
| `arc(c, r, 90, 0, true)`, the `clockwise` flag | `arc(c, r, 90, 0)` — the angles say which way; `arc(c, r, 0, 270, true)` is `0, -90` |
| `arc(c, r, 0, 0)` claimed to be a full circle (and drew nothing) | `0, 360` is the full circle; `0, 0` is empty |
| `arc.clockwise` was true for decreasing angles | true when the arc turns clockwise on screen: increasing angles |
| `arc.startAngle`/`endAngle` were folded into 0–360 | as given; `arc.delta` is the signed sweep |
| `arcFromRadius(a, b, r)` drew the larger arc, `largeArc` the smaller; the fifth argument was inverted too | the smaller, and the larger, turning clockwise on screen unless `clockwise` is `false` |
| `arcFromBulge(a, b, bulge)` drew the larger arc for a `bulge` below 1 | the arc that turns by 4·atan(bulge); `null` for 0 |
| `pic.resolve('A')` gave screen px in a `frame: 'math'` picture | coordinates in the frame; `pic.point('A')` gives screen px |
| a `frame: 'math'` scope's `transform` and `clip`, a `clip` style, `text({ rotate })` and `pen.label({ at: 90 })` were in screen px and angles | in the frame: units, y up, counter-clockwise |
| `in` was the direction of travel into the target: `out: 315, in: 45` | the side the path arrives on, seen from the target: `out: 315, in: 225`. Add 180° to every `in` — on edges, `pen.to` and `bezierControlPoints`. Bends and `loop: 'above'` are unchanged |
| `frame: 'math'` alone was 1px per unit | `cm(1)` per unit; write `unit: 1` for the old size |
| `scope({ transform, scale })` scaled strokes, arrow tips, text and nodes too | it moves coordinates only; `scope({ canvas })` is the old behaviour (`scale: 2` → `canvas: Transform.scaling(2)`) |
| `picture({ transform, scale })` scaled strokes, text and nodes too | it moves coordinates only, like a scope's; `picture({ canvas })` is the old behaviour |
| a scope's `fill` filled every `draw()`, node and edge inside | it is the colour of what is filled anyway; to fill nodes write `every: { node: { fill } }`, to fill one shape `filldraw()` or `fill: 'inherit'` |
| a scope's `style` beat its own `every` | its `every` beats its `style`; a scope further in still beats both |
| a postaction started from the scope's style | from the item's: `[{ stroke: '#fff' }]` on a 4px dashed line is now 4px and dashed; say `strokeWidth` and `dash: 'solid'` to change that |
| `mergePathModeIn()`, `scope.styleChain`, `scope.everyChain` | gone |
| line-width presets were TikZ's pt numbers: `thin` 0.4px, `thick` 0.8px, `ultra thick` 1.6px | TikZ's ratios on the 1px default: 0.25, 0.5, 1, 1.5, 2, 3, 4px from `ultra thin` to `ultra thick`; write `strokeWidth: 0.8` for the old `thick` |
| `dash: 'dashed'` was always `3 3`, so round caps ate the gaps | 3 on and 3 off as seen, growing with lines wider than 1px; write `strokeDasharray: '3 3'` for the old array |
| the `dashed`, `dotted`, … presets held a `strokeDasharray` | they hold `dash` |
| the colour presets were a flat-UI palette: `red` `#e74c3c`, `blue` `#3498db`, `green` `#2ecc71`, `orange` `#e67e22`, `purple` `#9b59b6`, `gray` `#7f8c8d`, and `fill red` … | xcolor's, as `color('red')`: `#ff0000`, `#0000ff`, `#00ff00`, `#ff8000`, `#bf0040`, `#808080` |
| `registerStyle()`, `resolveStyle()`, `parseStyleString()` and `applyPresets()` returned every default key | only the keys the style sets; `mergeStyles()` fills in defaults |
| `'to'`, `'->'`, `'<-'`, `'<->'` drew a filled triangle, `'latex'` an open chevron | `to` is TikZ's open, curved barbs and `latex` its filled tip; for a filled `->` write `'latex'` |
| a tip was 6 line widths long and wide | `stealth` and `latex` are 3px + 4.5 line widths long, the others as in TikZ: 7.5px instead of 6 on a 1px line, 21 instead of 24 on a 4px one |
| a dot, ring or square tip was centred on the end of the path | it ends there, like every tip |
| a tip spec's `length` set the width too, and `width` the length | the other keeps its own size: `{ length: 12 }` is 12 by 9 |
| `registerArrowTip(name, { filled, end: { d, refX }, start })`, also `arrowTips` | `{ d }`, pointing right along y = 0: no box, no mirrored copy, `tip` for `refX`, `line` for where the line stops |
| a misspelled tip name drew nothing | it throws, listing the known tips |
| an arrow tip placed by `markPath` was 10px at any line width | the size it has at the end of that line, times `scale` |
| marker ids were `arrow-<tip>-<colour>` | `arrow-<tip>-<hash>`; match on the `arrow-<tip>-` prefix |
| `Edge.arrowMarkerId()`, `Edge.arrowMarkerDef()` | gone; `SVGRenderer` makes the markers |
| `pen.position` was in screen px | in the coordinates the pen is written in |
| `pen.grid()` drew lines from the box's corner | at multiples of `step`, so through the origin |
| a label on a line had `offset`, from the line to the text's centre, and its sign chose the side | `distance`, from the line to the text's box, and `swap: true` for the right: `offset: -10` is about `{ swap: true }`, `offset: 0` is `at: 'center'` |
| `at` was ignored next to `pos` | it is the direction from the point: `{ pos: 0.5, at: 'south' }` is TikZ's `node[midway, below]` |
| `pos` went by distance on lines, by the parameter on curves | by distance everywhere; `pos: { t: 0.5 }` is TikZ's parameter |
| labels and pins were 12px, as edge labels | 14px, like all other text; `every: { text: { fontSize: 12 } }` is the old size (nodes are sized for it now) |
| a label with a TeX command and no `$` (`'\\alpha'`) was a formula | it is text; write `'$\\alpha$'` or `math: true` |
| text that names no font was `sans-serif` | `Helvetica, Arial, Liberation Sans, sans-serif` |
| a label on a diagonal kept its gap to the text's outline along the ray | its near corner is `distance` away, as TikZ's `above right` |
| loops left at 300° and came back at 240° (for `above`), `looseness` 5 | 255° and 285°, `looseness` 8 and at least 5mm, as TikZ's; a loop runs the other way round, so its label is outside |
| edges with `out`, `in` or a bend left from the border facing the other node | from the border in the direction they set off; name `fromAnchor`, `toAnchor` to choose another point |
| an `EdgeRouter` was given points on the borders | the nodes' centres; the edge cuts the path at the borders |
| `edge.routePath` | `edge.path`, for every edge |
| `pen.node(name, { pos, offset })` | `{ pos, anchor }`: `anchor: 'south'` stands it above the line |
| `ellipse.anchor(30)`, `boundaryPoint(30)` took the ellipse's parameter | the direction from the centre; `pointAtAngle(30)` takes the parameter |
| `path.bounds` covered a curve's control points | what the curve itself covers |
| a shape without a size was as large as the text's box, so text stuck out of circles, ellipses, diamonds, … | it is as large as the text needs to fit inside: an ellipse √2 times the text's box each way, `circle` its diagonal. Give `width` and `height` for another size |
| `width: 12` came out 20 wide unless `minWidth` was lowered | it is 12 wide: the least size of 20 is for a size that is not given |
| `node.width` and `height` of a rotated node were those of the box round it | the node's own, as `resize()` takes them; `node.extent` is that box |
| shapes took `innerSep`, `outerSep`, `minWidth` and `minHeight`; `DEFAULT_SHAPE_OPTIONS` | those are the node's. A shape takes `center`, `width`, `height` and options of its own |
| `shape: 'callout'`, `callout()`'s `type` | `'rectangle callout'` |
| a callout's `width` and `height` included the pointer | they are the bubble's, and the pointer sticks out |
| `pointerPosition`, `pointerOffset`, `pointerDistance` on callouts; the cloud callout's pointed to the upper left | `pointer` (what it points at), or `pointerAngle` and `pointerLength`, 20 and for the cloud 30; the cloud's points to the lower left |
| `direction` on `isosceles triangle` and the arrows, `rotation` on `semicircle`, `star` and `regular polygon` | `borderRotate`, degrees clockwise: `direction: 'right'` on a triangle is 90, `direction: 'south'` on an arrow 90, `direction: 'vertical'` on a double arrow 90 |
| `trapezium`: `topIndent`, `bottomIndent` | `leftAngle`, `rightAngle`, 60 each |
| `star`: `innerRatio` 0.4; `starburst`: `innerRadiusRatio` 0.5 | `pointRatio` 1.5, points to notches: `innerRatio: 0.4` is `pointRatio: 2.5`, `innerRadiusRatio: 0.5` is 2 |
| corners, points and puffs were numbered clockwise, a hexagon stood on a corner | counter-clockwise from the top, and a hexagon lies on a side: `borderRotate: 30` stands it up |
| a star's anchor `tip 1`, a starburst's `point 1`, a double arrow's `tip1` and `tip2` (left and right), a dart's `tail indent`, a sector's `apex` and `arc mid`, a kite's `top`, … | `outer point 1` for both, `tip 2` and `tip 1`, `tail center`, `sector center`, `arc center`, `upper vertex`, …: see the [shape reference](https://binboavetonik.github.io/jikz/reference/shapes) |
| `signal` pointed both ways: `from: 'west'` was a point too | `from` is the side with a notch, default none; `to: ['east', 'west']` points both ways |
| `tape` bent one side in: `bendPosition` | it waves: `bendTop`, `bendBottom`, `bendHeight` |
| `rounded rectangle` had a `cornerRadius` of 8 | its ends are round unless given one; for a rectangle with rounded corners use the style `roundedCorners` |
| `forbidden sign`'s bar ran to the upper right; `slashAngle` counter-clockwise | to the lower right; clockwise, like every angle |
| `arrow box`: `arrows: [{ position: 'east', length: 15 }]` | `arrows: { east: 15 }`; without `arrows` it has one on every side, where it had none |
| `magnetic tape`: `tailStartAngle`, `tailLength` | `tail`, its thickness, and `tailExtend` |
| `lineWidth` on `forbidden sign`, `cross out`, `strike out` | gone, as it did not change the line: `style: { strokeWidth }` does. They contain what is inside their circle or box, where the last two had only their lines |
| `labels` on `circle split` and `rectangle split`, the anchors `part 1`, `text 1` | gone, as nothing drew them. Anchors are `text` and `lower`, and `one`, `two`, … |
| `rectangle split` `direction: 'horizontal'` drew horizontal lines | `horizontal: true` sets the parts side by side |
| a shape's `vertices`, `tip1`, `pointerTip`, `puffCenters`, … | `anchor('tip 1')` and so on |
| `rayEdgeIntersection`, `pointInPolygon`, `polygonBounds` | gone; extend `OutlineShape` or `AnchoredPolygon` |
| a subclass of `AnchoredPolygon` had a constructor, `moveTo` and `resize` | it needs none: `class House extends AnchoredPolygon<HouseOptions> { get vertices() … }`, with its options in `this.options` |
| `diamond.anchor('north east')` was on the ray at 45° | the middle of the side, as in TikZ |
| `wavelength` and `samplesPerWave` on decorations | `segmentLength`, TikZ's name; waves are exact curves |
| decorations were 5px high and 10 long | `amplitude` 2.5pt and `segmentLength` 10pt, as TikZ's: 3.3 and 13.3px |
| `bracePath(a, b, 20)`, `bracePath(a, b, 20, 'right')` | `bracePath(line(a, b), { amplitude: 20, mirror: true })`, `bracePath(line(a, b), { amplitude: 20 })`: it stands on the left as seen, and the old `'left'` was the right. The same for `bracketPath` |
| `braceDecorationPath(p)`, `braceDecorationPath(p, { side: 'right' })` | `bracePath(p, { mirror: true })`, `bracePath(p)` |
| `bumpsPath(p)`, `bumpsPath(p, { side: 'right' })` | `bumpsPath(p, { mirror: true })`, `bumpsPath(p)`, with two bumps to a `segmentLength`; `side: 'both'` is gone, `snakePath` draws that |
| `randomPath()`, the decoration `'random'`: a wiggle that changed on every run | `randomStepsPath()`, `'random steps'`: straight steps, the same on every run. Draw them with `roundedCorners` for a soft line |
| `footprints()` and `shapesAlongPath()` drew the path too | they stand in for it, as in TikZ; draw the path as well to see it. `shapesAlongPath`'s `sep` is 2.5mm by default, where it was about 10px |
| a pen drew to the centre of a node: `pen.moveTo('A').lineTo('B')` | from border to border; `'A.center'` is the centre. To fill a figure through nodes, use their centres |
| `rel()` as the second control point of `pen.curveTo` or the one of `smoothCurveTo` was a step from the pen | from the end of the curve, as in TikZ |
| `circle(c, r).toSVGPath()` ran from the west, counter-clockwise | from the east, clockwise, like an ellipse's: text along a circle runs outside it, and left of the way is outside |
| `smoothPath()` had a kink at every point and a straight last piece | a smooth curve; `tension` is TikZ's, 0 for straight lines, 1 for round |
| `plot.toSVGPathSmooth()` | `smoothPath(plot)`, a path |
| `subdividePath()`, `offsetPath()` gave a polyline of samples | `offsetPath()` gives a line for a line and an arc for an arc; `subdividePath()` as before |
| `path.currentPoint` after `close()` was the last corner | where the piece began, as in SVG; a verb after it starts a new piece there |
| the types `BumpsOptions`, `RandomOptions`, `PathOptions` | `DecorationOptions`, `RandomStepsOptions`; nothing used the last |
| `at` was the root's centre in a tree, the first node's in a chain, the ring's in a circular graph, and in a layered graph the left end of the line through the middle of the first level | the top left corner of the whole layout, as in a matrix. For the old place: `anchor: 'root'` for a tree, the first node's name for a chain, `anchor: 'ring'` for a circular graph |
| `pic.add()` read a layout's `at` as px in a `frame: 'math'` picture | as a coordinate of the picture |
| layouts named a node after its text: `tree().root('CEO')` was `'CEO'` | after its place: `tree({ name: 'org' })` has `org`, `org-1`, `org-1-2`, a chain `c-1`, a matrix `m-1-2`. Or name it: `.root({ name: 'CEO' })`, whose text is then `CEO` too |
| `tree`: `levelDistance`, `siblingDistance`, also as methods of the builder | the options `levelSep`, `siblingSep` |
| `layered`: `rankSep`, `nodeSep` | `levelSep`, `siblingSep` |
| `chain(point(60, 70), { direction, spacing, connectNodes })`, `.withSpacing(n)` | `chain({ at: point(40, 50), grow, sep, drawEdges })`, `.sep(n)` |
| `graph().circular({ center })` | `graph({ at, anchor: 'ring' }).circular()` |
| the types `TreeGrowth`, `LayeredNodeSpec`, `LayeredEdgeSpec`, `GraphNodeSpec`, `GraphEdgeSpec` | `LayoutGrowth`; the others described nothing you could pass |
| a voltage source had no side for its `+`, and a current source's arrow pointed across the branch | `+` and the arrow's tip are at `out`. A vertical source with `+` on top was `rotate: 90`, wired from `'V1.in'`; it is `rotate: -90`, wired from `'V1.out'` |
| `circuit.resistor({ variant: 'iec' })`, `gates.and({ variant: 'iec' })` | `iecCircuit.resistor()`, `iecGates.and()`, or `standard: 'iec'` |
| the types `ResistorVariant`, `GateVariant` | `SymbolStandard` |
| `iec` gates were empty boxes: `text: '&'` | they have their sign, at the top; leave the text out |
| `BinaryGate`, `BinaryGateKind`, `BinaryGatePort` | `NaryGate`, `NaryGateKind`, `NaryGatePort`: they have two inputs or more |
| `UNARY_GATE_PORTS`, `BINARY_GATE_PORTS`, `GATE_PORTS` | `andGate().portNames`, as the ports depend on the gate |
| a state was at least 25px, an entity 48 by 24, a relationship and an attribute 18, a place 21.5, a token 4.3 | 35, 67.2 by 33.6, 25.2, 30.1 and 6: TikZ's `em` and `ex` are those of the node's font, 14px unless it has another, not of a 10px one. For the old size: `textStyle: { fontSize: 10 }`, or `width` and `height` |
| the arrow of an initial state was 13px with a 10px text | 18px and 14px, with the size of labels, as `every.text` sets it |
| `mindmap()` named a concept after its text, or a short form of it | after its place: `name: 'map'` gives `map`, `map-1`, `map-1-2`, as in layouts. Or name it: `{ text: 'Root', name: 'root' }` |
| `doubleLine: { spacing: 5 }`, between the middles of the two lines | `{ gap: 4 }` on a 1px line: the room between them, so the old value less `strokeWidth`. Without one it is 1.5px, where it was 3 less `strokeWidth` |
| `doubleLine` did nothing on circles, ellipses, rectangles, polygons, nodes and edges | it is drawn there too: take it away where you do not want it |
| gradient, pattern, shadow and fading ids told what was in them: `jikz-gradient-linear-a0-…` | `jikz-gradient-<hash>`, and marker and clip ids have other hashes; match on the part before it |
| `DefsManager.ensure(id, build)` | `define(kind, tag, attrs, fill)`, which returns the id it has made |
| `shade()` without colours went from white to black, the ball was black | gray to white, and a blue ball, as TikZ's; a colour that is missing next to another is gray or white too |
| `fillPattern: { pattern, scale: 2 }` spread the tiles out fourfold | the tile with all that is on it, twice as large |
| `frame.hitTest(p)` of a chart gave a sample of every series, however far | what each has at that place: one that has ended, not begun or has a gap there is left out |
| a chart's overlay had the class `jikz-chart-overlay-50-100`, after its corner | `jikz-chart-overlay-1`, its number in the picture, which its elements carry as `data-chart` |
| `NaN` in a coordinate drew nothing | `toSVG()` and `mount()` throw, naming the element and attribute |
| `mount()` replaced a `width` or `viewBox` set on `SVGBuilder`'s root, where `toSVG()` kept it | both keep it |

<!-- #endregion upgrade -->

### Changed

- **Charts moved to `@ozan.e/jikz-dataviz`**, a package of their own at
  0.x with jikz as a peer, so that they can grow up at their own pace
  without moving jikz's version: axis kinds, time zones, keyboard and
  screen readers are still to come. What was `/dataviz` is there, with
  the same names; the `/dataviz` entry, with its 142, is gone from jikz.
- **No optional peer dependency on KaTeX**: nothing here imported it, and
  MathJax, which does the same, was never named. Install the one you hand
  to `katexAdapter()` or `mathjaxAdapter()`.
- **The package has an entry for each job**: `/shapes`, `/decorations`,
  `/svg` and `/panzoom` are new next to `/layout`, `/styles` and the
  extensions. The main one went from 589 names to 334, those a drawing
  needs, and no name is in two of them.
- **ES modules only, on Node 20.19+ or 22.12+.** There is no CommonJS
  build any more; those Node versions `require()` the ES modules, so
  `require('@ozan.e/jikz')` keeps working there and loads the same
  modules as `import`. The one-file build for `<script>` tags is
  `dist/jikz.umd.cjs` as before, what unpkg and jsDelivr serve; it is no
  longer what `require` gets.
- **`stroke: 'blue!30'` throws**, and says to write `color('blue!30')`:
  SVG knows no such colour and drew nothing.
- **A word means one thing.** Shapes, lines, paths and plots answer to
  the same `kind`, `contains`, `passesThrough`, `pointAt`, `scale` and
  `rotate`, and a path's verbs take what a pen's do, `(x, y)` among it.
  Switches that were `true` or `false` by their place in a call have
  names.
- **Text is placed by a TikZ `anchor`** and not by SVG attributes:
  `pic.text(p, 'h', { anchor: 'west' })`. `'south'`, which SVG has no
  word for, is new.
- **An arc goes where its angles say**, as TikZ's `arc (start:end:r)`
  does: `0 → 90` and `90 → 0` are the same quarter in opposite
  directions, and an arc may run past 360°. The old model folded both
  angles into 0–360 and needed a flag for the direction, so an arc
  with a negative or wrapped angle could silently draw the other part
  of the circle — the θ arc of the *pendulum* example did.
- **`resolve()` speaks the picture's frame.** In a `frame: 'math'`
  picture `coordinate('B', pic.resolve('A'))` mapped the point twice;
  now what you read is what you would write. The default frame is
  unchanged.
- **`in` names the side the path arrives on**, as in TikZ, so TikZ's
  `out=45, in=135` ports as it stands into a `frame: 'math'` picture.
- **A math-frame unit is a centimetre** unless `unit` says otherwise.
- **A scope's `transform` and `scale` move coordinates**, as TikZ's
  `shift`, `rotate` and `scale` do. Strokes, arrow tips, text and nodes
  keep their size and stay upright, and everything written inside —
  points, radii, angles, pen verbs, clips, `resolve()` — is in the
  scope's own coordinates. A circle in an unevenly scaled scope is an
  ellipse. A layout handed to `add()` moves with its scope. The
  picture's own `transform` and `scale` do the same for the whole
  drawing.
- **A scope gives colours; the item decides what is painted**, as in
  TikZ. `scope({ style: { fill } })` used to fill every `draw()`, node
  and edge inside. Now the verb, an `every` or the item's own style
  turns a fill or a stroke on, and the scope says in which colour.
- **`every` and `style` combine level by level.** All `every` defaults
  used to sit under all scope styles. Now each scope adds its `style`
  and then its `every`, and the nearer scope wins.
- **A postaction starts from the item's own style**, as TikZ's does:
  its colours, widths, dashes and opacity, but not its shadow, fading,
  double line or arrow tips. It still paints only what it names.
- **Line widths keep TikZ's ratios.** The presets were TikZ's pt
  numbers under a 1px default, so `thick` drew a thinner line than no
  style at all. `thin` is now the default 1px, `thick` twice that. The
  outlines `spy()` draws follow.
- **Dashes look like their pattern.** They allow for the line's caps
  and grow with a line wider than 1px. `densely dotted` used to come
  out solid, and any dashed line a few px wide did too.
- **One name, one colour**: the colour presets are xcolor's values, the
  same `color()` gives.
- **Arrow tips have TikZ's shapes and sizes.** A tip is a fixed part
  plus so much per px of line, so it is neither lost on a thin line nor
  huge on a thick one. `->` is TikZ's open arrow; `to` and `latex` had
  each other's shape.
- **A tip ends exactly where the path does**, and the line stops beneath
  it. Tips overshot by half a line width, and the line showed through
  open ones and past sharp ones. On a curve, tip and line both stay on
  the curve.
- A see-through line and its tips fade as one shape.
- **The pen's `grid` is aligned to its `step`**, as TikZ's: a grid from
  (−1.4, −1.4) has a line through the origin.
- **A label on a line stays clear of it.** The gap, 4px, is between the
  line and the text's box, whatever the size of the text and the slope
  of the line; `offset` measured to the middle of the text, so a word
  beside a vertical edge lay across it. On the inside of a bend the
  label moves out until the curve misses it.
- **`pos` is distance**: 0.5 is half way along, on a curve, an arc or a
  route. On a lopsided curve it could land a tenth of the way off. Marks along a path are evenly spaced for the same reason.
- **Edges meet borders where they cross them.** Curves leave in the
  direction they set off, and the legs of `-|` and of custom routes are
  cut at the border instead of running from a point that faced the
  other node. A named anchor at one end is what the other end aims at.
- **Loops are TikZ's** in angles and size, with the label outside.
- **Text fits inside its shape.** A node without a size grows until its
  text and `innerSep` are inside the border, whatever the shape, as in
  TikZ; text is centred where the shape has room for it, in a triangle
  below the middle. Rectangles stay as they were.
- **A size that is given is kept**, down to the last px: `width: 6` made
  a dot of 20.
- **The shapes are TikZ's**: their anchors, the numbering of corners and
  points, orientation and options; `borderRotate` is `shape border
  rotate`. The [shape reference](docs/reference/shapes.md) lists them,
  and where jikz differs on purpose.
- **Callouts point at things.** Their size is that of the bubble, which
  the pointer no longer eats into: next to a long pointer the bubble
  could shrink to a sliver.
- **`outerSep` keeps the same distance from every side.** It scaled the
  shape, which moved the sides of a triangle or a star by less, and
  corners by more.
- Clouds have puffs of one size.
- **Decorations are TikZ's** in shape, size and options. Each begins and
  ends on the path and keeps to its length: a snake's ends used to hang
  in the air or stop short, and a coil ran past the end. Waves are
  stretched a little so that a whole number fits, where TikZ leaves a
  straight bit at the end, and each side of a guide with corners is
  fitted by itself. Round a closed guide they close. Their sizes are px
  in a `frame: 'math'` picture and a scaled scope too.
- **A pen stops at the border of a node**, as TikZ's `(A) -- (B)`: lines,
  corners and curves, also round `close()`.
- **Smooth curves are TikZ's `plot[smooth]`**, and those of a chart d3's
  monotone curve: it does not rise above the highest value, and it is
  level there.
- **`footprints` and `shapesAlongPath` replace the path**, as in TikZ.
- **A circle's outline runs like an ellipse's**, clockwise from the east.
- **Math is what is marked as math.** `C:\temp` is text.
- **All text is 14px** unless it says otherwise, in a font that is as
  wide as it is measured on Linux too.
- **`at` means one thing in every layout**: its top left corner goes
  there, or the point that `anchor` names — `'center'`, a node, `'A.west'`.
- **Layouts go where nodes go**: `pic.add()` reads their `at` in the
  picture's coordinates, with gaps in px and "down" down the page.
- **Nodes of a layout are named by their place**, as in TikZ, so texts
  may repeat. Two nodes with one text threw.
- **Parents stand over the middle of their children** in `layered()`,
  with either way of finding coordinates. The default put a parent flush
  with one of two children.
- **Edges of a layout do not cover each other**: two between the same
  nodes bend apart, and a second loop goes round the first.
- A ring is large enough for its nodes.
- `grow` takes the same words in `tree`, `layered` and `chain`: `'down'`
  or `'below'`, `'up'` or `'above'`, `'right'`, `'left'`.
- **Sources show which way they drive**: from `in` to `out`, with the
  `+` and the tip of the arrow at `out`. The signs of sources, op amps
  and IEC gates stay upright when the symbol is turned.
- **OR gates have TikZ's curved sides**, where they had straight ones,
  and the leads of an XOR stop at its first line.
- Polarized capacitors, Zener diodes, IEC resistors and the signs of an
  op amp are drawn as the standards have them.
- **`em` and `ex` follow the font** in states, entities, places and
  tokens, as in TikZ, so these grow with their text.
- **The bars of a mind map lie under all its concepts**, and concepts of
  the fourth level and deeper have TikZ's size for them, 0.9cm.
- **Spies do not magnify each other**, and what they copy has no `id`.
- **Double lines are TikZ's**: two lines of the full width with a gap
  between them, open at the ends, on everything that has a line, nodes
  and edges included. They were drawn on lines and paths only, at half
  the width, with closed ends, and as one thick line from 3px on.
- **Shadings have TikZ's colours** where you name none, and a ball has
  its light, from nearly white at the upper left to dark at the rim.

### Added

- **For extensions: `measureLabel()` and `warn()`.** `measureLabel(text,
  { fontSize })` is `measureText()` for text with `$…$` formulas in it,
  measured as the picture will set them; `warn(message)` goes through
  the handler of `setWarningHandler()`. The charts needed nothing else
  that was not public.
- **A script for the upgrade**, `scripts/codemod-1.0.mjs`: it moves the
  imports, renames by type, turns every `in`, makes options of arguments
  by position, and lists the places to look at. Imports from `/dataviz`
  it points at `@ozan.e/jikz-dataviz`. See
  [Upgrading to 1.0](https://binboavetonik.github.io/jikz/upgrading).
- **What a version promises is written down** in
  [What you can count on](docs/concepts/stability.md): the API, the
  drawings, which interfaces you may implement, what is experimental, and
  the oldest Node (20.19 or 22.12) and TypeScript (5.0), which CI now
  tries. Experimental are `graph()` in `/layout`, with its force-directed
  and circular layouts, and the split shapes in `/shapes`; any minor
  version may change them. The rest, the extensions included, is stable.
- **`definePalette({ brand: '#2563eb', soft: 'brand!20' })`** gives a
  `color()` with names of its own. `registerColor()` names a colour for
  the whole process, so also for the other requests a server answers.
- **What is registered can be taken back**: `unregisterStyle`,
  `unregisterColor`, `unregisterArrowTip` and `unregisterDecoration`,
  which bring back a built-in of that name. `registeredColors()` is new.
  What holds for the whole process is listed in
  [Node, SSR & browser](docs/concepts/node-ssr-browser.md#what-holds-for-the-whole-process).
- `root` of a picture or a scope: the picture it is in. An extension
  that keeps something for a whole picture can keep it by that.
- A page on [writing an extension](docs/concepts/extending.md): the five
  ways into the library, and the interfaces that are there for it.
- An angle mark takes arrow tips, rounded corners and double lines:
  `pic.draw(angle(A, B, C), { style: { arrowEnd: 'to' } })`.
- The builders of circuits, gates and Petri nets take everything
  `pic.node()` does, as those of automata and ER diagrams did:
  `circuit.resistor({ rightOf: 'A', style: 'thick' })`. The types are
  `BuilderOptions` and `BuiltNode`.
- The types `LoopDirection`, `ShapeFactory`, `FactoryOptions`,
  `SymbolBuilderOptions` and `SourceSymbol`: every type in a signature
  can be imported now.
- `diamond()` and `Diamond`, which were missing next to `circle()` and
  `ellipse()`, and the types `DecorationFn`, `Attrs`, `SVGNode`,
  `SVGChild` and `ViewBoxSpec`.
- `canvas`, on a scope or a picture, TikZ's `transform canvas`:
  transforms the finished drawing, strokes and text included.
- The colour `'inherit'`: paint in the colour the scopes around have
  set, or for a postaction the item's. `fill: 'inherit'` is TikZ's bare
  `fill`.
- **Arrows in a style**, TikZ's `[->]`: `arrowStart` and `arrowEnd` in
  the style of a line, arc, path, pen statement, scope, `every` or named
  style. `every: { edge: { arrowEnd: 'stealth' } }` points every edge.
- An arrow tip of your own can be a function of the line's width, and
  `fill` works on the ring tip, `'o'`.
- `dashdotdotted`, and the densely and loosely variants of it and of
  `dashdotted`: five dash names, with presets.
- `color()` knows the CSS colour names, behind xcolor's, and reads
  `hsl()` and the space-separated `rgb()`. `color('steelblue')` threw.
- Conics, node shapes, marked paths and text along a path can be drawn
  in a `frame: 'math'` picture and a transformed scope; they threw.
- `edge.between(from, to)`: the same edge between other ends, and
  `edge.ends`, what it was drawn from and to.
- `swap` on a label, TikZ's `swap`.
- `math: true` on a label, a node and `pic.text()`: the whole text is a
  formula.
- `pointer: 'A'`, or `'A.north'`, on a callout in a picture: it points
  at that node, wherever the two are.
- [Shape reference](docs/reference/shapes.md).
- `OutlineShape`, a base class for shapes of any outline: draw it once,
  and border points, anchors, hit-testing, bounds and SVG follow.
- `fit` in `defineShape()`: how large a shape has to be to hold a text.
- Labels and pins at a shape's own anchors: `at: 'corner 2'`.
- `aspect` on a diamond, and an isosceles triangle's `apexAngle`, which
  was ignored.
- `node.extent`, the box a turned node takes up, and `node.textCenter`.
- `minDistance` on edges and `pen.to()`, TikZ's `min distance`.
- `raise`, `mirror`, `preLength`, `postLength`, `pre` and `post` on every
  decoration, `aspect` on braces, and `seed` on random steps.
- Decorations take anything with an outline: a circle, a box, a line, a
  plot.
- `pen.toPath()`: what a pen drew, to decorate, offset or clip to.
- TikZ's path operations on `path()` as on the pen: `rectangle`,
  `circle`, `ellipse`, `arc`, `grid`, `parabola`, `sin`, `cos`.
- `path.subpaths`, the pieces drawn without lifting, and
  `path.transform(t)`.
- `edge.placeLabel(label)`: where a label goes and the box it takes up.
- `path.tangentAt(t)` by distance, like `pointAt`, and
  `path.fractionAt(t)`, how far along the curve parameter `t` is.
- `anchor` on every layout, and `bounds` and `toRenderables()` on every
  result.
- `pic.add()` draws the clusters of a `layered()` graph with their
  labels, and knows their names: `pic.edge('log', 'gateway')` stops at
  the box. `{ clusters: { style, textStyle } }` styles them.
- `edge()` of a `layered()` graph takes every option an edge has: a
  label, a bend, a tip, a style of its own.
- `nodeOptions: { anchor: 'base' }` on a matrix, or on one cell, TikZ's
  `nodes={anchor=base}`: what its rows and columns line up on.
- `null` clears a cell, and `chain().node('text')` takes a text.
- **Circuit symbols and gates in two standards**: `circuitShapes` and
  `circuit` are ANSI/IEEE, `iecCircuitShapes` and `iecCircuit` are IEC
  60617, with the same names and ports; likewise `gateShapes`, `gates`,
  `iecGateShapes` and `iecGates`. `standard` sets it for one symbol.
- **Gates with any number of inputs**: `inputs: 5`, and `inverted: [1]`
  puts a bubble at the first.
- The ports `'+'` and `'-'` of a voltage source, with `.plus` and
  `.minus`.
- `em()` and `ex()`, and both in `length('2.5em', fontSize)`. The `fit`
  of a shape of your own gets the font size, to have a least size in em.
- `on` and `in` of a spy can be names: `{ on: 'A.north', in: 'lens' }`.
- `title` and `desc` on `toSVG()` and `mount()`: the drawing is one image
  of that name to a screen reader.
- `idPrefix` on `toSVG()` and `mount()`, for a page where one of several
  drawings is hidden.
- `gap` of a double line, TikZ's `double distance`.

### Fixed

- **A tree drew one node over another.** With the default
  `align: 'parent'` each level starts below its own parent, so the
  levels of two branches need not line up. A tall node in one branch was
  forgotten where it reached into the gap between a later sibling and
  that sibling's children, and the next branch could slide over it. Such
  trees come out wider now, with every node clear of the others.
- **A fitted picture cut off arrow tips** that stood out past
  everything else, as at the top of a diagram whose first line has
  an arrow: `fit` left tips out of the box. It counts each tip now, as
  wide and as long as it is meant to be, as TikZ counts a tip's hull;
  line widths are still left to `padding`, as in TikZ.
- **Text set next to a formula lost its space in SVG-to-image tools.**
  The run after `$x$` in `'$x$ in m'` begins with a space, kept by
  `white-space: pre`, which browsers read and resvg, librsvg and
  Inkscape do not. Those runs carry `xml:space="preserve"` as well.
- **A colour could add a CSS declaration to a KaTeX formula.** The
  formula's colour and size were written into its `style`, where
  `'red;background-image:url(…)'` became a second declaration, and
  with it a request to any address. They are presentation attributes
  on its `foreignObject` now, which hold one value each; the HTML
  inherits them as before.
- **Some input made the SVG string invalid XML**, so that a file or an
  `<img>` holding it did not load, though `mount` drew it:
  - a control character in a formula's TeX, which KaTeX and MathJax pass
    on: raw fragments drop what XML cannot hold, as text does;
  - an error in MathJax's output, `title="Misplaced &"`: the adapter
    escapes the `&` and `<` MathJax's serializers leave, and writes a
    browser's `&nbsp;` as `&#160;`;
  - an attribute name with a prefix, `xlink:href` among them, which no
    picture declares: it throws now, and the message says to write
    `href`. `xmlns` may only say SVG.
- **The string and the DOM could differ on whitespace.** XML reads a
  carriage return in text as a line break, and a tab or a line break
  in an attribute as a space, where `mount` kept them; `toSVG` writes
  them as character references now. A label of nothing XML can hold
  makes no empty text node in the DOM.
- **A fill pattern given by its TikZ name** (`fillPattern: 'north east
  lines'`, from JavaScript) failed with a bare `TypeError`. It names
  the value to use now: `fillPatterns['north east lines']`.
- **`pathFromSVG` read on past an error** in the data, skipping what it
  could not read, and took an arc flag other than `0` or `1` for `0`. It
  stops where a browser stops, after the last segment written in full,
  and warns where that was; data that does not start with a move gives
  no path.
- **Charts.** A tooltip named values from elsewhere for a series that
  had ended, or had no bar there. Two charts in one picture hid and
  dimmed each other's series. A `chartView` showed what its legend had
  hidden again at the next render, a `live` brush and a zoom stopped
  when the chart was drawn anew under them, and one destroyed while its
  container was being resized came back.
- `pic.draw(line, { label: 'x' })` put the label 10¹⁷ px away when the
  line was level, and the anchors of a box without width or height, other
  than along it, were as far off.
- `defineShape('dot', basicShapes.circle)` gave its name and sizing to the
  built-in circle as well. It makes a kind of its own now.
- Exported tables could be written to, for every picture that came after:
  the shape sets, `fillPatterns`, `LSYSTEMS`, `lightTheme`, `styleSheets`,
  `CONCEPT_LEVELS`, the builders. They are frozen; spread one to change it.
- `pic.node('R', circuit.resistor())` did not compile in a function that
  takes a picture over any shape set.
- **CommonJS had the library twice**: `require('@ozan.e/jikz')` was one
  bundle and its subpaths another. An arrow tip registered in one was
  unknown to the other, and a `Node` of one no `instanceof Node` in the
  other.
- **Full circles drawn as arcs were invisible**: `arc(c, r, 0, 360)`
  and the pen's `arc(0, 360, r)` end where they start, which SVG
  draws as nothing. They are drawn as half-turns. The pen also drew
  an arc past 360° on the wrong circle.
- **Leaks in `frame: 'math'`.** Scope transforms and clips, a `clip`
  style, `text` rotation, a pen label's numeric direction and the
  pen's `horizontalTo`, `verticalTo` and `lineBy` ignored the frame or
  went through it twice. `draw(plot(…))` works there instead of
  throwing.
- **`pen.rectangle()` after a drawn segment** closed back to the start
  of the statement instead of to its own corner, and a `close()` some
  way after a `rectangle`, `circle` or `grid` left the pen at the
  statement's start.
- A preaction or postaction on an item with `roundedCorners` traced the
  outline with sharp corners.
- **A registered style reset everything it did not mention**: after
  `registerStyle('brand', { stroke })`, `['thick', 'brand']` was 1px
  wide again and `filldraw(c, { style: 'brand' })` lost its fill.
- Two arrow tips could share a marker and draw each other's shape: a
  picture's own tip and the built-in of the same name on one page, two
  `rgb()` colours with the same digits, a `sep` at two line widths.
- `path.reverse()` dropped quadratic curves and arcs and joined separate
  pieces, and `path.scale(-1, 1)` left arcs bulging the wrong way.
- A later `dash` did not replace an earlier `strokeDasharray`.
- `styleToCSSString()` left out `dash`.
- `arcThrough` read points on a line as an arc of enormous radius once
  their coordinates were in the thousands; it returns `null`.
- **Edges missed the border of seven shapes**: the cloud, the
  semicircle, the circular sector, the magnifying glass, the magnetic
  tape and the two round callouts answered for a circle or a box.
  Anchors, hit-testing and what is drawn now come from one outline.
- A magnetic tape was not closed, and left part of itself unfilled; a
  cloud was not the size it was given.
- `center`, `width` and `height` in `shapeOptions` overrode the node's.
- A circuit symbol, gate or other domain shape ignored `minWidth`.
- Ports with a capital letter in their name could not be addressed.
- The text anchors of a node with `rotateText: false` turned with it.
- **`fit: true` cut off edges and their labels**: it counted an edge's
  two ends, not the curve, the corners or the text.
- **`every: { text: { fontSize } }` did not size nodes**, so larger text
  ran over its border. It also beat the `textStyle` of a node brought in
  with `add()`.
- **`shortenStart`, `shortenEnd` and `shortenPath` moved the ends of a
  curve, an arc or a corner off the line.** They cut along it.
- `subPath()` turned curves and arcs into polylines, and the length of a
  curve was a few percent out.
- `path.length` and everything placed along a path took the closing line
  of a later piece to the start of the first.
- **Operations on a path in several pieces** joined them:
  `offsetPath`, `smoothPath`, `subdividePath`, `shortenPath`,
  `joinPaths` and the decorations work on each, and a closed piece stays
  closed. `joinPaths` dropped arcs.
- `roundedCorners` skipped a path that has a curve in it. Corners between
  a line and a curve are rounded too.
- `offsetPath` left gaps and spikes at corners.
- A path scaled unevenly kept the old tilt of its turned arcs.
- `path.tangentAt()` was an estimate, off near corners.
- `pen.cos()` was a lopsided wave.
- `footprints()` with a fill and no stroke drew a blob instead of feet,
  and both feet were right ones.
- **`pathPicture`** painted a gradient, a pattern or a shadow again over
  the picture, and gave two elements the same `id`.
- `textAlongPath(…, { side: 'right' })` turned the guide into a hundred
  short lines.
- Labels left room for a formula's TeX source, not for the formula.
- A label that is one formula ignored `textAnchor` and
  `dominantBaseline`.
- **`coordinates: 'brandes-koepf'` put nodes on top of each other** in
  graphs with nodes joined to nothing: 48 pairs in 100 random graphs of
  60 nodes.
- `layered()` never reordered its last level, so edges into it crossed
  more than they had to: 5% fewer crossings, and 21% fewer where edges
  have weights.
- Leaves of no size were all put in one place by `tree()`.
- A tree some 1,500 levels deep, or a long cycle in `layered()`, ran out
  of stack.
- `pic.add(chainFrom(pic.getNode('A')!)…)` threw, as `A` was there
  already.
- `graph().edge('a', 'typo')` threw a `TypeError` that named nothing.
- `anchor: 'base'` and the other text anchors place a node; they threw.
  `outerSep` counts for a node placed by its anchor, as in TikZ.
- Two spies on one picture, or one on a picture with `id`s, repeated
  those on the page, and each further spy copied all lenses before it.
- `mindmap()` threw when two concepts had the same text.
- `fit: true` cut off the arrows of an LED and the arm of an open switch.
- A ground symbol did not change with its `height`.
- The exclusive line of an XOR gate was crossed by its inputs.
- **Two definitions could share an id**, and so a fill or a tip: colours
  like `rgb(1,20,30)` and `rgb(120,30)`, two patterns of your own with
  one name, radial gradients with another centre. An `rgb()` colour in a
  pattern painted it black, as its id was no good in a `url()`.
- **A flat line with a shadow or a fading was not drawn at all**, and a
  fading cut off half of a line at its box. The shadow of a low box was
  cut off below.
- `ballColor: 'red'`, and any colour but a hex one, gave no ball but a
  flat disc.
- What a `Paintable` has the renderer draw, such as the text of an angle
  mark, is in its group, under its `className` and `id`. A `Paintable`
  that calls itself `type: 'circle'` paints itself.
- The text of an angle mark has its `fontStyle`.
- Colours in gradients, patterns and formulas are escaped, and the names
  of attributes and elements checked, so neither can end up as markup.
- A control character in a text made the whole SVG unreadable.
- A number with many decimals was rounded in an `id`, a class or a
  `data-*` value too.
- Coordinates like `1.2e-15`, left over from a sine, are written as 0, so
  the output no longer depends on the JS engine there.
- `SVGRenderer.clear()` lost the canvas transform and the group of
  `panZoom`, and with them all that was drawn afterwards.
- Lifting one finger after a pinch made the drawing jump.

## 0.10.2 — 2026-12-15

### Fixed

- **A label mixing text and math leaked its `$` delimiters.**
  `CuSO$_4$` or `time $t$` was routed whole to the math renderer,
  which typeset the dollar signs as ordinary characters. Such a label
  is now set as runs: text as `<text>`, each `$…$` (or `$$…$$`,
  display style) through the math renderer, side by side, in the
  label's font and ink. It breaks at `\n`, wraps to a node's
  `textWidth` (never inside a formula, nor between a formula and text
  it touches), and follows `align`, `textAnchor` and
  `dominantBaseline` as plain text does. Text and formulas share a
  baseline, so the 4 of `CuSO$_4$` hangs below the text. Nodes
  auto-size it from its body, without the delimiters. Pinned as a
  known defect since 2026-09-15.
- **Prices were formulas.** `from $5 to $10` was typeset as math.
  Inside a longer label a `$…$` is now math only where it reads as
  math: no space just inside either `$`, no digit right after the
  closing one. `\$` is a literal dollar sign, and a `$` with no partner
  is text. A label that is `$…$` end to end is a formula, as before.
- **`sloped` was ignored on math labels**, on edges and on drawn
  paths.

### Added

- `MathRenderer.measure` may return a `depth`: how far the formula's
  box reaches below its baseline, px. `mathjaxAdapter` reports it. An
  adapter that does not has its formulas centred on the line of a
  mixed label.

### Changed

- Math labels on edges default to 12 px, the size of every other edge
  label; they were 14. `style: { fontSize: 14 }` on the label keeps
  the old size.
- A node's `textWidth` no longer makes room for wrapping a label that
  is a single formula, which is always painted on one line.
- Docs: the TikZ support matrix listed `mindmap` twice (once as
  missing); the contributing guide said six subpaths where there are
  thirteen.

## 0.10.1 — 2026-10-01

### Fixed

- **A tooltip in a small chart landed on the pointer.** Placement
  tried below the pointer, then above, and when neither fitted in the
  chart's container it clamped the tooltip to the container's edge —
  back across the pointer's row, and in a box narrow as well as short,
  over the pointer itself. An 88px sparkline with a 64px tooltip did
  this at every position. The tooltip now sits beside the pointer
  always: when neither side fits it takes the roomier one and
  overflows.

### Added

- **`tooltip: { overflow: 'auto' | 'clamp' | 'escape' }`.** `'escape'`
  moves the tooltip to `document.body`, fixed to the viewport and kept
  on screen; `'clamp'` keeps it in the container; `'auto'` (default)
  escapes exactly when the container cannot always seat the tooltip
  beside the pointer (less than twice the tooltip plus its offset,
  either way). An escaped tooltip keeps its theme — the
  `--jikz-tooltip-*` variables and swatch colours are resolved in the
  container and carried along. `placeTooltip()`, `tooltipFits()`,
  `TooltipBounds`.

## 0.10.0 — 2026-10-01

What the first app built on `@ozan.e/jikz/dataviz` asked for, and a
review of math rendering. The app's evaluation ribbon — 165 lines of
hand drawing — is forty lines of spec on this release: a function
axis, a sign-split area, a cursor, a click handler and a streaming
update. A minor: themes, function axes, `above`/`below`, the cursor,
`chartDomains` and the tooltip variables are new surface, and four
defaults change what is drawn — tick steps, the zoom clip, the zoomed
y range, and the colour of math.

### Upgrading to 0.10

| 0.9 | 0.10 |
|---|---|
| `ticks: n` rounded the step once; four ticks asked for on a padded range could yield one | the step is searched for the count nearest `n`; `about: 'heckbert'` keeps the old rounding |
| `chartView` with `zoom`/`brush` drew the whole series past the axes | it clips to the plot area; `clip: false` in the spec opts out |
| a zoomed `chartView` kept the full data's y range | an auto y axis rescales to the window; `zoomY: 'full'` keeps it |
| labels and hits on a `clip: true` frame ignored the clip | off-plot labels, reference labels and hits are dropped |
| the tooltip was painted with inline hex | its colours are CSS variables with the theme as fallback |
| `chartView.update()` replayed the enter animation | it does not; `update(spec, { enter: true })` replays it |
| math was black, or whatever the page's CSS `color` was | it takes the colour plain text has in its place: `textStyle.fill`, else the pen, else black |
| clip paths were `jikz-clip-0`, `-1`, … | `jikz-clip-<hash of the path>`; the same for text paths |
| `frame.xScale` kinds: linear, log, time, band | plus `'function'` |

### Added

- **Themes.** `theme: 'light' | 'dark' | { base, …roles }` on
  `axes()`, `chart()`, `legend()`, `pie()` and `sparkline()` — every
  ink that is not a series colour: axes, grids, tick/label/legend
  text, legend frame, reference marks, the canvas `surface` gaps and
  rings are cut in, candles, the brush strip and `accent`, the
  tooltip, and the default style sheet (`varyHueDark` for dark). The
  frame carries it (`frame.theme`), so `attachChart` and `chartView`
  theme the overlay from the same option. `lightTheme` is
  byte-identical to 0.9's output; `darkTheme`, `resolveTheme()`,
  `ChartTheme`, `ThemeSpec` are exported.
- **A tooltip a host can restyle.** Its colours are CSS custom
  properties (`--jikz-tooltip-bg`, `-text`, `-muted`, `-border`,
  `-shadow`) falling back to the theme, so no `!important` is needed
  against the inline style; `tooltip: { unstyled: true }` emits layout
  only. The SVG overlay parts were always attributes, which plain
  rules outrank — their class names are now documented.
- **`zoomY`** on `chartView`: `'visible'` (default) rescales an auto y
  axis to what shows in the zoomed window — the samples in it and a
  line's height where it crosses the window's edges, so a spike just
  outside does not set the range — with stacks, baselines and nice
  ticks as `chart()` would work them out; `'full'` keeps the whole
  range. `windowSamples()` is exported.
- **`minTicks`** on an axis, and `NiceTicksOptions` (`exact`,
  `minTicks`) as `niceTicks`' fifth argument; `about: 'heckbert'`.
- **A custom axis function.** `scale: { forward, inverse? }` on an
  axis — TikZ's axis `function`, of which `logarithmic` is a preset:
  positions are linear in `forward(value)`. Its auto ticks are round
  data values spread evenly **on the page** (`spreadTicks()`), not in
  data units, so a sigmoid's do not bunch at the ends; `inverse` is
  optional, a monotone `forward` being inverted numerically.
  `functionScale()`, `AxisFunction`, scale kind `'function'`.
- **`chartDomains(spec)`** — a chart's x and y domains without
  drawing it (`axisDomain(options)` for one axis). `chartView` uses
  it for the data extent and the zoomed y range, so a render is one
  chart build where it was up to three.
- **Mark rings.** `marks: { name, size, ring }` and `referenceDot`'s
  `ring`: a band of the theme's `surface` round a filled mark, drawn
  outside it (`paint-order`), so `size` stays the visible dot.
  `ChartMarkSpec`.
- **`cursorStyle`** — `{ stroke, width, dash }` for the cursor line.
- **Themes of CSS variables** are a documented, tested pattern: a
  role may be `var(--…)`, and the chart follows the host's theme
  switch live.
- **Sign-split paints.** `above` / `below` on `line()`, `area()` and
  `chart()` series, split at `baseline`: each side is the whole
  series clipped to its half-plane, exact for any interpolation. A
  half changes only what it names: `fill` the area, `stroke` the line
  and its marks.
- **A cursor.** `cursor` / `cursorDots` on `attachChart`, and
  `controller.setCursor(x)`: a line that stays at an x value, with a
  dot on each series' sample there, painted into the overlay with no
  re-render. `chartView` has `setCursor` and keeps it across renders.
- **Streaming updates.** `chartView`'s `update()` keeps the hover
  under the pointer as well as the zoom, hidden series and cursor;
  `batchUpdates: true` coalesces updates to one render per animation
  frame, with `flush()`; the data's extent is measured without a
  second visible render.
- `frame.clipped`.

### Changed

- **`ticks` is honoured.** `niceTicks` searches the strategy's round
  steps for the one whose tick count on the axis is nearest the
  request — counted inside an `exact` domain, on the widened one
  otherwise — instead of rounding the rough step once through fixed
  thresholds. A tie goes to the plainer rung, then to the step that
  widens the range least. `'standard'` gains TikZ's 2.5 rung, taken
  only when it is clearly nearer the count, so the common defaults do
  not move: [0, 100] at five ticks is still 0, 20, …, 100. What
  moves: a padded [1460, 1560] at `ticks: 4` gets 1475…1550 instead of
  two ticks at 50; `ticks: 8` on [0, 100] gets six ticks instead of
  eleven; an axis no longer widens further than its step needs (data
  1…7 at `ticks: 7` runs 1…7, not 0…8).

- **Bars and candles get room on a continuous axis.** `chart()` pads
  an auto x domain by half the smallest gap for bar and candlestick
  series, so the first and last no longer straddle the plot's edges.
  The old tick rounding over-widened the axis and hid this.

### Fixed

- **`chartView` zoom and brush drew past the axes.** A zoom re-renders
  with a narrower x domain, but nothing clipped and every sample was
  drawn: a series zoomed to a fifth of its range ran four plot-widths
  past the axes, the fitted viewBox grew 4.3× to hold it, and the
  chart shrank to match. A view with `zoom` or `brush` now clips from
  its first render.
- **Labels ignored the clip.** Direct labels, value labels and
  reference labels are drawn outside the clip on purpose (an end label
  sits past the plot edge) — but that also drew them for samples far
  off the plot, which inflated the fit just the same. On a clipped
  frame they are now skipped when their anchor is off the plot area;
  `labelInData: 'start' | 'end' | 'max' | 'min'` choose among the
  samples in view; a reference area's label centres in the part that
  shows.
- **`hitTest` returned off-plot samples** on a clipped frame, putting
  the active dot and crosshair outside the axes near an edge.
- **A drag's trailing click reached `onClick`.** The click event that
  ends a zoom selection or a brush drag is swallowed by the view.
- **(core) Two pictures on one page shared clip ids.** Clip paths and
  text paths were named by a per-picture counter — `jikz-clip-0` in
  every picture — and ids are document-wide: `url(#jikz-clip-0)`
  resolves to the first one, so the second picture on a page was
  clipped by the first one's shape (and its text rode the first one's
  path). Both are named by a hash of their path data now, like
  gradients and patterns already were: equal content shares a
  definition, different content never meets. Output ids change
  (`jikz-clip-<hash>`).
- **`mathjaxAdapter` rendered nothing with real MathJax.**
  `MathJax.tex2svg` returns its SVG inside an `<mjx-container>`, and
  the adapter inlined that wrapper as it came — an HTML element inside
  an SVG tree, so the formula measured 0×0 in every browser; with no
  `measure`, every box was the 200×50 default besides. Its tests faked
  `tex2svg` with a bare `<svg>`, which is how it shipped. The adapter
  now keeps the formula's own `<svg>` (from the element or from
  serialized markup), lets it fill the box, measures that box from
  MathJax's `ex` size, and converts each formula once. The cookbook
  build uses this public adapter now instead of a private one, and a
  test runs `mathjax-full` itself against it.
- **The gallery showed raw `$...$` on every math label.** The docs
  site loaded KaTeX from a CDN `<script>` and relied on jikz reading
  the global — the fallback 0.9 removed. The theme now bundles KaTeX
  and calls `setDefaultMathRenderer(katexAdapter(katex))`; a test
  renders the gallery through that same call and fails if any example
  is left showing its dollar signs.
- **Math took its colour from the page, not the picture.** KaTeX's
  HTML inherits CSS `color` and MathJax's glyphs are
  `fill="currentColor"`, so on a dark-themed page a formula went pale
  on a light node while the plain text beside it stayed dark. A math
  label now carries the colour plain text has in its place — the text
  fill, else the pen, else black — as `color` on the embedding; the
  no-renderer fallback follows the same rule instead of always being
  black. A node's math also takes the node's `textStyle.fontSize`,
  which it was already measured with, and an edge label's math the
  edge's `textStyle`. Markup of every math label changes by one
  attribute.
- Docs: two pages passed a `textRenderer` option that never existed
  (it is `mathRenderer`), and one said a CDN global "also works".

## 0.9.0 — 2026-10-01

0.9 settles the vocabulary before 1.0 freezes it. It is one breaking
release rather than several: every call takes one option bag, every
label is the same `Label`, every piece of text is styled by the same
`TextStyle`, style names are strings anywhere a style goes, and the
root import is the core vocabulary only. The migration is mechanical;
`scripts/codemod-0.9.ts` is the exact one the repository ran on its
own examples, tests and docs, and the table below is what it does.

### Upgrading to 0.9

| 0.8 | 0.9 |
|---|---|
| `pic.node('A', { at, shape }, { style, textStyle, className })` | `pic.node('A', { at, shape, style, textStyle, className })` — one bag |
| `pic.edge(a, b, { bendAngle }, { style })` | `pic.edge(a, b, { bendAngle, style })` |
| `pic.edge(a, b)` drew a stealth arrow | draws a plain line, as `\draw (a) -- (b)`; write `arrowEnd: 'stealth'` (or `'->'`) for the arrow. Layout builders' edges too: pass `edgeOptions: { arrowEnd }` |
| `label: 'x', labelPos: 0.3, labelOffset: -8` on an edge | `label: { text: 'x', pos: 0.3, offset: -8 }`; several: `labels: [...]` |
| `labels: [{ text, at, options: { fontSize, style: { stroke } } }]` | `labels: [{ text, at, style: { fontSize, fill } }]` |
| `pen.label('x', { options: { fontSize } })` | `pen.label('x', { style: { fontSize } })` |
| `pic.text(p, 'x', { fontSize: 10, style: { stroke: c } })` | `pic.text(p, 'x', { style: { fontSize: 10, fill: c } })` |
| `NodeLabel`, `DrawLabel` types | `Label`; `TextStyle` for `textStyle`/`label.style`/`text().style` |
| `textWidth`/`textHeight` as measurement overrides | `textWidth` is TikZ `text width` (wrapping); pin a size with `width`/`height` |
| `'fill-opacity'`, `'stroke-opacity'` keys | `fillOpacity`, `strokeOpacity` |
| `borderRadius` (rectangles only) | `roundedCorners` (any path) |
| `clip: { shape: 'circle', cx, cy, r }` | `clip: circle(point(cx, cy), r)` — any shape, path or node |
| `import { thick, red } from '@ozan.e/jikz'` | `from '@ozan.e/jikz/styles'` |
| `import { circuit, gates, chart, petri } from '@ozan.e/jikz'` | `from '@ozan.e/jikz/circuits'`, `/gates`, `/dataviz`, `/petri` |
| unknown style name → `console.warn` and skip | throws `JikzError` (`code: 'unknown-name'`) listing what is known |
| `applyPreset('nope')` → `{}` with a warning | throws |
| `catch (e) { /* e.message */ }` | every jikz error is a `JikzError` with a `code`; `AnchorError` extends it |
| `console.warn` from the library | `setWarningHandler(fn \| null)` to redirect or silence |
| `frame.xScale(v)` (dataviz) | `frame.x(v)` — `Scale` is an object with `map`/`invert`/`ticks` |
| `frame.area` (the plot rectangle) | `frame.plotArea` — `frame.area()` is now the area series builder |
| a NaN sample in a line series was skipped and bridged | it breaks the line; `connectGaps: true` bridges |
| unstyled dataviz series drew 1px black lines and slate bars | they take the style sheet's colour and a 2px line; `styleSheet: null` for the old ink |

### Breaking

- **One option bag per call.** `pic.node(name, options)` and
  `pic.edge(from, to, options)` take their render keys — `style`,
  `textStyle`, `className`, `id`, `attributes`, `animate` — in the
  same object as their geometry, as a TikZ statement takes one option
  list. The third/fourth positional argument is gone.
- **One `Label`, one `TextStyle`.** `NodeLabel` and `DrawLabel` are
  now the single `Label` (`text`, `at`, `distance`, `frame`, `pos`,
  `offset`, `style`), used by node `labels`, edge `label`/`labels`,
  the draw verbs and the pen. A label's `options: TextOptions` is
  `style: TextStyle` (`fill`, `fontSize`, `fontFamily`, `fontWeight`);
  so is a node's `textStyle` and `pic.text()`'s `style`. Edges carry
  `labels: Label[]` and `Edge.labelPoint(label)`; `labelPos` and
  `labelOffset` are the label's `pos` and `offset`.
- **Edges draw no arrow by default**, matching `\draw (A) -- (B)`.
  `arrow()` still adds one; so does `arrowEnd: '->'`.
- **Style keys have one spelling.** The `'fill-opacity'` and
  `'stroke-opacity'` aliases are gone; `borderRadius*` is
  `roundedCorners` and rounds any path, not just rectangles; `clip`
  takes a shape instead of a descriptor.
- **Unknown style names throw** instead of warning, with the known
  names in the message — like unknown shapes and tips always did.
- **The root import is the core vocabulary.** The extension modules
  and the preset objects moved to their subpaths (`/circuits`,
  `/gates`, `/dataviz`, `/petri`, `/styles`), so `red`, `double`,
  `wire` and forty other short names no longer sit in the root
  namespace.

### Added — datavisualization, the whole extension

`@ozan.e/jikz/dataviz` grew from axes, three series kinds and a
static legend into the chart library the plan in
`implementation-plans/2026-09-30-dataviz-parity-and-interaction-plan.md`
describes: a chart model with hit-testing, style sheets, band, log
and time axes, grouped and stacked bars, areas, candlesticks,
reference marks, sparklines, pies, an interactive layer (tooltip,
crosshair, legend toggles, zoom, brush, responsive) and enter
animations. The sections below are its phases, in the order they
landed.

### Added — the dataviz chart model (dataviz phase 0)

The groundwork for tooltips, crosshairs, legend toggles, brush and
zoom (`implementation-plans/2026-09-30-dataviz-parity-and-interaction-plan.md`):

- **`Scale` is an object**, not a bare function: `kind`, `domain`,
  `range`, `map(v)`, `invert(px)`, `ticks(count)`, `format(v)`.
  `linearScale(domain, range, { format })` returns one;
  `frame.invertX()`/`invertY()` and `frame.contains(p)` read through it.
  **Breaking** for anyone who called `frame.xScale(v)` directly —
  write `frame.x(v)` or `frame.xScale.map(v)`.
- **The frame remembers its series.** Every builder takes `id` and
  `label`; `frame.series` and `frame.seriesById(id)` return
  `SeriesRecord`s (kind, style, samples in data and picture space).
  Every painted element carries `class="jikz-series jikz-series-<id>"`
  and `data-series`; marks and bars add `data-index`. `chart()` series
  specs take `id` too. Duplicate ids throw.
- **`frame.hitTest(p, { mode, maxDistance, ids })`** — the samples
  nearest a picture point, per series along x or y, or the single
  nearest in the plane. Pure and node-tested.
- **Records as data.** Series builders and `chart()` accept
  `{ rows, x, y }` with field names or accessor functions beside
  `[x, y]` pairs; `Date`s become epoch ms. `toSeries()` is exported.
- **A gap breaks the line.** A non-finite sample now splits a line
  series into runs (TikZ `outlier`, recharts `connectNulls={false}`)
  instead of being skipped and bridged. `connectGaps: true` restores
  the bridge. **Breaking** in output for series with NaN samples.
- `ChartFrame`'s constructor takes one `ChartFrameInit` bag.
  `FrameLineOptions`/`FrameScatterOptions` no longer accept path
  `label`/`labels` — on a series, `label` is the legend label.

### Added — dataviz style sheets and legend layout (dataviz phase 3)

- **Style sheets.** `styleSheet` on `axes()`/`chart()` — TikZ's
  mechanism with TikZ's names: `varyHue` (default), `varyHueDark`,
  `strongColors`, `shadesOfBlue`, `shadesOfRed`, `grayScale`,
  `varyDashing`, `varyThickness`, `crossMarks`, `oMark`, `starMark`,
  `dotMark`, a `{ colors, dashes, widths, marks }` value, or an array
  to compose; `null` for none. Series without a `style` take the
  slot's paint by kind; a series' own `style` layers over the slot.
  The default palette is eight CVD-validated hues in fixed order; a
  ninth series wraps with a dash pattern and a warning. `styleSheets`,
  `resolveStyleSheet`, `slotOf`, `VARY_HUE`, `VARY_HUE_DARK` are
  exported; `SeriesRecord` gains `mark`.
- **Legend grids and placement.** `legend()` takes `columns`/`rows`,
  `fillOrder` (`'downThenRight'` | `'rightThenDown'`), `columnGap`,
  `textStyle`. `chart()` legends take `place`: the inside corners and
  sides, `eastOutside` and the other outside placements, and the
  `above`/`below`/`left`/`right` aliases; outside legends clear the
  axis decorations (`frame.outerArea`) and are unframed by default;
  above/below lay out in one row. Entries with an `id` (set by
  `chart()`) tag their swatch and label with
  `jikz-legend-entry jikz-legend-<id>` and `data-series`.
- **Designer defaults.** Series lines 2px; scatter marks 8px, line
  marks 6px; axes 1px recessive slate; tick labels secondary ink, axis
  and legend labels primary ink; `textStyle` on `axes()`. **Output
  changes** for every chart (four example snapshots).

### Added — dataviz series parity and the chart staples (dataviz phase 2)

- **Band axes.** `categories` on an axis makes it categorical: one
  equal band per name, ticks labelled with the names, string samples
  (`['Q1', 42]`, or records) resolving to their band. `bandScale()`,
  `Scale.categories`/`bandwidth`, `toSeries(data, categories)`,
  `toNumber()`.
- **Grouped and stacked bars.** `bars()` takes `group: { index,
  count }` and `stack`; `chart()` groups unstacked bar series side by
  side automatically, stacks by `stack`, and widens y to the stack
  totals (`stackedDomain()`). Canvas gaps of 2px between grouped
  columns and stacked segments. Per-bar `style` functions.
- **`area()`** with `baseline` and `stack` (stacked areas by
  increments); the stroke is the top edge alone. `interpolation`
  (`linear`/`smooth`/`step`/`stepBefore`/`stepAfter`) and `closed` on
  lines; `interpolatePath()`/`stepPoints()` exported.
- **`fn()`** (TikZ's `function` format), **`candlestick()`** (TikZ's
  `candle stick plot`), **`errorBars()`**, per-point `style` on
  `scatter()`.
- **Reference marks**: `referenceLine`, `referenceArea`,
  `referenceDot` on the frame.
- **Direct labels**: `labelInData` (TikZ `label in data`) and
  `valueLabels` on every series builder and `chart()` spec.
- **`sparkline()`** (TikZ's `datavisualization.sparklines`) and
  **`pie()`** (pie/donut with sheet colours, canvas gaps, inside/outside
  labels, a result a `legend()` can be built from).
- `chart()` series kinds `'area'` and `'candlestick'`; `SeriesRecord`
  gains `stack`; `SeriesKind` gains `'area'` and `'candlestick'`.
- **Breaking:** `ChartFrame.area` (the plot rectangle) is now
  `plotArea`, freeing `area()` for the series builder;
  `ChartFrameInit.area` likewise.
- **Fixed (core):** `fit` measured bare text as centred whatever its
  `textAnchor`/`dominantBaseline`, so a start-anchored label at the
  right edge lost half its width to the viewBox. Bounds now follow the
  anchors; a few example snapshots shift by a text width.
- Gallery: `bar-chart` and `chess-rating-chart` rewritten on band
  axes, grouping and reference lines; new `stacked-area-chart`,
  `candlestick-chart`, `pie-chart`, `sparklines`.

### Added — dataviz axis parity (dataviz phase 1)

- **Logarithmic axes.** `logarithmic: true` on an axis — TikZ's
  `logarithmic` with `exponential steps`: decades as major ticks, 2…9
  as minor ticks, domains widened to whole decades, `10ⁿ` labels for
  big and small decades; `chart()` drops non-positive samples from the
  auto domain. `logScale()`, `logTicks()`, `formatLogTick()`.
- **Minor ticks and grids.** `minorTicks: n` (TikZ `minor steps between
  steps`), `grid: 'major' | 'minor' | 'both'`, `minorTickSize`,
  `minorGridStyle`; `frame.xMinorTicks`/`yMinorTicks`;
  `minorTicksBetween()`.
- **Tick placement.** `alsoAt` (TikZ `also at`), `includeValue` (TikZ
  `include value`), `padding` in data units, and `about` snap presets
  (`'standard' | 'decimal' | 'half' | 'quarter' | 'int'`, TikZ's `about
  strategy`) on `niceNumber`/`niceTicks` too.
- **Axis systems.** `axisSystem: 'schoolBook'` — axes through the
  origin with arrow tips, centred ticks, end labels and one 0; and
  the pieces separately: `tickSide: 'outer' | 'inner' | 'both'`,
  `labelStyle: 'standard' | 'end'`.
- **Tick labels.** `labelEvery`, `rotateLabels`, `stackLabels` (TikZ
  `stack`).
- **`clip: true`** on `axes()`/`chart()`: everything drawn through the
  frame lands in a scope clipped to the plot area.
- Gallery: `log-axis-chart`, `school-book-plot`.
- Not included, on purpose: a second y axis (two measures on two scales
  read as a false correlation; use two charts) and TikZ `upright
  labels` (jikz's y label is already upright).

### Added — dataviz time axes (dataviz phase 4)

- **`time: true` axes.** Samples as epoch ms or `Date`s; ticks on
  calendar boundaries from a seconds-to-years interval ladder
  (`chooseInterval`, `floorTime`, `offsetTime`, `timeTicks`); the
  domain widened to the enclosing boundaries unless `exact`;
  multi-scale labels (`formatTime`: year → month → day → `HH:mm` →
  `HH:mm:ss`) through `Intl.DateTimeFormat`, UTC by default,
  `{ timeZone: 'local', locale }` otherwise. `timeScale()` exported;
  `domain`, `tickValues` and `alsoAt` accept `Date`s on every axis.
- Gallery: `time-series-chart`.

### Added — the dataviz interactive layer (dataviz phase 5)

- **`attachChart(svg, frame, options)`** — tooltip (HTML, beside the
  pointer, axes-formatted, `format` for your own), crosshair, active
  dots, hover highlight of legend rows, legend click to hide/show a
  series; `hover(at)` for linked charts, `highlight`, `setVisible`,
  `toggle`, `clientToUser`, `overlay`, `destroy`. A thin DOM adapter
  over `frame.hitTest` and the `data-series` tags; pan/zoom aware.
  `axes()` now appends an empty `jikz-chart-overlay` group
  (`frame.overlayClass`) for it — **every chart's output gains one
  `<g>`** (14 example snapshots).
- **`chartView(container, spec, options)`** — the stateful loop:
  `zoom: 'x'` (drag to zoom, double-click to reset), `brush` (a strip
  with a window and handles under the axes), `responsive`
  (`ResizeObserver`), `update(spec)` with zoom and hidden series
  persisting, `setDomain`, `resetZoom`, `destroy`.
- `seriesColor(record)` exported; `viewBoxOf`, `viewportTransformOf`,
  `defaultTooltip` too.
- Gallery: `interactive-chart`.

### Added — dataviz enter animations (dataviz phase 6)

- **`enter`** on every series builder, on `chart()` series specs and
  on `chart()` itself (staggered): `'draw'` (lines and area edges
  draw themselves in via `pathLength="1"` + `stroke-dashoffset`; area
  fills fade up), `'grow'` (bars from their baseline), `'fade'`; with
  `dur`, `delay`, `easing`, `stagger`. Emitted as SMIL through the
  `animate` render option, so static SVG output plays it and SMIL-less
  renderers show the final state. `chartView` plays it on the first
  render and after `update()` only. `parseDuration`, `enterKeyframe`,
  `fadeIn`, `drawIn`, `growIn`, `staggered` exported.
- **Fixed:** a string sample naming a category that appears more than
  once in the axis (month initials, say) silently resolved to the first
  match, piling bars onto the wrong band; it now throws with the
  indices to use instead.
- Gallery: `animated-chart`.

### Added — the rest of the extension backlog (Phase 4, second batch)

- **Fadings**, TikZ's `fadings` library, as the `fading` style key and
  `scope({ fading })`: `west`, `east`, `north`, `south`, `fade out`,
  `fade in`, `circle with fuzzy edge` — pgf's own ramps — or custom
  `{ type: 'linear' | 'radial', stops }`. An SVG `<mask>` in
  object-bounding-box units, one def per distinct ramp.
- **`footprints()` and `shapesAlongPath()`**, TikZ's
  `decorations.footprints` and `decorations.shapes`, as marks riding
  the path (`MarkedPath`) — feet `human`, `bird`, `gnome` at the
  library's `foot length`, `stride length`, `foot sep`, `foot angle`.
  Guides may now be lines as well as paths.
- **`@ozan.e/jikz/spy`** — TikZ's `spy`: `spy(pic, { on, in,
  magnification, size, shape })` replays what the picture holds into a
  lens, clipped and scaled about the watched point, with the outlines
  and connection of `spy using outlines, connect spies`. The seam is
  the new `ItemContainer.include()`, which replays items as they are.
- **`@ozan.e/jikz/projection`** — TikZ's `3d` / tikz-3dplot main
  coordinates: `tdplot(θ, φ, unit).point(x, y, z)`, explicit unit
  vectors with `projection({ x, y, z })`, `axes()`. A projection and
  nothing more, as TikZ's is. This lifts the parser plan's "not-yet"
  refusal on 3D coordinate systems to "unbuilt in the grammar".
- **`@ozan.e/jikz/mindmap`** — TikZ's `mindmap`: `mindmap(pic, spec,
  { at, scale, grow })` lays concepts out by level (`CONCEPT_LEVELS`
  carries the library's sizes, distances, sibling angles, text widths
  and fonts), fans children, and paints `connectionBar()`s — the
  circle connection bar with its parent-to-child colour gradient.
- Gallery: `spy-magnifier`, `projection-cube`, `mindmap`,
  `fadings-footprints`.

### Added — four more TikZ libraries (Phase 4)

- **`@ozan.e/jikz/angles`** — TikZ's `angles`: `angle(A, B, C, {
  radius, eccentricity, label })` and `rightAngle()` are one
  `Paintable` value each: handed to `draw`, `fill` or `filldraw`, the
  wedge takes the fill, the arc the stroke and the label sits at
  `eccentricity × radius` on the bisector, exactly as the pic does.
  Swept counter-clockwise on the page from `B→A` to `B→C`; maps into a
  math-frame picture. This settles the pics question from the review:
  a pic is a value you hand to a verb, and split paint is the
  `Paintable` seam — no new mechanism.
- **`@ozan.e/jikz/automata`** — TikZ's `automata`: `automata.state()`
  (2.5em circle), `accepting: true` (a `DoubleCircle`), `output`
  (circle split), and `initialArrow(pic, name, { where, text,
  distance })` / `acceptingArrow()` for the arrows the library draws
  after the node, "start" at the tail and 3ex outside.
- **`@ozan.e/jikz/er`** — TikZ's `er`: `entity`, `relationship`,
  `attribute` at the library's minimums and `keyAttribute` in italics
  (`TextStyle.fontStyle` is new).
- **`@ozan.e/jikz/turtle`** — TikZ's `turtle` and
  `lindenmayersystems`: a `turtle()` with `forward`/`back`/`left`/
  `right`/`home` plus pen and stack, and `lsystem(system, { iterations,
  step })` with the classic systems in `LSYSTEMS`. Both return a
  `Path`.
- `FrameMappable`: an extension object with `mapFrame(frame)` is
  mapped into a math-frame picture like the built-in geometry.
- The ext builders pass the picture's placement keys through, so
  `er.relationship({ rightOf: 'student' })` reads as `right=of`.
- Gallery: `angle-marking`, `dfa-acceptor` and `koch-snowflake` now use
  the libraries; `er-diagram` and `lsystem-plant` are new.

### Removed — nothing deprecated ships at 1.0 (Phase 3)

- The legacy math-convention accessors on `Circle` and `Ellipse`
  (`.north`, `.south`, `.east`, `.west`, `.northeast`, …) — use
  `anchor('north')` (screen convention, like every other shape) or
  `pointAt(angle)`.
- `DASH_PATTERNS`, `dashPatternToSVG` and the `DashPattern` type — the
  `dash` style field with TikZ's names is the replacement.
- The `KaTeXOptions` alias — it was `MathRendererOptions`.
- Reading KaTeX from `globalThis.katex` — inject a math renderer
  (`picture({ mathRenderer })` or `setDefaultMathRenderer`).

### Added — the 1.0 gates (Phase 3)

- **A committed API report.** `api-report/jikz.api.md` lists every
  export of the root and of each subpath with its declaration;
  `npm run api:check` regenerates it and fails when it differs, and CI
  runs that, so an accidental export, removal or signature change fails
  the build the way a snapshot does for output. `npm run api:update`
  accepts a change on purpose.
- **A deprecation window**, written down in CONTRIBUTING: deprecated
  in a minor with a `@deprecated` tag naming the replacement, removed
  in the next major, never in a minor or a patch.
- `npm run test:coverage` (v8), run informationally in CI.
- A test that every `@ozan.e/jikz/<subpath>` the docs mention is an
  `exports` entry.

### Added — TikZ semantics (Phase 2)

- **The math frame.** `picture({ frame: 'math', unit: cm(1) })`
  writes a picture in TikZ's frame — y up, counter-clockwise angles,
  `A.90` the top, coordinates in centimetres — and maps every point,
  angle and numeric anchor to screen space once, at insertion. The
  geometry a picture holds, and what `resolve()` returns, stay screen
  px; rendering does not change, so text stays upright and stroke
  widths stay absolute. Lengths given as options (`width`, `innerSep`,
  `distance`) are px, as TikZ keeps `line width` absolute. Geometry
  objects handed to `draw()` map too (points, lines, circles,
  rectangles, polygons, arcs, ellipses, paths); plots and node shapes
  say they cannot. `pic.point(x, y)` and `pic.length(v)` map by hand.
  `polar(θ, r)` reads as TikZ's `(θ:r)` in a math-frame picture.
- **The pen's TikZ path operations.** `rectangle(corner)`,
  `circle(r)`/`ellipse(a, b)`, `arc({ start, end | delta, radius |
  xRadius, yRadius })` in TikZ's center form, `grid(corner, { step
  })`, `parabola(end, { bend })`, `sin(end)`, `cos(end)`, and
  `node(name, options)` — a real named node at the pen (or at `pos`).
  `rel(dx, dy)` is `++(dx, dy)` as the point of any verb. The pen also
  takes `shortenStart`/`shortenEnd` (TikZ `shorten <`/`>`).
- **Arrow tips take parameters.** `arrowEnd: { tip, length, width,
  scale, open, fill, color, reversed, sep }` (TikZ `arrows.meta`
  keys), and a list for several tips per end (`['stealth', 'stealth']`
  is `>>`). A plain name renders the classic marker byte for byte.
  `Edge.endTips`/`startTips` carry the full specs.
- **Node text keys.** `textWidth` wraps (TikZ `text width`), `align`
  aligns the block, `textStyle` on the node is used for *measuring* as
  well as painting — a `fontSize: 28` node is sized for 28 px text.
  `pins` (TikZ `pin`: a label with a thin line to the border, styled
  by `edge`), `alias` (extra names), and `sloped` labels on edges,
  pens and draw verbs, kept readable.
- **Path actions.** `preactions`/`postactions` (TikZ
  `preaction`/`postaction`: the outline painted again with only what
  each entry says — halos, glows), `pathPicture` (TikZ `path picture`:
  a clipped scope painted between fill and stroke), `useAsBoundingBox`
  (fit sizes from the flagged items), `fillRule: 'evenodd'`.
- **Edge routers.** `edge(a, b, { route })` takes a `(from, to) =>
  Path` — TikZ's `to path` as a function; `straightRouter`,
  `orthogonalRouter({ first })` and `busRouter({ x | y })` ship.
  Arrows, `pos` labels, bounds and `shorten*` follow the routed path.
- **Lengths and colours.** `cm()`, `mm()`, `inch()`, `pt()` (TeX's),
  `bp()`, `length('2cm')`; `color('blue!30!black')`, `mix()`,
  `defineColor()`, the 19 xcolor base names.
- **The renderable seam is open.** Anything with `toSVGPath()` and
  `bounds` draws with the caller's style and fits (`CustomRenderable`);
  a `Paintable` with `paint(ctx)` paints itself — several fills,
  strokes and text — with the resolved style, its attributes and the
  renderer in hand. No registration, no core type. `Frame.renderable`
  is generic and keeps its argument's type (a `Rectangle` stays one,
  so it can be a scope's clip), and `screen(obj)` marks geometry as
  already in screen px — a decorated path or a mark set built from
  `pic.frame.renderable(shape)` draws through the picture's verbs
  without being mapped again.
- **Pen node `dx`/`dy`**: a screen-px move after placement — TikZ's
  `above=2pt` on a path node.
- The gallery gains `tikz-frame`: six `\draw` lines ported line for
  line.

### Added — the vocabulary (Phase 1)

- **Style names anywhere a style goes.** `style: ['thick', 'dashed',
  { stroke }]`, `style: 'brand'`, scope `style: 'hot'`,
  `every: { edge: 'thick' }` — a string resolves against the
  picture's own `styles`, then `registerStyle`, then the built-in
  presets.
- **Per-picture styles and arrow tips.** `picture({ styles: { brand:
  {…}, soft: ['brand', 'dashed'] } })` is `\tikzset` scoped to one
  picture; `picture({ arrowTips })` resolves tip names before the
  global registry. Two libraries can no longer disagree about a name.
- **`every` — kind-scoped defaults.** `picture({ every: { node, edge,
  path, text } })` and `scope({ every })` are TikZ's `every node`,
  `every edge`, `every path` and `every label`. Precedence, weakest
  first: path-mode baseline → `every.<kind>` → scope `style` → the
  item's own `style`. `every.text` reaches node text, labels and bare
  text, and is folded in at insertion so placement measures the same
  font that renders.
- **Relative placement in the picture.** `pic.node('B', { rightOf:
  'A', distance: 40 })` — and `leftOf`, `above`, `below`,
  `aboveLeft`, `aboveRight`, `belowLeft`, `belowRight` — is TikZ's
  `right=of A`: the reference may be a node or coordinate name, an
  `Anchorable` or a point; `distance` is the border-to-border gap.
- **`roundedCorners` on any path** (TikZ `rounded corners=<inset>`):
  straight-segment corners become tangent arcs, capped at half the
  shorter adjacent segment, via the new `roundCorners(path, inset)`.
  Rectangles keep the native `rx`/`ry`.
- **`JikzError`** with a stable `code` (`unknown-name`,
  `duplicate-name`, `unknown-anchor`, `invalid-argument`,
  `unsupported`, `no-pen-position`, `layout`, `render`) on every error
  the library throws, and **`setWarningHandler`** for every warning
  it emits.
- **`pic.add()` — a layout result joins the picture.** `tree()`,
  `layered()`, `graph()`, `chain()` and `matrix()` return `{ nodes,
  edges }`, and until now the only ways to draw one were a renderer
  loop or re-declaring every node by hand (`pic.node(n.text, { at:
  n.center, shape: n.shape, … })`, which the positioning-tour example
  did). `pic.add(result, { nodes, edges })` takes the result whole —
  or any flat list of nodes and edges — with render options per kind.
  Nodes that carry a name register under it, so `pic.edge('CEO',
  'CFO')`, `'QA.north'` and `resolve()` work on laid-out nodes exactly
  as on declared ones; unnamed nodes just paint. Inside a `scope`, the
  names resolve into picture space like everything else there. The two
  tree examples use it now.

- **Subpath exports.** `@ozan.e/jikz/circuits`, `/gates`, `/dataviz`,
  `/petri`, `/layout` and `/styles` (the preset objects) resolve to
  the same modules the root re-exports — the root surface is
  unchanged. They exist so a consumer can take a narrower import, and
  so the ext modules have an address of their own ahead of the root
  slimming down. Each subpath has `import` and `require` conditions
  with paired declarations, plus `typesVersions` for the `node10`
  resolver; `check:pkg` covers all of them.

  To serve the `require` condition, the build now emits one CommonJS
  file per module next to the ES one, and the UMD bundle is built by a
  second config (`vite.config.umd.ts`): Rollup's name deconfliction
  leaks between a preserved-modules output and a single-file one in
  the same build, and the UMD came out with `function math.x(...)` in
  it. The install grows by the CJS tree (about 1 MB unpacked).

- **`Path.to()` takes routing options.** `path().moveTo(a).to(b, {
  bend: 'left' })` and `to(b, { out: 30, in: 150 })` draw the same
  cubic the pen's `to()` and an edge would; with no options it is the
  straight segment it always was.

- **A picture can be given a math renderer.** `$...$` labels needed
  KaTeX injected through `new SVGRenderer(…, { mathRenderer })`, which
  the picture layer never exposed — so `toSVG()` and `mount()` had no
  way to reach it and every static render showed its dollar signs.
  Three ways in now, most specific first:

  ```ts
  picture({ shapes, mathRenderer: katexAdapter(katex) })  // per picture
  pic.toSVG({ width, height, mathRenderer })              // per render
  setDefaultMathRenderer(katexAdapter(katex))             // per process
  ```

  Prefer the first. The last exists for a harness that renders
  pictures it does not build — and it is the explicit replacement for
  reading `globalThis.katex`, which stays deprecated and now resolves
  last.

  KaTeX cannot be imported for you: it is an optional peer, a static
  import would make it mandatory for everyone, and a dynamic one is
  async while `toSVG()` is not.

- **`MathRenderer` can say how it wants to be embedded, and
  `mathjaxAdapter` uses it.** The interface was documented as "anything
  that can turn a TeX string into an HTML fragment", and that HTML went
  into a `foreignObject` — which needs a live document's CSS and web
  fonts. So *every* provider inherited KaTeX's limitation, and no
  amount of injection could produce a self-contained SVG.

  An adapter now declares `output: 'html' | 'svg'`. HTML keeps the
  `foreignObject` path unchanged; SVG is inlined directly, which is
  what MathJax's SVG output produces — glyph paths needing no
  stylesheet and no fonts, so the math survives in a standalone file,
  an `<img>` tag, Inkscape or a PDF converter. KaTeX cannot do this at
  all; HTML+CSS and MathML are its only outputs.

  | | output | renders in |
  |---|---|---|
  | `katexAdapter` | HTML in a `foreignObject` | a live document only |
  | `mathjaxAdapter` | inlined SVG paths | anywhere an SVG renders |

  Two rules keep the seam open. `output` is **optional** and defaults
  to `'html'`, so every adapter written before it — including
  hand-written ones — works untouched. And an unrecognised value is
  treated as `'html'` rather than throwing, so a newer adapter
  degrades on an older jikz instead of breaking it.

  Both shipped adapters are written against the public interface with
  no privileged access, which is the only thing that makes "write your
  own" true rather than decorative.

### Fixed

- **`Pen.coordinate` mapped its point through a math frame twice.**
  The pen handed screen px to a host that maps frame coordinates, so
  a named coordinate in a `frame: 'math'` picture landed in the wrong
  place; it now hands a frame coordinate, as the pen's node verb does.

- **A node's multi-line text rendered on one line.** `measureText`
  sizes a node for every `\n`-separated line, but a newline inside
  `<text>` is whitespace to SVG — so `text: 'line one\nline two'`
  produced a box two lines tall with both lines run together on one.
  Lines are now `<tspan>`s: centred on the node (and on an edge label),
  hanging below the first line for bare `renderText`. Single-line text
  serializes byte-for-byte as before, so no existing output moves.

- **`Path.bendTo()` bent the wrong way, and not like anything else.**
  `Path.through()`/`bendTo()` carried their own control-point
  arithmetic (`0.2`/`0.4` chord factors, sign flipped), so
  `path().bendTo(b, 30)` bent to the *right* while `pen.bendTo(b, 30)`,
  `to(b, { bend: 30 })` and `edge(a, b, { bendAngle: 30 })` all bend
  left. `bendTo` is now `to(end, { bend: angle })` on the shared
  `bezierControlPoints` model, and `through(p, end)` genuinely passes
  through `p` — two cubics with a continuous tangent at the point
  (Catmull-Rom, as `smoothPath` uses), where the old single cubic only
  bulged toward it. Both verbs on the pen change accordingly; no
  example used either, so no snapshot moved.

- **`Edge` assigned two `readonly` fields through a cast.** The
  arrow-spec normalisation and the "curve keys imply bezier routing"
  rule mutated `this` after construction via `(this as { … })`. Both
  are computed before the fields are assigned now. No behaviour change.

### Changed

- **The cookbook renders real math.** Every `$...$` label in a gallery
  thumbnail used to show its dollar signs — the headless tools inject
  no math renderer, and `Picture.toSVG()` had no way to take one.
  `scripts/render-examples.ts` now installs MathJax's SVG output for
  the whole build.

  MathJax rather than KaTeX because these tools write standalone
  `.svg` files that the cookbook shows through an `<img>` tag, which
  loads no stylesheet and no web fonts. KaTeX needs both: injecting it
  here renders the visual markup and the MathML copy on top of each
  other, which was measured in a browser rather than guessed. MathJax
  SVG output is glyph paths, and the same browser check confirms it
  survives the `<img>` boundary intact.

  `fontCache: 'none'` is load-bearing — the default caches glyphs in
  `<defs>` and references them with `<use>`, whose ids collide once
  several formulas share a picture.

  Costs 54 KB across 100 committed thumbnails (+9%) and a dev-only
  `mathjax-full`; `npm audit --omit=dev` stays at zero.

- **`check:examples` stops at a nested viewport.** A nested `<svg>`
  establishes its own coordinate system, so reading its children's
  coordinates as picture pixels reported a 2468px overflow for a
  75px-wide formula — 14 false findings the moment real math appeared.
  It now measures only elements in the picture's own system, which is
  the rule it already applied to `foreignObject`. The `katex-math`
  allowance went with it: that example no longer produces a
  foreignObject, and an unused allowance hides the next regression.

## 0.8.0 — 2026-09-15

0.8.0 adds `ext/petri`, jikz's port of TikZ's `petri` library, and
settles two rendering behaviours that were quietly wrong: coordinates
are now rounded at the serialization boundary, and text takes the
colour it was asked for instead of falling back to black.

A minor rather than a patch release, because the public surface grows:
a whole ext module, `PIXEL_EPSILON`, the petri constants, and
`styleList` alongside `mergeStyles`.

**Upgrading.** No API changed, but two things can move a committed SVG:
rounded coordinates, and text that now honours an explicit `fill` (on
`text()`) or `textStyle` (on an edge label) instead of rendering black.
Regenerate any checked-in output and diff it.

### Added

- **`ext/petri` — Petri nets (TikZ `petri`).** `place` and
  `transition` shapes carrying the library's `minimum size=5ex` and
  `4mm`, `petriArcs` for its `pre`/`post`/`pre and post` flow arcs
  (`shorten` included), and `tokens()` for a marking. Token positions
  come straight from the table `\tikz@def@grow@tokens` hard-codes for
  one through nine, flipped for a y-down canvas — including the two
  arrangements that are not vertically balanced (three is slightly
  top-heavy, eight is two over three over three), carried over rather
  than quietly corrected. Past nine TikZ has no arrangement and fails
  quietly — the lookup expands to `\relax`, so every token lands on the
  place's centre; a ring is used instead. `colored tokens` and
  `structured tokens` are the `colors` and `labels` options, the
  latter carrying TikZ's white `\tiny` text for the caller to draw.
  Token spacing is held as a ratio of the token size rather than as
  TikZ's fixed `1.5ex`, so sizing the dots up spreads them to match
  instead of piling them into each other; at the default size it is
  exactly TikZ's length.

  Tokens are values rather than part of the place: a place and its
  dots are two paints, which one shape's `toSVGPath()` cannot carry.
  TikZ's `tokens=n` expands to child nodes for the same reason.

  The builders also stand jikz's default node minimum (20) down, so
  the shapes' own TikZ minimums apply — without that a transition
  drawn as the usual thin bar comes back 20 wide.

### Fixed

- **Edge labels ignored `textStyle`.** A node's own text has always
  taken its colour, size, family and weight from `textStyle`; an edge's
  label read none of them and was pinned to the pen at 12pt sans. It
  now honours the same four keys, so an edge label styles like any
  other node text. `style.fill` is deliberately *not* the knob here —
  on an edge that already paints the path, a filled lens under a bend —
  which is what makes this different from bare text, where nothing else
  consumed it. With no `textStyle`, labels follow the pen exactly as
  before, and `font-weight` is emitted only when asked for, so no
  existing drawing changes.

- **Bare text ignored an explicit `fill`.** `pic.text(p, s, { style:
  { fill } })` type-checked and rendered black: the renderer painted
  glyphs from `stroke` alone, because the merged style carries
  `DEFAULT_STYLE`'s `fill: 'none'` and reading that would have made
  every unstyled label invisible. It now asks what the *caller* wrote
  — a new `ownStyle()` beside `getStyle()`, with no defaults
  underneath — so an explicit `fill` paints and everything else still
  follows the pen. A scope's `fill` is unaffected and still never
  reaches text; that rule lives a layer up in `Picture.ts` and is
  where it belongs. `examples/layout-clusters.ts` and
  `examples/scope-groups.ts` were both asking for coloured labels and
  silently getting black ones — as is any drawing out there that passed
  a `fill` to `text()`, so committed SVG can shift on upgrade.

- **`star`, `pentagon`, `hexagon`, `regularPolygon` and
  `isoscelesTriangle` resolved to different things in TypeScript and at
  runtime.** `geometry/index.ts` exported the vertex-layer Polygon and
  Triangle factories explicitly *and* pulled `complex/`'s shape-kind
  factories of the same names in through `export *`. TypeScript took
  the explicit export; bundlers took the star one. So
  `star(point(120, 110), 80, 34, 5)` type-checked and then drew a
  default 10 px star at the ORIGIN — which is exactly what the
  `clipping` example shipped (an invisible clip mask) and what
  `honeycomb` shipped (one hexagon instead of a tiling). The complex
  barrel is now re-exported by name, minus those five; the shape kinds
  stay reachable as classes (`Star`, `RegularPolygon`,
  `IsoscelesTriangle`) and by name from `allShapes`/`complexShapes`.
  Guarded by `test/build/export-identity.test.ts`.

- **`Triangle.orthocenter` was wrong for every non-right triangle.**
  The hand-derived altitude intersection returned a point nowhere near
  the altitudes, so the `euler-line` example drew three "collinear"
  centers that visibly were not. Now computed from Euler's relation
  H = A + B + C − 2·O, which is exact and needs no case analysis.

- **Rotated shapes drew unrotated, at the origin.** `Rotated` reports
  its base shape's `type` so shape-set lookups stay transparent, which
  made the renderer's tag dispatch claim a rotated rectangle as a plain
  `Rectangle` and emit `<rect width height>` with no `x`/`y`. Any
  `pic.draw(rotated(rect(…), θ))` silently lost both the rotation and
  the position. `render()` now claims `Rotated` first and draws it
  through its (already correct) rotated outline.

- **A label on a bare point landed underneath its own marker.**
  `pic.draw(p, { label })` measured the gap from the mathematical
  point, while the renderer paints a disc of `strokeWidth * 3` around
  it. Point labels now anchor on that disc, so the gap is a real gap.

- **`bracePath` did not draw a brace.** It was a single smooth S
  through the midpoint, which renders as a shallow valley at any
  amplitude. It is now the TikZ `decoration={brace}` shape — four
  quarter-circle cubics: a curl off the span at each end, a straight
  body, and a pointed tip in the middle. The curl radius is half the
  amplitude, capped at a quarter of the span so short spans clamp
  instead of folding through themselves. The old tests asserted only
  `isEmpty === false`, which a straight line also satisfies; they now
  pin the tip, the feet and the mirror.

- **`mount({ fit: true })` crashed on a parabola or hyperbola.**
  Neither had a `bounds` getter, so `contentBounds` read `undefined`
  and failed with `Cannot read properties of undefined (reading '0')`
  four frames from the drawing that caused it. Both now report the
  extent of the parameter range they actually draw, and a renderable
  with no bounds gets a message naming it and pointing at
  `{ width, height }`.

- **`plotPolar`'s own doc example was in the wrong angle unit.** It
  hands the callback DEGREES; the JSDoc showed a bare `Math.cos(theta)`
  (radians), which draws a spiky mess — and the `polar-roses` example
  copied it. The doc now says so, and the example uses `plotRose`,
  which converts for you.

- **The generated API reference was unreachable from the docs site.**
  Every `reference/*` page links to the TypeDoc output, and the link
  went nowhere — on the published site VitePress's SPA router
  intercepted the click, failed to resolve `/api/` as one of its own
  routes and rendered its 404, while the static TypeDoc site sat right
  there. Locally it was worse: `vitepress dev` has no directory-index
  fallback for `public/` subdirectories, so even a direct visit to
  `/api/` returned an empty app shell. The links are now
  `<a href="../api/index.html" target="_blank">` — `target="_blank"`
  opts the click out of the router, and the explicit `index.html`
  resolves in dev as well as on a static host.

- **The API reference's own landing page linked to raw markdown.**
  `typedoc.json` used the guide's `docs/README.md` as the readme;
  TypeDoc copies repo-relative targets into `api/media/*.md`, which
  browsers show as plain text. The API site now has its own short
  landing page (`docs/api-readme.md`) plus header links back to the
  documentation, the cookbook and GitHub.

- **`Point.horAt`/`verAt` docs described the opposite operator.** The
  code was right (`horAt` is TikZ `|-`, `(this.x, other.y)`); the
  docstring, tutorial 2 and the README table read the mapping
  backwards.

- **Geometry predicates built on products of coordinates misjudged
  ordinary pixel-scale drawings.** Coordinates are SVG pixels, so values
  in the thousands are the normal case, but cross products, collinearity
  determinants and discriminants grow quadratically or worse with that
  magnitude while `EPSILON` stayed at 1e-10. Measured against the old
  code: `Line.isParallelTo` and `isPerpendicularTo` each returned false
  for 228 of 720 genuinely parallel or perpendicular pairs at direction
  length 2000; `intersectLineCircle` missed 735 of 1080 tangents and
  reported *no intersection at all* for a third of them, at R = 50 as
  much as at R = 1000; `circleThrough` and `Triangle.circumcenter`
  accepted collinear input and returned circumcentres upwards of 1e17 px
  from it.
  Each is now fixed at its own site rather than by widening one shared
  constant — `intersectLineCircle` compares the perpendicular distance
  from the centre against the radius, two lengths in the same units that
  classify at any scale, and a new `circumcenterOf()` works in
  coordinates relative to A and judges collinearity against
  `|AB| · |AC|`. The projection route is also more accurate on ordinary
  secants: worst on-circle residual 3.07e-12 against 8.87e-12 over 200k
  cases. Guarded by `test/geometry/NumericRobustness.test.ts`.

- **`Triangle.angleA`/`angleB`/`angleC` returned `NaN` for degenerate
  triangles.** `dot / (|ba| · |ca|)` lands just past 1 for collinear
  vertices — 464 of 1800 across scales 1 to 2000 — and `Math.acos` of
  that is `NaN`, which then spread to `angles` and made `isRight`
  quietly false. The quotient is now clamped into the acos domain.

- **`intersectCircleCircle` could return `NaN` coordinates.** Just
  inside the tangency band the half-chord's radicand goes negative; it
  is now clamped, and the tangent band widened so that near-tangent
  cases take the direct construction instead. That band is what makes
  them accurate, not just classified: worst tangent-point error
  4.69e-13 against 1.53e-5 with the band removed, since the half-chord
  cancels catastrophically there and `sqrt` turns relative error into
  its square root. The `d == 0` guard stays approximate on purpose —
  `d` is a divisor, and an exact guard puts circles that are coincident
  to within floating-point noise thousands of pixels apart.

### Changed

- **`PIXEL_EPSILON` joins `EPSILON`, and five defaults move to it.**
  One tolerance cannot serve both a length and a cross product. `EPSILON`
  (1e-10) keeps its meaning for quantities the same order as the geometry
  — lengths, distances, radii, angles, and normalized conic equations,
  which measurement showed were never at risk. The new `PIXEL_EPSILON`
  (1e-6) covers screen-space predicates over *products* of coordinates.
  It is the same split d3 makes between `d3-path` and `d3-shape`, and
  still far tighter than anything visible: at direction length 2000 it
  only conflates lines within 1e-11 degrees of parallel.
  `Line.isParallelTo`, `Line.isPerpendicularTo`, `intersectLineCircle`,
  `intersectSegmentCircle` and `intersectCircleCircle` now default to it.
  Callers passing an explicit `epsilon` are unaffected.

- **Rendered coordinates are rounded to six decimal places.**
  `Math.sin`/`cos`/`pow`/`acos` are not required by ECMAScript to be
  correctly rounded, so emitting all 17 significant digits made output
  depend on the JS engine — the example snapshots once passed only on
  the machine that generated them and failed everywhere else on the
  first CI run. That was papered over in the test suite; it now happens
  in the renderer, so anyone diffing or caching generated SVG gets the
  same guarantee. Rounding covers numbers inside string attributes too,
  since that is where most of them are: `d` data carried 15018 of the
  16080 over-long decimals across the 100 examples. Text content is left
  alone — a label reading `pi = 3.14159265358979` means it. Trailing
  zeros are dropped, so example output falls from 750401 to 621471
  bytes, 17.2% smaller, while no rendered value moves: across the 40367
  numbers in the example snapshots the largest change is 2.6e-14.

- **`chart()`'s legend is auto-placed and framed.** `legend: true` was
  documented as "a framed legend" but never set `frame`, and always
  used the north-east corner — where a rising series puts its data. It
  now frames by default and picks whichever inside corner of the plot
  area holds the fewest series samples (bars counted over their whole
  column). `legend: { at }` and `legend: { frame: false }` override.

- **The y-axis label clears the topmost tick.** It was centred on the
  axis line one label-height above the plot, which put it on both the
  top tick label and the tick-label column.

- **The example gallery is checked, not just rendered.** `npm run
  check:examples` renders every example headlessly and measures the
  output for text overlapping text, text sitting on a point marker, and
  painted geometry escaping the mounted viewBox — the three defects the
  0.7.0 cookbook shipped. `npm run preview:examples` writes contact
  sheets to `.preview/` for the judgements a checker cannot make. Both
  share `scripts/render-examples.ts` with the cookbook generator, so
  nothing under `docs/cookbook/` is ever produced by hand.

- **Twenty-nine examples redrawn.** Labels that were parked at
  hand-computed offsets now use `label`/`labels` or `pic.text(p, …,
  { at })`, which measure the text and place it off the shape's own
  border. `free-body` gained the incline it was named for (the block is
  rotated onto a real wedge, with the angle marked); `golden-spiral`
  reassigns its immutable `Path` so the spiral exists; `clipping` and
  `honeycomb` benefit from the export fix above; `conics`,
  `normal-curve` and `layout-tree-horizontal` no longer clip.

- **Docs: a reference page for `ext/gates`**, which had none, plus
  `pathFromSVG` and the style registry (`registerStyle`) in the path
  and render references. `docs/README.md` no longer claims 50 examples
  or points at the retired `/demo/` page.

- **The docs site opens on the gallery.** The landing page renders every
  module in `examples/` live — a showcase grid with category chips, a
  `</>` toggle to flip a card to its source, and a copy button — with the
  documentation sidebar beside it (*Gallery* is its first entry; the old
  documentation map moved to `/overview/`). The standalone demo page and
  its separate Vite build are retired: `npm run dev` now starts the docs
  site alone, and `/demo/` redirects to the root.
- **README links are absolute.** npm resolves relative README links
  against the package homepage, which made the `docs/…` and `examples/`
  links on the npm page 404. CONTRIBUTING records the rule.

## 0.7.0 — 2026-09-14

0.7.0 is the first release after the move to GitHub, and it changes the
public model for shapes and fill patterns (see *Breaking*). 0.6.0 is the
previous published version; an earlier 0.7.0 section in this changelog
was never published, so everything below is new relative to 0.6.0.

### Breaking

- **Shapes are values; the global shape registry is gone.** A shape is
  now a `ShapeKind` — a factory plus the one flag Node needs to size it
  — and a *name* is a key in an ordinary object:

  ```ts
  const pic = picture({ shapes: { ...allShapes, ...gateShapes } })
  pic.node('A', { shape: 'and' })                 // resolved from the set
  pic.node('B', { shape: allShapes.star, shapeOptions: { points: 8 } })
  ```

  Because the set is a value, TypeScript reads the names *and* the
  per-name option types straight off it, so `ShapeRegistry`,
  `ShapeType`, `SHAPE_TYPES` and the `declare module` recipe are gone
  along with `registerShape`/`createShape`/`hasShape`/
  `registeredShapeNames`/`shapeTextAutoSize`. Two libraries can no
  longer disagree about what a name means — that collision used to be a
  TS2717 error in the consumer's build, unfixable without patching one
  of them. Unknown names throw at the `node()` call that used them,
  naming what IS in scope.

  Extensions are plain exports: `registerCircuits()` and
  `registerGates()` are replaced by the `circuitShapes` and `gateShapes`
  sets, and a custom shape is `defineShape('house', (o) => new House(o))`
  with no registration step.

  What to know when migrating:
  - A bare `picture()` is `Picture<{}>` and resolves **no** names —
    `shape: 'circle'` is a compile error and a runtime throw until the
    picture is given a set. Pass `basicShapes` (rectangle, circle,
    ellipse, diamond), `complexShapes` (the other 29), `allShapes`
    (both), an extension set, or any spread of them — or hand a kind
    directly (`shape: allShapes.star`), which needs no set.
  - `Picture` and `Scope` are generic in their set and a scope inherits
    the root picture's. A helper that takes any picture is generic too:
    `function stamp<S extends ShapeSet>(pic: Picture<S>)`; a bare
    `Picture` means `Picture<{}>`, which a picture with a set is not
    assignable to.
  - Layout builders (`chain`, `matrix`, `tree`, `layered`, `graph`) take
    kinds, never names: `shape: allShapes.circle`. They never had a set.
  - `ShapeKind`, `ShapeSet`, `ShapeSpec`, `ShapeOptionsOf` and
    `NodeOptionsFor` are exported for typing helpers and options.
  - `isShapeKind` requires the `kindName` that `defineShape` stamps, so
    an arbitrary function passed as `shape` is rejected instead of
    silently disabling text auto-sizing. Every shipped set is checked
    with `satisfies ShapeSet`.

  This is what drops the floor a `picture()` import costs — measured
  through a consumer's bundler: `{ picture, point }` is 97 kB minified /
  29 kB gzipped, down from 195 kB / 45 kB, because the catalogue is no
  longer welded onto `Node` by a global table. `basicShapes` adds
  52 bytes; `allShapes` adds 92 kB / 14 kB — by choice, now.

- **Fill patterns are values, like shapes.** A pattern is a
  `PatternKind` — a tile definition carrying its name — and the twelve
  TikZ tiles live in the `fillPatterns` set:

  ```ts
  style: { fillPattern: fillPatterns.dots }
  style: { fillPattern: { pattern: fillPatterns.grid, color: '#2563eb', scale: 1.5 } }
  const wavy = definePattern('wavy', { width: 12, height: 6, defaultLineWidth: 1, createContent })
  ```

  `registerPattern`, `getPatternDefinition`, `registeredPatternNames`,
  `isPatternName`, `PATTERN_DEFINITIONS` and the string form
  (`fillPattern: 'dots'`) are gone, as are the twelve `pattern *` style
  preset NAMES — the `patternDots`/`patternGrid`/… preset objects remain
  and now carry the value. The renderer no longer looks a pattern up, so
  it cannot throw for an unknown one, and a picture that never fills
  with a pattern no longer carries the tiles: `import { picture, point }`
  drops from 104 kB to 102 kB minified.

  Arrow tips and path decorations deliberately stay registries: their
  tables are small and nearly every edge draws a tip, so the ceremony
  would cost more than the bytes. CONTRIBUTING records that split.

- **The ported-shape base moved out of the circuits extension.**
  `CircuitSymbol` and `symbolSize` are now `PortedShape` and
  `intrinsicSize` in `geometry/PortedShape` — logic gates were importing
  them from `ext/circuits/ports`, which made one extension depend on
  another's internals. `ext/circuits` keeps what is circuit-specific:
  `TwoTerminalSymbol`, `twoTerminalPorts` and the port-name constants.

### Added

- **First-class pan/zoom for mounted pictures.**
  `picture().mount(el, { fit: true, panZoom: attachPanZoom })` returns a
  `PanZoomController`: wheel zooms to the cursor (exponential factor, so
  trackpads are smooth and notched wheels match `wheelFactor` per click),
  pointer-drag pans with a 3px click-safe threshold (pointer capture is
  taken lazily at the threshold, so a plain click's compatibility event is
  never retargeted off the scene element under the cursor), two-pointer pinch
  zooms, and double-click resets to the fitted view. With `panZoom` the
  root svg fills its container and the browser letterboxes the viewBox, so
  the fitted view needs no pixel math and hidden (0×0) containers need no
  refit. All state lives in one `<g class="jikz-viewport">` wrapping the
  scene — panning mutates a single `transform` attribute, never re-renders.
  `wasDrag()` separates drags from clicks, `screenToUser()` converts
  client coordinates for hit-testing, `onTransform` reports every change
  so views survive remounts, and `destroy()` detaches all listeners.

  The transform math (`meetFit`, `screenToScene`, `sceneToScreen`,
  `zoomAtScreenPoint`, `panByScreenDelta`, `clampScale`) is exported as
  pure functions — DOM-free and unit-testable, matching the library's
  plain-data architecture. Cursor conversion uses viewBox letterbox math
  rather than `getScreenCTM`, so jsdom tests can stub the rect.

  Handing `mount` the `attachPanZoom` function (or `{ attach: attachPanZoom, ...options }`)
  rather than a flag is the opt-in: `Picture` does not reference the
  controller, so a drawing that never pans does not carry it —
  `import { picture, point }` is 4.8 kB smaller minified for it.

  New `SVGRendererOptions.viewportGroup` wraps the scene in the viewport
  group without interaction (inside any canvas-transform group), and
  `attachPanZoom(svg, viewBox, options)` attaches a controller to an
  already-mounted picture.

- **Declarative SMIL animation.** Every render call — nodes, edges, bare
  draws, text — accepts `animate: SVGAnimation | SVGAnimation[]`, emitted
  as `<animate>`/`<animateTransform>` children of the element. Plain data
  in the SVG tree: it serializes into `toSVG()` output (a saved static
  file still animates) and mounts unchanged. `SVGAnimation` covers
  `attributeName`, `values` or `from`/`to`, `dur`, `repeatCount`, `begin`,
  `keyTimes`, `calcMode`/`keySplines`, `fill`, and `kind: 'animateTransform'`
  with its `type` (`scale`/`rotate`/…). On nodes the animation lands on
  the wrapping `<g>`, so shape and label animate together. CSS animation
  stays available via `className`/`attributes`.

- **Tree truncation: `collapsed` and `maxDepth`.** Large trees can be
  laid out in windows: `TreeNodeSpec.collapsed: N` (or
  `.collapsed(N)` on the builder) lays a node out as a leaf and records
  the N withheld descendants on the result's new `collapsed` list — the
  bookkeeping that drill-in markers (`+N›`) and click-to-re-root build
  against. `tree({ maxDepth })` caps the layout at a depth with no
  markers, for pure display truncation. Expansion state, marker visuals
  and re-rooting stay app-side; see
  [`examples/large-tree-collapse.ts`](examples/large-tree-collapse.ts).

- **`ext/dataviz` — data visualization (TikZ `datavisualization`).**
  Scaled axes with Heckbert "nice number" ticks, gridlines, tick and
  axis labels, a legend, and `line`/`scatter`/`bar` series builders —
  no more hand-rolled axes. `chart(pic, { series, … })` is the one-call
  builder: domains infer from the data (`domain: 'auto'`, widened to
  nice tick boundaries; bar series pin the baseline at 0), labeled
  series collect into a framed legend at the north-east corner of the
  plot area. `axes(pic, …)` returns a `ChartFrame` — the `x`/`y`
  scales, plot area, and resolved ticks plus `.line()/.scatter()/.bars()`
  builders — so custom drawing stays in data space, and `legend()`
  works standalone. Pure drawing on the public container verbs: no
  shapes to register, composes with any shape set.

- **Markings along a path (TikZ `decorations.markings`).**
  `markPath(guide, …specs)` places arrow tips or plot marks at
  positions along any guide — a `Path` or anything with an SVG outline
  (`Arc`, `Circle`, shapes; the new `PathLike` union converts through
  `pathFromSVG`). `{ mark: 'stealth', at: 0.5 }` is TikZ's
  `mark=at position … with \arrow{…}`; `between: [a, b]` + `step` is
  the repeated form; `scale` sizes the artwork. Tips rotate with the
  tangent, plot marks stay upright, and marks inherit the path's
  stroke color. Names resolve arrow-tip first, then plot mark —
  `{ plotMark: 'circle' }` forces the scatter namespace for names both
  claim. Returns a `MarkedPath` renderable (base path + resolved
  marks), dispatched by `SVGRenderer` like `Plot`.

- **Text along a path (TikZ `decorations.text`).**
  `textAlongPath(guide, text, options)` flows text along any
  `PathLike` via SVG `<textPath>`: the guide goes into `<defs>`
  (never painted) and the text rides it, staying selectable, crisp
  type. `anchor: 'middle'` centers on the midpoint (startOffset
  derives from the anchor unless given); `side: 'right'` walks the
  guide backwards to flip the text to the other side — arcs included,
  via dense resampling (`Path.reverse` drops arc/quadratic segments).
  Text color follows the text convention (the resolved stroke) unless
  `color` is set. KaTeX cannot flow along a curve — plain text only.

- **Graph layout — `graph()` (force-directed + circular).** A unified
  builder for arbitrary graphs (cycles, undirected, disconnected — no
  structural assumptions, unlike `tree`/`layered`). `.force({ seed })`
  runs a seeded Fruchterman–Reingold spring embedder (repulsion +
  attraction + cooling, viewport-clamped, deterministic per seed);
  `.circular()` places nodes on a ring sized from the node count
  (`order: 'given' | 'degree'`). The result mirrors `LayeredResult`
  (`{ nodes, edges, getNode, toRenderables, bounds }`).

- **`ext/gates` — logic gates.** The opt-in `gateShapes` set is
  jikz's `shapes.gates.logic`: `and`/`nand`/`or`/`nor`/`xor`/`xnor`/
  `not`/`buffer` with ANSI distinctive shapes (D-shape, concave-OR,
  triangle) and IEC rectangular bodies (`variant: 'iec'`); negated gates
  draw a bubble, and `gates.*` builders mirror `circuit.*`. A gate's
  arity is part of its type: `gate(kind)` and the per-kind factories
  return a `BinaryGate` (ports `in1`/`in2`/`out`) or a `UnaryGate`
  (`in`/`out`), both extending the abstract `LogicGate` that carries the
  drawing and the `out` port every gate has — so `andGate().in` is a
  compile error rather than an `AnchorError` at render time.
  `UNARY_GATE_PORTS`, `BINARY_GATE_PORTS` and `GATE_PORTS` (the union)
  are the matching compile-time vocabularies, pinned against the runtime
  port tables. Built entirely on the `defineShape`/port seams shared
  with ext/circuits.

- **SVG path import.** `pathFromSVG('M … C … Z')` parses any SVG `d`
  string — absolute/relative, `H`/`V`/`S`/`T` shorthand, implicit
  `M`→`L`, arcs with packed flags, sign-separated/exponent numbers —
  into a `Path` (the inverse of `toSVGPath()`), so imported paths can be
  drawn, decorated, measured and transformed. `parsePathData` exposes
  the raw segment normalization; `rotatePathData` now reuses the same
  parser (`Path.rotate` + `toSVGPath(precision)`), and `toSVGPath` gained
  an optional precision argument for compact output.

- **Named style registry (`\tikzset`).** `registerStyle('name', recipe)`
  defines a reusable style; `parseStyleString('name, …')` and
  `resolveStyle([...])` resolve it alongside the built-in presets, and
  the frozen object it returns works in the array form
  (`style: [name, …]`). Recipes compose other names (`['brand', dashed]`)
  eagerly; re-registering replaces, and registered names shadow
  built-ins. `hasStyle`/`registeredStyleNames` introspect the namespace.

- **The `shade` verb + named shadings.** `pic.shade(obj, { … })` is
  TikZ's `\shade` — a gradient fill spanning the shape's bounding box.
  Accepts an explicit `gradient` spec or the TikZ color keys
  (`leftColor`/`rightColor`, `topColor`/`bottomColor`, `innerColor`/
  `outerColor`, `middleColor`, `ballColor`, `shading: 'axis' | 'radial' |
  'ball'`). New builders `axisShading`/`radialShading`/`ballShading` +
  `resolveShading` turn those keys into the existing `GradientSpec`.

- **The `to` path verb.** `pen.to(point, { out, in, bend, looseness })`
  now draws TikZ's `to[out=…, in=…]` curved connector — a single Bézier
  whose control points derive from the angles. `bend: 'left' | 'right'`
  is the symmetric shorthand (30° default); `to(point)` with no keys
  stays a straight `--`. The underlying Bézier math was extracted from
  `Edge` into a shared `bezierControlPoints` helper (`out`/`in`/`bend`/
  `looseness`/`outLooseness`/`inLooseness`), so edges and pen segments
  now route through one implementation.

- **More arrow tips.** `circle` (`*`), `openCircle` (`o`), `square`,
  `diamond`, `roundCap`, and `doubleBar` (`||`) join `stealth` / `latex` /
  `to` / `bar`, all registered through the same public `registerArrowTip`
  seam (10 built-in tips; TikZ spellings resolve to them).

- **Plot marks.** `plot()` / `plotParametric()` / `plotPolar()` /
  `plotFromPoints()` / `plotFromCoords()` accept a `marks` option
  (`{ name, size, every }`) that draws scatter markers at each — or every
  Nth — sampled point. Marks inherit the plot's stroke color; open marks
  stroke it and `*Filled` marks fill with it. TikZ spellings accepted:
  `*`, `+`, `x`/`X`, `o`.

### Changed

- **The repository moved to GitHub:** https://github.com/binboavetonik/jikz.
  `repository`, `homepage` and `bugs` in `package.json` point there; CI is
  GitHub Actions (`.github/workflows/ci.yml`, Node 18 and 24), releases
  publish from a `v*` tag with npm provenance (`release.yml`), and the
  docs deploy to GitHub Pages (`docs.yml`). The Bitbucket repository
  stays as a read-only mirror so the URLs in already-published versions
  keep resolving.

- **`AnchorError` names the anchors the shape does answer to.** A typo'd
  port used to produce a message listing only cardinals; it now reads
  `… This shape's own anchors: "in1", "in2", "out".` when the shape has
  ports, and carries them as `error.known`.

- **JavaScript sourcemaps ship with the ES modules.** Each `dist/**/*.js`
  has a `.js.map` beside it, and `src/` is included in the package so
  the maps (and the existing `.d.ts.map` files) resolve to real source
  in debuggers and go-to-definition. Maps carry mappings only, not a
  second copy of the source. The UMD build has no map.

- **KaTeX peer range widened to `>=0.16.0`.** The adapter only needs
  `renderToString`; verified against KaTeX 0.18.

- **Repository scaffolding for contributors.** `CONTRIBUTING.md`,
  `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.editorconfig`, an ESLint config
  (`npm run lint`, correctness rules only — no formatter), and CI that
  runs lint, build, tests, package checks and the docs build, plus the
  Node 18 engines floor. `prepublishOnly` now runs lint too.

- **The package is now tree-shakeable.** `package.json` declares
  `"sideEffects": false` and the ES build keeps one file per source
  module (`dist/index.js` is the entry; `module` and `exports.import`
  point at it) instead of a single 500 kB bundle. Nothing registers at
  import time: shapes and fill patterns are values a picture or a style
  is handed (see *Breaking* above), and the two tables that remain
  — arrow tips and path decorations — fill on first use, so a user
  `registerArrowTip` still wins over a built-in of the same name.
  Measured through a consumer's bundler: `import { point }` costs 2 kB
  minified / 0.9 kB gzipped instead of 147 kB / 29 kB; `{ circle,
  intersectLineCircle }` 6 kB / 2 kB; `{ picture, point }` 97 kB /
  29 kB, plus only the shape sets you hand it. `test/build/
  tree-shaking.test.ts` bundles those imports with esbuild and fails if
  the geometry-only case grows past 40 kB or a picture starts carrying
  shapes it was not given; `test/render/LazyBuiltins.test.ts` pins the
  tip/decoration registration order. The UMD build is unchanged.

### Fixed

- **`ext/dataviz` review fixes.** Ten findings from code review, all
  pinned by tests:
  - `axes()` no longer throws on flat domains — a single `tickValues`
    entry, all-equal tick values, or an explicit `domain: [v, v]`
    (`exact` or not) widen by ±0.5 instead of crashing `linearScale`.
  - Non-finite data points are skipped by every series builder —
    line, scatter and bars — matching the `Plot` convention: a `NaN`
    used to land in the path data and blank the whole series element,
    and in a bar it produced a `NaN` rect. One `isFiniteSample`
    predicate backs all three. `dataDomain`/`mapSeries` skip them too,
    `niceTicks(NaN, …)` returns no ticks on a safe range, and a
    non-finite bar baseline falls back to 0.
  - Scatter marks styled by fill (`{ fill, stroke: 'none' }`) are no
    longer invisible — the mark color falls back from the style's
    stroke to its fill, then black.
  - A one-point `frame.line()` series still draws its marks (the
    path skips, the marker paints).
  - `legend()` defaults survive explicit `undefined` fields
    (`fontSize: undefined` no longer defeats the default font size) —
    per-field `??` instead of a spread.
  - The legend frame takes a style: `frame: { fill, stroke }` merges
    over the default light frame (dark canvases).
  - `niceNumber(0)`/negative/non-finite input returns 1 instead of
    `NaN`.
  - `frame.bars()` doc corrected: the baseline clamp covers the
    baseline only; out-of-domain values still draw outside the plot
    area (data is never clipped silently).
  - `drawMarks` parses the mark glyph once per series instead of once
    per point.
  - New reference page `docs/reference/ext-dataviz.md`.

- **The typed port accessors' rotation caveat is documented.** `r1.out`
  and `g.in1` read the instance you built, and `node({ shape: r1,
  rotate: 90 })` rotates a copy — so a rotated node's ports come from
  the picture (`pic.resolve('R1.out')`), not the instance. Unchanged
  behaviour, now stated in the README, on `PortedShape`, and pinned by a
  test.

- **`layered()` no longer throws on cyclic input, and its network simplex
  is ~5× faster.** Cycle removal reverses back-edges, so a 2-cycle a→b,
  b→a became two parallel a→b edges. The network simplex assumes a
  simple graph — its cut-value bookkeeping finds "the" tree edge between
  two vertices by endpoints — so parallel pairs were double-counted, cut
  values drifted, and a pivot could be chosen with no entering edge:
  `build()` threw "network simplex: no replacement edge found
  (infeasible)" (a 5-node, 9-edge graph reproduces it). Ranking now
  merges parallel edges first (`mergeParallelEdges`: weights summed,
  minLength maxed — dagre's `simplify`), and the pivot loop has a
  defensive cap so any future degeneracy degrades to a feasible ranking
  instead of a hang.

  The simplex internals moved from `Map`/`Set` keyed by object identity
  to integer-indexed typed arrays with iterative DFS (no recursion-depth
  limit). Iteration order is unchanged, so every pivot — and every
  snapshot — is identical; the per-pivot low/lim, cut-value and rank
  recomputation is just cheaper. A random 100-node / 200-edge cyclic
  graph builds in 0.9 s instead of 4.5 s with the default Gansner
  coordinates (0.06 s with `coordinates: 'brandes-koepf'`); the
  acyclic equivalent went from 0.19 s to 0.05 s.

- **Published types now resolve under every TypeScript module-resolution
  mode.** `exports` listed `types` last, so TypeScript only found
  `dist/index.d.ts` through a fallback bug, and the emitted declarations
  used extensionless relative imports that Node16/NodeNext ESM resolution
  rejects. `types` now comes first in each condition, a post-build step
  (`scripts/postbuild-dts.mjs`) appends `.js` to relative specifiers and
  writes `.d.cts` twins for the `require` condition, and
  `npm run check:pkg` (publint + arethetypeswrong) runs in
  `prepublishOnly` to keep it that way.

- **`tree()` no longer overlaps branches with variable node sizes in
  parent alignment.** The contour packing walked the facing contours in
  level lockstep and separated each pair on the cross axis only — correct
  when the growth-axis coordinate is a function of tree depth (uniform
  nodes, or `align: 'rank'`'s shared columns), but parent alignment
  places each child right after its own parent's far edge, so a
  shallow-but-wide node in one branch could reach past the near edge of a
  deeper node in a neighbouring branch. The lockstep walk never compared
  that pair and the branches' boxes overlapped.

  The layout engine now follows van der Ploeg, *"Drawing Non-Layered
  Tidy Trees in Linear Time"*: growth-axis positions are computed first
  (they are independent of the cross axis in both align modes), and each
  subtree carries its left/right contour as a piecewise function of the
  growth axis. Placing a sibling merge-scans those segments, so only
  nodes whose growth-axis ranges actually overlap demand separation —
  deep descendants are pushed clear of wide uncles, while subtrees whose
  ranges never meet still interleave on the cross axis (no degeneration
  to bounding-box packing). One engine now serves both `align` modes; the
  Buchheim lockstep walk, threads and shift/change machinery are gone.
  Children pack as tight as the contours allow (the previous engine's
  even-distribution redistribution is dropped) and parents still centre
  over their outermost children.

- **Elements with both text content and children no longer drop the
  children.** `SVGBuilder`'s serializer and DOM mounter treated `text`
  and `children` as mutually exclusive, which would have silently
  discarded `<animate>` children on `<text>` elements. Text now emits
  first, children after.
## 0.6.0

### Changed

- **Text measurement is deterministic across environments.** `measureText`
  used canvas in the browser and a table in Node, so a picture rendered
  server-side and re-rendered on the client measured differently and the
  diagram reflowed on hydration — auto-sized nodes, label placement and
  `{ fit: true }` viewBoxes all depend on it. The default backend is now
  a built-in per-character width table used identically in Node, workers
  and the browser.

  Accuracy improved substantially as a side effect. The old model charged
  every character the same 0.55 em, which over a sample of realistic
  labels was off by a mean of 42% and up to 148% (`"i"` measured 148% too
  wide, `"W"` 42% too narrow, `"CEO"` 24% too narrow — that last kind
  overflowed its own box). Widths now come from the Adobe core-14 AFM
  metrics: exact for Helvetica, Arial and Liberation Sans, for Times New
  Roman and Nimbus Roman, and for Courier clones. Bold widens
  proportional faces by 5%; full-width forms (CJK, kana, Hangul) advance
  a whole em instead of 0.55.

  Browser-only projects using a webfont with different metrics can opt
  back in with `setTextMeasurementBackend('canvas')`, at the cost of the
  SSR agreement. 29 example snapshots moved; auto-sized boxes now contain
  their text in cases where they previously clipped it.

- **`tree()` packs siblings by contour instead of bounding box.**
  Reingold–Tilford, via Buchheim et al. 2002's linear-time formulation,
  generalized for variable node sizes. Previously each subtree reserved
  its widest level's width at *every* level, so two subtrees whose widest
  levels sat at different depths could never interleave even when nothing
  collided — on random trees 74% of drawings carried reclaimable space,
  a mean of ~4 node widths (worst case ~13). Now they mesh: drawings are
  15–20% narrower, with `siblingDistance` still honored exactly and no
  overlaps.

  Two visible changes: layouts are tighter, and a parent now sits midway
  between its outermost children's *centers* (so its edges are
  symmetric) rather than at the center of their combined span. Three
  example snapshots moved accordingly.

- **Network simplex micro-optimizations.** Queue traversals use a head
  index instead of `Array.shift()`, and `balanceRanks` keeps one rank
  histogram instead of rebuilding it per vertex (O(V²) → O(V)). Layout
  output is unchanged; `layered()` builds are ~10% faster at a few
  hundred nodes. The dominant cost remains the per-pivot low/lim and
  cut-value recomputation — see `coordinates: 'brandes-koepf'` to avoid
  it entirely.

### Fixed

- **`layered()` options no longer lose their defaults to an explicit
  `undefined`.** `layered({ nodeSep: maybeUndefined })` spread the
  `undefined` over the default, and the option then reached the layout
  as `NaN`. Undefined entries are now dropped before merging.

- **Self-edges draw a real loop.** `edge('A', 'A')` produced a
  zero-length path that painted nothing, and `loopEdge` was worse than
  it looked: `'auto'` anchors resolve along the ray toward the other
  endpoint, which for a self-edge is `atan2(0, 0)` = 0, so *every* loop
  started and ended on the node's east boundary whichever way it bulged.
  Its angle table was wrong too — `loop above` put one control point
  above the node and the other below it, swinging the curve around the
  left side instead.

  Both ends now land on the boundary in the out and in directions, so
  the loop hangs off the named side and scales with the node instead of
  a fixed nominal chord. A new `loop: 'above' | 'below' | 'left' |
  'right'` option is TikZ's `to[loop above]`, and a self-edge with no
  angles given defaults to a loop above rather than painting nothing.
  Explicit `out`/`in`/`looseness`/anchors still win.

  `LOOP_ANGLES` is exported for the mapping. The three examples using
  self-loops (`dfa-acceptor`, `tcp-states`, `edge-routing`) had all
  hand-copied the old broken angles; they now use `loop: 'above'`.

- **`layered()` handles self-edges.** A self-loop used to enter the
  pipeline as an ordinary edge: it skewed the crossing counts, added a
  useless vertex to the coordinate simplex, and then rendered as a
  degenerate zero-length edge. It is now held out of the layout
  entirely — ranks and coordinates are identical with or without it —
  and re-attached at render time as a loop, defaulting to the side that
  does not collide with the rank direction (`'right'` for vertical
  growth, `'above'` for horizontal). `LayeredEdgeSpec.loop` overrides.
  `incoming`/`outgoing` report the node as its own neighbour.

- **`layered()` no longer hangs on some node sizes.** The network
  simplex tested edge tightness with `slack === 0`. Ranks are integers
  when it assigns ranks, but the coordinate pass feeds it separator
  edges whose length is `halfWidth + nodeSep + halfWidth` — measured text
  extents, so arbitrary reals. A slack of 7.1e-15 then made
  `feasibleTree` spin forever: `tightTree` refused to absorb the edge,
  `findMinSlackEdge` handed the same edge back, and shifting the tree by
  7.1e-15 changed nothing. Tightness and cut-value sign now carry a 1e-9
  tolerance. Latent since the coordinate pass landed; reachable with any
  font size or node text whose measurement happens to leave that residue.

- **KaTeX labels no longer wrap mid-formula in the browser.** KaTeX
  emits multiple `.base` spans (e.g. for `$A \cap B$`) and its CSS only
  applies `white-space: nowrap` per `.base`; the foreignObject's inner
  div now sets `white-space: nowrap` itself, so a box measured before
  KaTeX's web fonts load overflows symmetrically around the anchor
  point instead of wrapping the second base onto its own line.

### Added

- **Clusters — `layered().cluster(name, members, options?)`.** A subgraph
  box, Graphviz's `subgraph cluster_x`. The result carries each cluster's
  `bounds`, a ready-made `rect`, its member nodes and its label.

  It is a layout *constraint*, not a bounding box after the fact —
  `rectFit` already did that. Members are kept contiguous in every rank
  they occupy (crossing minimization gained an order-preserving group
  repair), and left/right border vertices go on every rank the cluster
  spans, including ranks it has no member on, so a foreign edge passing
  the cluster is pushed clear of the box rather than routed through it.
  Border vertices carry a per-vertex `gap` that overrides `nodeSep`, so
  the box hugs its contents; `clusterPadding` defaults to 12 and is
  overridable per cluster. Both coordinate assigners are supported.

  Two consequences worth knowing: adding a cluster can move nodes,
  because the border chains give the coordinate pass structure it did not
  have before; and the box counts as content, so `at` anchors the box
  rather than the leftmost node.

  **Clusters nest**: a member may be a node or another cluster, which
  must already be declared. Each entity has at most one direct parent, so
  the nesting is a tree. Contiguity is enforced at every level — the
  ordering repair recurses down the nesting path, and `groupPin` applies
  among a block's own contents, so a cluster's borders end up outside its
  members *and* outside any nested box. A parent absorbs its children's
  boxes, so nesting holds even when a child asks for more padding than
  its parent. Each cluster reports its `depth`, `parent` and `children`,
  and `nodes` is transitive; paint boxes outermost first.

  **Per-cluster growth direction**: `cluster(name, members, { grow })`
  gives a cluster its own rank direction — a left-to-right stage inside a
  top-to-bottom diagram. Such a cluster cannot be an ordering constraint,
  since two rank directions have no common rank assignment, so it is laid
  out as a graph in its own right, collapsed to a single placeholder node
  the size of its box, and the parent laid out around it; the sub-layout
  is then re-run at the position its placeholder ended up in. Re-running
  rather than translating keeps every coordinate coming from the layout
  itself.

  Edges crossing the boundary are given to the parent so it ranks the
  cluster correctly, then rebuilt against the real endpoints, so they
  attach to the node they name rather than to the box. Adjacency,
  `getNode` and `level()` all report real nodes — nothing internal leaks
  — and the cluster counts as a single rank of the outer graph. It
  composes in every direction: inside a plain cluster, containing one, or
  nested in another independently-grown cluster.

  **Edges may name a cluster**: `edge('client', 'svc')` arrives on the
  box border rather than on a node inside it, and cluster-to-cluster
  edges work the same way. Ranking still needs a real vertex, so the
  layout runs against a representative member — the cluster's entry (a
  member with no edge from inside) for an edge coming in, its exit for
  one going out — and only the drawn geometry uses the box. `Rectangle`
  is `Anchorable`, so the edge's usual boundary resolution does the
  clipping. For a cluster with its own `grow` the box *is* the
  placeholder the parent laid out against, so its edge is kept as the
  parent drew it instead of being rebuilt against a member.

  Ill-defined cases throw: a cluster to itself, a cluster to a node
  inside it, and one nested cluster to another.

  Overlapping clusters throw rather than laying out wrongly.

- **`Edge.bounds`.** `Edge` was in the `Renderable` union but had no
  `bounds`, so `pic.draw(someEdge)` with `{ fit: true }` threw a
  TypeError inside the bounds walk. Bend points and, on curved edges, the
  bezier control points are included, so a bent edge or a self-loop is no
  longer clipped by a fitted viewBox.

- **Scopes — `pic.scope(options, build)`.** TikZ's `\begin{scope}`. The
  picture's flat item list becomes a tree: a scope holds its own items,
  cascades a `style` onto the nodes, edges and shapes inside it, and can
  carry a `transform`/`scale`, `opacity`, `clip`, `className` and `id`
  as group properties. A scope accepts every verb a picture does,
  including nested scopes, and returns the container so the chain
  continues.

  This is mainly a *composition* primitive rather than a styling
  convenience: until now a picture had exactly one global transform, so
  the same sub-assembly could not be drawn twice at two positions
  without recomputing every coordinate by hand. Geometry inside a scope
  stays in the scope's own coordinates and the transform rides on a
  `<g>`, so strokes and arrow tips scale with it.

  Node names stay global to the picture, as in TikZ, and resolve into
  whichever container asks for them — so an edge declared at picture
  level can join nodes declared in different scopes, and `resolve()`
  always returns picture space. `{ fit: true }` folds scope transforms
  into the content bounds.

  Two carve-outs in the cascade, both deliberate: `path()` keeps its
  invisible baseline (an enclosing `stroke` must not make every `\path`
  visible), and text is not restyled (a scope `fill` for shapes must not
  recolor every label). `PictureRenderer` gains optional
  `beginGroup`/`endGroup`; the style cascade needs neither, so existing
  four-method backends keep working.

  Purely additive — a picture with no scopes emits byte-identical SVG.

- **`layered({ coordinates: 'brandes-koepf' })`.** A linear-time
  alternative to the default Gansner auxiliary-graph network simplex for
  cross-axis coordinate assignment (Brandes & Köpf 2002). Ranks and
  left-to-right order are unchanged — only the spacing within each rank
  differs. Long edges stay perfectly straight; spacing is slightly less
  symmetric than `'gansner'`, which remains the default because it is
  prettier and fast enough for hand-authored diagrams. On a chain-like
  DAG the difference is 284 ms → 5 ms at 200 nodes and 12.9 s → 18 ms at
  1,000; 4,000 nodes lay out in 68 ms where the default is impractical.
  The block compaction is iterative rather than the paper's recursion, so
  deep dummy chains cannot overflow the stack.
- **`tree({ align: 'rank' })`.** Align every depth level to one column
  (center-aligned tiers) for org-chart/pipeline trees; the inter-level
  gap is `levelDistance` between the two levels' widest nodes. Default
  `'parent'` keeps the per-parent tidy-tree behavior.
- **`layered()` — Sugiyama-style DAG layout.** Nodes and edges declared
  by name; multi-parent support; DFS cycle removal (back-edges reversed,
  original direction restored at render), network-simplex rank assignment
  (Gansner et al. 1993 + TikZ's balance pass), dummy nodes for multi-rank
  edges. `rankSep` / `nodeSep` are edge-to-edge gaps.
- **`layered()` crossing minimization.** Weighted-median + transpose
  sweeps (TikZ `CrossingMinimizationGansnerKNV1993`) with a weighted
  bilayer cross count (Barth et al., via dagre) and an early-stop
  keep-best loop. `LayeredEdgeSpec.weight` now genuinely biases the
  kept order.
- **`layered()` network-simplex coordinate assignment.** The secondary
  axis is computed by network simplex on an auxiliary graph (Gansner et
  al. 1993 §5: edge nodes weighted 8/2/1 by dummy-ness, weight-0
  separator edges) plus TikZ's left/right balance pass — balanced,
  symmetric drawings with straight multi-rank dummy chains. The
  secondary component of `at` now anchors the first box edge.
- **`Edge` bend points.** `EdgeOptions.bendPoints` renders a polyline
  path through intermediate points (TikZ `bend_points`), with `'auto'`
  endpoints aiming at the first/last point; used by `layered()` for
  multi-rank edges.
- **Examples: earth-orbit and euler-line use border-aware node
  labels.** Markers are now small circle nodes with `labels:` entries
  (measured, `distance`-gapped), so label text can no longer overlap
  the marker discs. The earth-orbit sun disc no longer overlaps the
  perihelion Earth dot (smaller radii).

### Changed

- **Size-aware tree layout.** `tree()` now auto-measures every node and
  treats `levelDistance` as an **edge-to-edge gap** along the growth
  axis (previously a center-to-center constant). Children align their
  near edges at the parent's far edge + gap, so horizontal trees with
  variable-width labels no longer overlap or waste columns.
- **Per-node `sep`.** `TreeNodeSpec.sep` and `TreeNodeBuilder.sep(d)`
  override `levelDistance` for a single node's children — e.g. a small
  gap under an invisible zero-size spacer root.
- Shared layout primitives extracted to `src/layout/shared.ts`
  (`measureNode`, `contentToNodeOptions`, axis helpers) for the other
  builders to consume.

## 0.5.0

Fluent pen statements, named coordinates, and real arc math.

### Added

- **`Pen` — fluent TikZ path statements (`pic.pen()`).** TikZ threads
  an implicit pen through `\draw (a) -- (b) node[right]{x} -- cycle`;
  `pic.pen()` is exactly that as a chain. Full verb vocabulary:
  `moveTo`/`lineTo`/`to` (`--`), `hvTo`/`vhTo` (`-|`,`|-`),
  `curveTo`/`smoothCurveTo`/`quadraticTo` (`.. controls ..`),
  `through`/`bendTo`, `arcTo`/`circularArcTo` (SVG endpoint arcs), and
  `close()` (`-- cycle`). `.label(text, { at })` hangs on the pen
  position; `{ pos, offset }` rides the operation just drawn by arc
  length (TikZ `node[midway]`) — lines, corners (both legs), curves,
  and arcs. `pen.push(options)` restyles mid-statement (options
  inherit and override; `mode` can switch). Pens register with the
  picture at `pic.pen()` time and expand lazily at render/bounds time,
  so they interleave with other calls and work with `{ fit: true }`.
- **Named coordinates.** `pic.coordinate(name, at)` (TikZ
  `\coordinate`) and `pen.coordinate(name)` name points mid-statement;
  names resolve everywhere node names do — `edge('A','B')`,
  `pic.resolve('A')`, and every pen verb endpoint
  (`pen.moveTo('A').lineTo('B')`). Anchors on a coordinate resolve to
  the point itself.
- **CSS-alias opacity keys.** `RenderStyle` accepts
  `'stroke-opacity'`/`'fill-opacity'` as documented aliases of the
  camelCase keys (camelCase wins when both are set).

- **Compile-time shape names via `ShapeRegistry`.** `ShapeType` is now
  `keyof ShapeRegistry`, an augmentable interface, instead of a closed
  union plus a `string & {}` escape hatch. Built-in shape names
  autocomplete in `node({ shape: … })`, and the circuits extension
  augments its nine symbol names in — `shape: 'op amp'` autocompletes,
  and misspellings like `shape: 'ressistor'` are compile errors.
  Compile-time assertions keep the interface in sync with the runtime
  `SHAPE_TYPES` list / `CIRCUIT_SHAPES`.
- **Typed-first circuit demos.** The symbol gallery, RC-filter, and
  op-amp cards now lead with the `circuit.*` builders and typed symbol
  instances (`u1.minus` / `u1.out` port Points); the strings-vs-typed
  comparison card moved up right after the gallery.
- **TikZ-style placement for bare text.** `pic.text(p, 'h',
  { at: 'south east', distance: 4 })` is `\node[below right] at (p) {h}`
  — compass names, aliases, or angles, with `distance` as a
  point-to-border gap (same ray math as `Node.labelPoint`; text
  anchors like `'base'` are rejected). Works for KaTeX math labels too.
  New exported helper `placeText(point, text, placement)` computes the
  placed center; new `PictureTextOptions` type extends `TextOptions`
  with `at`/`distance`.
- **Labels on the draw verbs.** `draw`/`fill`/`filldraw`/`path` accept
  `label`/`labels` (the shared `NodeLabel` vocabulary) —
  `pic.draw(l, { label: { text: 'x', at: 'east' } })` is TikZ's
  `\draw … node[right]{x}`. Placement references the shape's anchor
  (a horizontal line's `'east'` is its right endpoint), pushed outward
  by `distance`; desugared into text items at call time, so every
  backend (and KaTeX) supports them. New `DrawOptions` type.
- **`rotateText: false` on nodes** keeps the node's own text upright
  on a rotated node — the TikZ plain-`rotate` vs
  `rotate` + `transform shape` split, which jikz fuses by default.
  Labels are unaffected (positions follow `frame`; text always
  upright).
- **Circuit port-name vocabulary.** New constants + unions —
  `TWO_TERMINAL_PORTS`, `OPAMP_PORTS`, `GROUND_PORTS`, `CIRCUIT_PORTS`
  with `TwoTerminalPort`/`OpAmpPort`/`GroundPort`/`CircuitPort` types —
  so `const p: OpAmpPort = 'out'`; ``wire(pic, [`U1.${p}`])`` makes
  typo'd ports compile errors in user code. A test pins the constants
  equal to the runtime port tables.
- **Typed `shapeOptions` per shape name.** The `ShapeRegistry`
  interface values now carry the shape's options type:
  `node({ shape: 'star', shapeOptions: { points: 8 } })`
  autocompletes and excess/typo'd keys are compile errors. Typed for
  `star`, `regular polygon`, `rounded rectangle`, `chamfered
  rectangle`, and all circuit variants (via the extension's
  augmentation — `resistor` knows `variant: 'ansi' | 'iec'`); untyped
  shapes stay permissive. `NodeOptions`/`Picture.node` are generic
  over the shape spec; new exported `ShapeOptionsFor<S>`.
- **KaTeX-aware label sizing.** `MathRenderer` gains an optional
  `measure(tex)` — implemented by `katexAdapter` via an offscreen
  probe (browser-only; undefined headless) — and math foreignObjects
  now size to the rendered formula instead of a fixed 200×50 box.
  Placement estimates (`placeText`, node/draw labels, fit bounds)
  strip `$…$` delimiters and measure the TeX body via the shared
  `estimateLabelSize`. `DEFAULT_LABEL_DISTANCE` /
  `DEFAULT_LABEL_FONT_SIZE` moved to `text/placeText` (re-exported
  from `node/Node` — no API change).
- **Along-path draw labels.** Draw labels gain TikZ's `node[midway]`
  family: `{ pos: t, offset }` places the label at path parameter `t`,
  pushed `offset` px left of travel (matching `Edge`'s
  labelPos/labelOffset). Works on `Line` (new `pointAt`/`tangentAt`),
  `Arc`, and `Path` (numeric tangent); `Circle` rejects `pos` with a
  pointer to `{ at: <angle> }`. The angle-marking demo card now rides
  its arcs instead of hand-computing bisector points.
- **Auto-fit viewBox.** `toSVG({ fit: true, padding })` /
  `mount(container, { fit: true })` compute the viewBox from content
  bounds — TikZ's auto-sizing, so scenes straddling the origin need no
  hand-computed size or centering `Transform`. New
  `Picture.contentBounds()` and `PictureViewBox`; `SVGBuilder`'s
  viewBox gains an optional origin (`x`/`y`). Fit composes with the
  canvas transform (content bounds are mapped through it). The
  unit-circle demo card now uses it — the manual translation is gone.
- **`frame` option on labels.** `NodeLabel.frame` selects the frame
  `at` is interpreted in: `'local'` (node-label default — the label
  rides the node's rotation, TikZ `transform shape` label semantics)
  or `'screen'` (draw-label default — screen-absolute direction from
  the shape as drawn, TikZ page-frame path-node semantics; `'north'`
  is always the visual top, even on rotated shapes). Label text stays
  upright in both frames. On plain (unrotated) geometry both coincide.

### Breaking

- **`ShapeSpec` no longer accepts arbitrary strings.** Custom shapes
  registered at runtime with `registerShape('house', …)` must also be
  registered at the type level to be used by name:
  ```ts
  declare module 'jikz' {
    interface ShapeRegistry { house: {} }
  }
  ```
  Alternatively, pass a pre-constructed instance:
  `node({ shape: new House({ … }) })` (unchanged, no name needed).
- **`dist` now ships per-file `.d.ts`** instead of a single rolled-up
  `index.d.ts` (the rollup dropped the circuits module augmentation).
  `dist/index.d.ts` remains the types entry point.

### Fixed

- **Real arc math for `Path` `A` segments (SVG §F.6.5).**
  `Path.length` no longer assumes a quarter circle at the average
  radius; `Path.pointAt` no longer silently SKIPS arc segments;
  `Path.bounds` now includes arc bulge extremes (exact, not sampled).
  Endpoint→center conversion includes the mandatory radius correction
  and the degenerate cases (zero radius → line, `from == end` →
  omitted). Everything sampling `pointAt`/`length` — decorations,
  offset/smooth, fit viewBoxes on arc bulges, pen `pos` labels on
  arcs — was wrong on arc-containing paths and now works.
- **Opacity aliases were silently dropped.**
  `{ style: { 'fill-opacity': 0.15 } }` type-checked but rendered at
  `fill-opacity: 1` — the mapper only read camelCase, and
  `mergeStyles`' defaults shadowed the alias. Aliases are now
  normalized at merge time and read at render time.

## 0.4.0

Extensibility release: every TikZ-style extension point is now a
registry, plus an anchor-convention bugfix.

### Fixed

- **Inverted north/south anchors on complex shapes (bug).** Complex
  shapes (`star`, `cloud`, `signal`, `single arrow`, `double arrow`,
  `isosceles triangle`, `regular polygon`, `starburst`, `dart`, `kite`,
  `circular sector`) passed math-convention angles to `boundaryPoint`,
  so `anchor('north')` returned a point *below* center (and numeric
  anchors silently followed TikZ's convention instead of the documented
  screen convention). All compass anchors now follow `ANCHOR_ANGLES`
  (0° = east, 90° = south, 270° = north), matching the README and the
  geometry primitives. A cross-shape consistency suite
  (`test/geometry/AnchorConsistency.test.ts`) now pins the convention
  for every shape type.

### Added

- **Shape registry** — `registerShape(name, factory)`, `createShape`,
  `hasShape`, `registeredShapeNames`. Custom shapes are usable by name
  anywhere built-ins are: `node({ shape: 'house' })`, `Picture`, layout
  builders. New `NodeOptions.shapeOptions` forwards shape-specific
  options (`{ points: 8 }`) through `node({ shape: 'star' })`.
- **`AnchoredPolygon` base class** — define a custom shape by declaring
  only `vertices` + `moveTo`/`resize`; anchors (compass + custom via
  the `customAnchor` hook), `boundaryPoint` ray-casting, `contains`,
  `bounds`, and `toSVGPath` are derived. 9 built-in shapes migrated to
  it, eliminating ~800 lines of duplicated anchor/geometry code.
- **Arrow tip registry** — `registerArrowTip(name, def)` with TikZ-style
  marker artwork; `EdgeOptions.arrowStart`/`arrowEnd` accept registered
  names.
- **Fill pattern registry** — `registerPattern(name, def)`; custom
  patterns usable via `style: { fillPattern: 'my pattern' }`. Unknown
  patterns throw with the list of known names.
- **Decoration registry** — `registerDecoration(name, fn)`;
  `decoratePath(path, name, options)` consults it. **Behavior change:**
  unknown decorations now throw (with known names) instead of silently
  returning the original path.
- **Backend decoupling** — `Picture.renderWith(renderer)` compiles a
  picture through any object implementing the new `PictureRenderer`
  interface (4 methods); `toSVG()`/`mount()` are thin conveniences over
  it. `Renderer` is now generic: `Renderer<TEl, TCtx>`.
- **Injectable math rendering** — `new SVGRenderer(draw, style,
  { mathRenderer: katexAdapter(katex) })`. Reading KaTeX from the
  global scope still works but is **deprecated** (one-time warning) and
  will be removed in a future release.
- New exports: `DefsManager`, `LayerStack`, `MathRenderer`,
  `katexAdapter`, `resolveMathRenderer`, `isLaTeX`, `extractLaTeX`,
  `resolveArrowTipKind`, `getArrowTip`, `hasArrowTip`,
  `registeredArrowTips`, `getPatternDefinition`, `hasDecoration`,
  `registeredDecorations`, `rayEdgeIntersection`, `pointInPolygon`,
  `polygonBounds`, `PATH_MODE_STYLE`, `mergePathMode`, `ShapeSpec`.
- Renderables now carry discriminator tags (`kind` on Point/Path/Line/
  Arc/Node/Edge, `type` on shapes); the render guards consult tags
  first and keep structural checks as a legacy fallback — no more
  negative duck-typing (`!('arrowEnd' in obj)`) for built-ins.

### Changed (internal)

- `SVGRenderer` decomposed: def bookkeeping → `DefsManager`, layer
  stacks → `LayerStack`, math → injectable `MathRenderer`; arrow tips
  live in `render/ArrowTip.ts`. `SVGRenderer.renderPicture` delegates
  to `Picture.renderWith`.
- `chainFrom` no longer pokes private fields via `as any`
  (`ChainBuilderImpl.adoptNode`); `Transform.clone` no longer needs an
  `as unknown as Matrix` cast.

## 0.3.0

Typed styles: TikZ's option list as data, plus the marker fixes.

### Added

- **`dash` style field** with the TikZ dash vocabulary
  (`'dashed'`, `'densely dotted'`, …) as a literal-union type
  (`DashPatternName`, derived from the exported `DASH_PATTERN_NAMES`
  array). Previously `dash` wasn't a field at all — it was silently
  ignored, which is why the dash demo rendered solid lines.
- **Array form of `style`** — `style: [thick, dashed, red]` merges
  left-to-right (later wins, TikZ's rule), mixing named preset objects
  with inline overrides. Works on every verb and render call.
- **Named preset objects** exported from the package root (`thick`,
  `dashed`, `red`, `ultraThick`, `denselyDashed`, `patternBricks`,
  `shadowLg`, `roundedFull`, …): frozen, camelCase versions of the
  TikZ preset names; unknown names are now import/compile errors
  instead of silent no-ops. `PRESET_OBJECTS` for introspection.
- Unknown names in `parseStyleString`/`applyPreset` now `console.warn`
  instead of failing silently.

### Fixed (from user screenshots)

- **Arrowhead markers were clipped in browsers**: `SVGBuilder.marker()`
  emitted no `viewBox`, so marker artwork rendered unscaled and
  bottom-clipped (notched stealth heads, floating latex chevrons,
  stubby bars).
- **Start markers misrendered in some engines** (`auto-start-reverse`
  misapplied): start markers are now separate defs with pre-mirrored
  artwork and plain `orient="auto"`.

## 0.2.1

Shape-extent contract, TikZ arrow specs, and a real demo catalogue.

### Fixed

- **Shape extent contract**: every shape's drawn outline now stays
  inside its declared box (appendages like callout pointers, magnifier
  handles, and arrow head flares are drawn *inside*, not outside), the
  `width`/`height` getters agree with `bounds`, and `bounds` is
  centered on `at`. Previously 18 of 33 shapes drew outside their
  declared size and 6 were off-center, breaking label placement and
  layout math. Symmetric shapes (circle, star, regular polygon, …) may
  still grow to `max(w,h)` TikZ-style, but report it honestly.
- **TikZ arrow specs work**: `arrowEnd: '->' / '<-' / '<->'` (the most
  TikZ-natural spellings) previously rendered no arrowhead at all.
  `'<-'` redistributes the tip to the start, `'<->'` tips both ends.
- Removed all secret per-shape minimum sizes that silently overrode
  the declared width/height.
- Screen-convention corrections in shape defaults: magnifier handle
  and magnetic-tape tail now point down-right as documented.

### Changed

- **Demo catalogue rebuilt**: 25 demos (was 8) covering points/TikZ
  operators, intersections, triangle centers, conics, plotting,
  anchors, all 33 shapes, edge routing, arrow tips, path builder,
  decorations, dash patterns, braces, fill patterns, gradients,
  shadows, double lines, layers, chain/matrix/tree layouts, and KaTeX
  math. Shape-gallery labels are placed from measured `bounds`.
- `DEFAULT_SHAPE_OPTIONS` min size is now 20×20 so direct shape
  factories without explicit sizes produce visible (not zero-size)
  shapes.

## 0.2.0

The fundamentals release: uniform conventions, honest rendering, and a
finished core refactor. **Contains breaking changes.**

### Breaking

- **Anchor angles adopt the screen convention.** Named anchors
  (`north`, `south west`, …) are unchanged in meaning — `north` is the
  visual top — but previously resolved to the *opposite* side of the
  shape; that bug is fixed. **Numeric** anchors changed meaning:
  `A.90` was north, is now south (0° = east, clockwise positive, so
  north = 270°). Named anchors match TikZ; numbers match the screen.
- **`Node.above()/below()/leftOf()/rightOf()` use TikZ positioning
  semantics** — `distance` is now the edge-to-edge gap (previously
  anchor-to-center), matching `nodeAbove()`/`nodeAt()`. Use
  `Node.positioned()` for anchor-to-center placement.
- **Nodes with text but no explicit size now auto-size** from measured
  text (canvas in browsers, font-metrics table in Node) instead of
  collapsing to the 20px minimum. `textWidth`/`textHeight` remain as
  explicit overrides.
- **Bend direction corrected**: positive `bendAngle` / `bendLeft()`
  now genuinely bend left of travel (TikZ `bend left`); they
  previously bent right. Edge labels default to the left of travel
  (TikZ `auto=left`); they were on the right. `loopEdge('above'/
  'below')` loops on the correct side.
- **SVG.js removed.** The renderer emits through jikz's own
  `SVGBuilder` (string-first, zero dependencies, works in Node). The
  `@svgdotjs/svg.js` dependency and vite externals are gone.
- **Export surface trimmed**: pattern/gradient/shadow registry
  internals (`generatePatternId`, `normalizeGradientSpec`,
  `parseColorForFilter`, color helpers, …) are no longer exported from
  the package root. All remain available from deep paths.
- `node/shapes/` moved to `src/geometry/complex/` (deep imports only;
  package-root API unchanged).

### Added

- **`Picture.text(at, text, options)`** — bare centered text
  (TikZ `\node at (x,y) {…}`), KaTeX-aware.
- **`measureText()`** exported; powers node auto-sizing.
- **Every geometry type is renderable** in pictures: `Ellipse` gets a
  native element; Triangle/Parabola/Hyperbola/Plot/complex shapes
  render via a generic path fallback.
- **`SHAPE_TYPES`** exported const array — the single source of truth
  for `node({ shape })` strings (33 types).
- `isEllipse` guard; `renderEllipse` / `renderShape` on `SVGRenderer`.

### Fixed

- **KaTeX rendering works again** (was silently dead since the
  string-first refactor): math embeds via `foreignObject` +
  `builder.raw()`, no DOM required, no more swallowed TypeError or
  leaked empty elements.
- **Arrowheads follow the edge stroke color** (per-color marker
  variants; SVG markers can't inherit it).
- Positioning gaps measured from the correct edge of asymmetric shapes.

### Internal

- Snapshot suite rebuilt and expanded to 17 scenes covering named
  anchors, all 33 shapes, patterns, gradients, shadows, layers, double
  lines, KaTeX (stubbed), and full pictures.
- CI (build + test on Node 20/22). README with a conventions section.
- `node_modules`/`dist` no longer tracked in git.
