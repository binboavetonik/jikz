/**
 * Example registry — single source of truth for the demo page, the
 * docs, and the snapshot test suite.
 *
 * Each sibling file is a self-contained example: real, type-checked,
 * snapshot-tested TypeScript that imports from '@ozan.e/jikz' (aliased to
 * src/ in dev/test) and default-exports render(container). The raw
 * source is loaded alongside so the demo page's Code tab shows
 * exactly what ran — nothing is hidden in a harness.
 */

/**
 * Cookbook category — texample-style grouping by task/domain.
 * `docs/cookbook/` is generated from this data.
 */
export type DemoCategory =
  | 'geometry-math'
  | 'physics-engineering'
  | 'graphs-networks'
  | 'statistics-data'
  | 'cs-automata'
  | 'machine-learning'
  | 'diagram-layout'
  | 'nodes-edges'
  | 'paths-decorations'
  | 'custom-extension'
  | 'app-prototypes'

export interface DemoMeta {
  id: string
  category: DemoCategory
  title: string
  description: string
}

/**
 * Category display order + copy, shared by the demo page (tab bar)
 * and the cookbook generator.
 */
export const CATEGORY_INFO: [DemoCategory, string, string][] = [
  ['geometry-math', 'Geometry & math',
    'Constructions, theorems, conics, plots, and fractals — the texample.net/science heartland.'],
  ['physics-engineering', 'Physics & engineering',
    'Optics and circuit schematics — ports, typed symbols, and wires instead of coordinates.'],
  ['graphs-networks', 'Graphs & networks',
    'Complete graphs, state machines, graphical models — named nodes and boundary-aware edges.'],
  ['statistics-data', 'Statistics & data',
    'Charts and distributions built from raw arrays — data in, diagram out, no chart library between.'],
  ['cs-automata', 'Computer science & automata',
    'State machines, trees, nets, and branch graphs — the diagrams CS textbooks run on.'],
  ['machine-learning', 'Machine learning',
    'Networks, cells, and matrices — the figures of a paper, with the arithmetic done in the drawing.'],
  ['diagram-layout', 'Diagram layout',
    'Chains, matrices, trees, and fit-boxes: declare structure, get coordinates.'],
  ['nodes-edges', 'Nodes & edges',
    'Feature tours of the node/anchor/label and edge-routing systems.'],
  ['paths-decorations', 'Paths, decorations & styles',
    'Feature tours of pen statements, path surgery, decorations, and the style vocabulary.'],
  ['custom-extension', 'Custom extensions',
    'defineShape, definePattern, clip paths — TikZ-library-style extension on public seams.'],
  ['app-prototypes', 'Application prototypes',
    'Real app sketches (chess study tools) — diagrams derived from data, not coordinates.'],
]

export interface Demo extends DemoMeta {
  /** The example's full source, as displayed in the Code tab. */
  source: string
  /** The example's default export. */
  render: (container: HTMLElement) => void
}

// Eagerly import every example module AND its raw source. manifest.ts
// itself is excluded from both globs.
const renderers = import.meta.glob<(container: HTMLElement) => void>(
  ['./*.ts', '!./manifest.ts'],
  { eager: true, import: 'default' },
)
const sources = import.meta.glob<string>(
  ['./*.ts', '!./manifest.ts'],
  { eager: true, query: '?raw', import: 'default' },
)

// Display order and copy live here; code lives in the example files.
const meta: DemoMeta[] = [
  {
    id: "transformer",
    category: "machine-learning",
    title: "The Transformer",
    description: "Encoder and decoder, block by block. Blocks are named nodes, the residual connections one helper called five times, and the red line carries the encoder's output into the decoder's cross-attention.",
  },
  {
    id: "sequence-diagram",
    category: "cs-automata",
    title: "Sequence diagram",
    description: "A UML sequence diagram from a list of messages: a cache miss, from request to reply. Replies are dashed, a message to oneself loops, and the bars show who is at work. A new message in the list moves the rest down.",
  },
  {
    id: "shortest-path",
    category: "graphs-networks",
    title: "Shortest path — Dijkstra's algorithm",
    description: "Drag the slider to settle one node at a time: distances fall as shorter ways are found, and the red route appears once the goal is settled. The algorithm runs in the example, and each drawing is a function of its state.",
  },
  {
    id: "field-lines",
    category: "physics-engineering",
    title: "Electric field lines",
    description: "Two charges and the field between them. Each line is followed step by step in the direction of the field, with an arrow on it where it is clear of the charge. Change a charge or add one, and the lines follow.",
  },
  {
    id: "feynman-diagram",
    category: "physics-engineering",
    title: "Feynman diagram",
    description: "An electron and a positron become a quark, an antiquark and a gluon. The kinds of line are decorations: a snake for the photon, a coil for the gluon, and an arrow marked on the path for matter.",
  },
  {
    id: "geometry",
    category: "geometry-math",
    title: "Bare geometry — draw / filldraw",
    description: "TikZ-style path verbs on raw geometry. `filldraw` strokes and fills; `draw` strokes only. No renderer methods in sight — the picture is its own compile target.",
  },
  {
    id: "tikz-frame",
    category: "geometry-math",
    title: "A TikZ figure, line for line — the math frame",
    description: "picture({ frame: 'math' }) takes TikZ's own numbers: y up, counter-clockwise angles, centimetres. The pen's TikZ operations do the rest — grid, circle, arc[start angle, end angle, radius], ++(0,-0.5) as rel(0, -0.5) — plus a pin, a sloped midway label, xcolor mixing (gray!40) and a sized Stealth tip. Compare the six \\draw lines in the comment with the six statements.",
  },
  {
    id: "points-tikz",
    category: "geometry-math",
    title: "Points & TikZ operators",
    description: "`toward` is TikZ's (A)!t!(B) interpolation; `withYOf`/`withXOf` are the |- and -| operators: this point, with the y or the x of another.",
  },
  {
    id: "intersections",
    category: "geometry-math",
    title: "Intersections",
    description: "Exact line-circle and circle-circle intersections, marked on the drawing.",
  },
  {
    id: "triangle-centers",
    category: "geometry-math",
    title: "Triangle centers & circumcircle",
    description: "Centroid (where the medians meet) and circumcenter, over `Triangle.circumcircle` — the circle through all three vertices. Every marker is labelled off its own border, so no name lands on a dot.",
  },
  {
    id: "conics",
    category: "geometry-math",
    title: "Conic sections",
    description: "Ellipse, parabola, and hyperbola as first-class geometry, auto-fitted — the unbounded conics report the bounds of the range they draw.",
  },
  {
    id: "plotting",
    category: "geometry-math",
    title: "Function plotting — cartesian & polar",
    description: "Built-in plotting: sampled cartesian functions and polar curves.",
  },
  {
    id: "school-book-plot",
    category: "geometry-math",
    title: "School book axes — function plot",
    description: "TikZ's `school book axes`: axes through the origin with arrow tips, centred ticks, end labels and a single 0. Two functions through frame.fn (TikZ's `function` data format) label themselves at their ends; the tangent at x = 1 is a third function and a reference dot, all in data space, clipped to the plot area.",
  },
  {
    id: "bar-chart",
    category: "statistics-data",
    title: "Grouped bar chart",
    description: "The chart-library staple on ext/dataviz: a band x axis (one equal band per quarter, string samples resolve to their band), two unstacked bar series that group side by side inside each band automatically with a 2px gap, value labels on every bar, and the legend below the axes. No hand-computed bar x or width anywhere.",
  },
  {
    id: "log-axis-chart",
    category: "statistics-data",
    title: "Logarithmic axes",
    description: "TikZ's `logarithmic` axis with `exponential steps`: both axes are linear in log10, major ticks at the decades with 2…9 as minor ticks and a minor grid, domains widened to whole decades. On a linear axis these three scaling laws are one flat line and one wall; here the power laws are straight lines and n log n bends between them.",
  },
  {
    id: "animated-chart",
    category: "statistics-data",
    title: "Enter animations",
    description: "Declarative SMIL entrances: `enter: 'draw'` on the chart makes each line draw itself in (pathLength 1, a unit dash, offset 1 → 0), the bars grow from their baseline, the dashed target fades, all staggered in paint order. The animations are children of the series elements, so the static SVG plays them on open.",
  },
  {
    id: "interactive-chart",
    category: "statistics-data",
    title: "Interactive chart — tooltip, zoom, brush",
    description: "chartView() over a chart() spec: tooltip and crosshair follow the pointer, active dots mark the samples under it, legend rows highlight on hover and toggle on click, a drag across the plot zooms the x domain (double-click resets), and the brush strip below pans and resizes the window. Every render is the same pure chart(); interaction is one thin DOM adapter over the frame's hitTest and data-series tags.",
  },
  {
    id: "time-series-chart",
    category: "statistics-data",
    title: "Time axis",
    description: "Dates on the x axis: ticks land on calendar boundaries (the Mondays of a quarter) and each label says only what changed — the month on the 1st, the day otherwise — in UTC, so the picture is the same wherever it renders. Weekend NaNs break the line; a reference area marks launch week.",
  },
  {
    id: "stacked-area-chart",
    category: "statistics-data",
    title: "Stacked area chart",
    description: "Traffic by source as stacked areas: series with the same `stack` sit on each other and their samples are increments, so the top edge is the total and chart() widens the y domain to it. Smooth edges, a reference area marking the campaign weeks, the legend outside to the east.",
  },
  {
    id: "gantt-chart",
    category: "statistics-data",
    title: "Gantt chart",
    description: "A schedule from a list of tasks: each says how long it takes and what it waits for, and its start follows. A task that takes longer pushes everything behind it to the right.",
  },
  {
    id: "candlestick-chart",
    category: "statistics-data",
    title: "Candlestick chart",
    description: "TikZ's `candle stick plot`: a wick from low to high and a body from open to close, hollow rising and solid falling. A stepAfter line traces the closes and a dashed reference line marks their mean — all through chart(), whose y domain comes from the candles' lows and highs.",
  },
  {
    id: "pie-chart",
    category: "statistics-data",
    title: "Donut chart",
    description: "pie() with the style sheet's colours, a 2px canvas gap between slices, percentages inside the slices with room and outside the ones without, and a legend() built from the slices pie() returns.",
  },
  {
    id: "sparklines",
    category: "statistics-data",
    title: "Sparkline stat tiles",
    description: "TikZ's `datavisualization.sparklines`: word-sized lines with no axes, each with a normal band, a light fill and a dot on the last value, laid out as a row of stat tiles in one loop.",
  },
  {
    id: "dataviz-chart",
    category: "statistics-data",
    title: "chart() — ext/dataviz",
    description: "The datavisualization extension: chart() infers domains from the series (nice 1/2/5 ticks, bar baselines pinned at 0), draws axes with gridlines and labels, paints bar/line series through the frame's scales, and collects labeled series into a legend placed below the axes. No series names a colour — the default style sheet (TikZ's `vary hue`, a CVD-validated eight-hue palette) assigns one per slot. axes() and legend() stay available separately for layouts the builder doesn't anticipate.",
  },
  {
    id: "derivative-sketch",
    category: "statistics-data",
    title: "Function & derivative with tangent",
    description: "f and f' on shared axes; the tangent at x=3.5 comes from the derivative — the plot is y-flipped, so the screen angle is atan2(-f'(x)·yScale, xScale). The calculus-slide figure, no hand-computed slope.",
  },
  {
    id: "normal-curve",
    category: "statistics-data",
    title: "Normal curve with shaded tail",
    description: "The statistics-textbook figure: P(X > 1.5) as a polygon — the density sampled on [1.5, 3.5] by plot(), and the two points on the axis below its ends, so the fill lands between curve and axis.",
  },
  {
    id: "scatter-marks",
    category: "statistics-data",
    title: "Plot marks — scatter markers",
    description: "Noisy samples as a scatter of circleFilled markers over the curve they come from, with an asterisk mark every 15th sample — marks.every thins the markers without thinning the curve. Marks inherit the plot's stroke color.",
  },
  {
    id: "polar-roses",
    category: "statistics-data",
    title: "Polar rose gallery",
    description: "r = cos(k·θ) for k = 3, 5, 7 via plotRose — which knows an odd k closes after 180° and converts θ for you (plotPolar hands the function DEGREES).",
  },
  {
    id: "lissajous",
    category: "statistics-data",
    title: "Lissajous figures",
    description: "x = sin(a·t + δ), y = sin(b·t) through plotParametric — the 3:2, 3:4, and 5:4 frequency families side by side, one scale/offset pair per figure.",
  },
  {
    id: "box-plot",
    category: "statistics-data",
    title: "Box plot from raw data",
    description: "Quartiles computed in code; whiskers as one multi-subpath pen statement, boxes as filldraw pens, medians as thick lines. ext/dataviz owns the axis system — nice y ticks, group names as categorical x labels — and the boxes map through the frame's scales so medians sit exactly on the grid.",
  },
  {
    id: "node-auto-size",
    category: "nodes-edges",
    title: "Auto-sized node",
    description: "No width/height given — the node measures its own text, the same in Node and in the browser, and sizes the shape to fit.",
  },
  {
    id: "anchors",
    category: "nodes-edges",
    title: "Compass & angle anchors",
    description: "Every shape exposes named anchors (north … south west), aliases ('ne'), and numeric angles. Screen convention: 0° east, 270° = north.",
  },
  {
    id: "node-labels",
    category: "nodes-edges",
    title: "Node labels (TikZ label=)",
    description: "`labels` on a node are TikZ's `label=<angle>:<text>`: placed on the boundary (outer sep included), pushed out by `distance` — a border-to-border gap, so font size is accounted for. Accepts named anchors, aliases, and numeric angles (screen convention: 270° = north). `$...$` goes through KaTeX.",
  },
  {
    id: "node-to-node-edge",
    category: "nodes-edges",
    title: "Named-node edge (boundary-anchored)",
    description: "Reference nodes by name in `edge(...)`. A bare name resolves to the boundary point closest to the other endpoint — no manual padding. Swap to `'A.north'` / `'B.west'` to pin a specific anchor.",
  },
  {
    id: "shape-gallery",
    category: "nodes-edges",
    title: "Shape gallery — every built-in shape",
    description: "Every shape the library ships, iterated from jikz's own allShapes set. None is given a size: each grows until its name fits inside.",
  },
  {
    id: "edge-routing",
    category: "nodes-edges",
    title: "Edge routing — bends, out/in, loops",
    description: "bend curves to the LEFT of travel when positive; out/in name the side of each node the edge leaves and arrives on; `loop: 'above'` hangs a self-edge off that side. Labels sit beside the line, on the left of the way it travels.",
  },
  {
    id: "arrow-tips",
    category: "nodes-edges",
    title: "Arrow tips & TikZ specs",
    description: "stealth, latex, to, bar — plus the TikZ spellings ->, <-, <->, ||, *, o — and the geometric tips circle, square, diamond, roundCap. Tips take the edge's stroke color, grow with its width and end exactly on the border.",
  },
  {
    id: "path-builder",
    category: "paths-decorations",
    title: "Path builder + filldraw",
    description: "Chainable path construction — moveTo / lineTo / curveTo / close — then handed to `.filldraw()` so both stroke and fill apply in one verb.",
  },
  {
    id: "pen-statements",
    category: "paths-decorations",
    title: "Fluent path statements — pen()",
    description: "TikZ threads an implicit pen through \\draw (a) -- (b) node[right]{x} -- cycle: pic.pen() is exactly that. Segments compile to ONE path; .label(text, { at }) hangs a label on the current pen position without moving it, and { pos } rides the segment just drawn (TikZ node[midway]). Expansion is lazy, so the pen can be built across statements and still paints in registration order.",
  },
  {
    id: "pen-coordinates-restyle",
    category: "paths-decorations",
    title: "pen() — named coordinates & mid-statement restyling",
    description: "coordinate('P') names the pen position mid-statement (TikZ coordinate (P)); later statements reference names as endpoints — pen.moveTo('P').vhTo('Q') is \\draw (P) |- (Q). push(options) restyles mid-statement: subsequent segments compile to a NEW path whose options inherit and override the current run's, so one statement can mix dashed and solid legs.",
  },
  {
    id: "path-decorations",
    category: "paths-decorations",
    title: "Path decorations",
    description: "TikZ decorations: any path drawn as a snake, a zigzag or a coil, beginning and ending where it does. Round a shape each side gets whole waves, so the corners stay put; random steps are the same on every run.",
  },
  {
    id: "path-markings",
    category: "paths-decorations",
    title: "Markings — arrows & marks along a path",
    description: "TikZ decorations.markings: markPath places arrow tips or plot marks at positions along any guide (Path, Arc, shapes) — at: 0.5 for one mark, between: [a, b] + step for repeated ones. Tips rotate with the tangent, plot marks stay upright, and every mark inherits the path's stroke color. Names resolve arrow-tip first; { plotMark } forces the scatter namespace.",
  },
  {
    id: "text-on-path",
    category: "paths-decorations",
    title: "Text along a path",
    description: "TikZ decorations.text via SVG textPath: the guide goes into defs (never painted) and the text rides it, staying selectable, crisp type. anchor: 'middle' centers on the midpoint; side: 'right' walks the guide backwards to flip to the other side — arcs included, via dense resampling.",
  },
  {
    id: "dash-patterns",
    category: "paths-decorations",
    title: "Dash patterns",
    description: "TikZ dash vocabulary: dashed, dotted, dashdotted, dashdotdotted, and the densely/loosely variants. Each style name is a node label on an invisible zero-size anchor node at the line's end — TikZ's `\\draw[dashed] ... node[right] {dashed}` — not absolute text coordinates.",
  },
  {
    id: "braces",
    category: "paths-decorations",
    title: "Braces & brackets",
    description: "TikZ's `decoration=brace` and a square bracket, both along a path and on its left: `raise` keeps them clear of the line, `mirror` turns them over, `amplitude` is how far the tip stands off.",
  },
  {
    id: "fill-patterns",
    category: "paths-decorations",
    title: "Fill patterns",
    description: "The 12 TikZ patterns — hatching, grids, dots, bricks, checkerboard, stars.",
  },
  {
    id: "styling",
    category: "paths-decorations",
    title: "Gradient, dash, shadow",
    description: "User-supplied `style` overrides the path-mode baseline. Linear gradients, dashed strokes, and drop shadows all flow through the builder's string pipeline — no DOM dependency.",
  },
  {
    id: "shadings",
    category: "paths-decorations",
    title: "TikZ shadings — shade() & ball color",
    description: "pic.shade() fills a shape with a gradient spanning its bounding box: left/right and top/bottom axis shadings, radial inner/outer, and the ball shading with its offset highlight — each from one TikZ-style key list.",
  },
  {
    id: "double-layers",
    category: "paths-decorations",
    title: "Double lines & layers",
    description: "Double-stroked paths (TikZ `double`) and z-order control via named layers.",
  },
  {
    id: "layout-chain",
    category: "diagram-layout",
    title: "Chain layout",
    description: "Chains position successive nodes and wire the edges for you.",
  },
  {
    id: "pan-zoom",
    category: "diagram-layout",
    title: "Pan & zoom",
    description: "mount({ panZoom: attachPanZoom }): wheel zooms to the cursor, drag pans, pinch zooms, double-click refits. One viewport group's transform attribute is all that changes — the picture never re-renders.",
  },
  {
    id: "animation",
    category: "paths-decorations",
    title: "SMIL animation",
    description: "Declarative `animate` on any render call emits `<animate>`/`<animateTransform>` children — a radar pulse that survives even toSVG() serialization.",
  },
  {
    id: "large-tree-collapse",
    category: "diagram-layout",
    title: "Large trees — collapse & drill-in",
    description: "`collapsed: hiddenCount` lays a node out as a leaf and records the withheld descendants; the result's `collapsed` list drives '+N›' markers and click-to-re-root. Expansion state stays app-side.",
  },
  {
    id: "layout-matrix",
    category: "diagram-layout",
    title: "Matrix layout",
    description: "A TikZ matrix of nodes: rows of cells with column/row separation and automatic alignment.",
  },
  {
    id: "layout-tree",
    category: "diagram-layout",
    title: "Tree layout",
    description: "Hierarchical auto-layout: declare the tree, jikz positions every level.",
  },
  {
    id: "layout-tree-horizontal",
    category: "diagram-layout",
    title: "Horizontal tree — size-aware spacing",
    description: "grow: 'right' with variable-width labels: each parent pushes its children past its own measured text, so long labels can't overlap the next level. levelSep is an edge-to-edge gap; per-node sep overrides it.",
  },
  {
    id: "layout-clusters",
    category: "diagram-layout",
    title: "Clusters — a box around a subgraph",
    description: "layered().cluster() groups nodes into a subgraph box, and clusters nest \u2014 name one in another's member list. Members are kept contiguous at every level of nesting, and border vertices go on every rank a cluster spans (including ranks it has no member on), so nothing foreign drifts between the boxes. Here the request\u2192audit log\u2192service path bypasses the gateway and is pushed clear of both boxes rather than routed through them. The nested policy cluster sets grow: 'right', so it is laid out as a graph of its own and collapsed to a box in the parent \u2014 two rank directions in one drawing. Each cluster comes back with bounds, a ready-made rect, its depth and its parent \u2014 paint them outermost first.",
  },
  {
    id: "scope-groups",
    category: "diagram-layout",
    title: "Scopes — group transform, style cascade, opacity",
    description: "One sub-assembly authored around its own origin and instantiated three times: each scope() shifts the whole group and cascades a stroke color onto every node, edge and shape inside it, while each item can still override a single key. A scope's transform moves the coordinates inside it, as in TikZ \u2014 strokes, text and nodes keep their size (`canvas` would scale them too). Node names stay global to the picture, so the connecting edges are declared at picture level and resolve across scope boundaries. The strip at the bottom shows group opacity compositing a scope as one unit rather than per item.",
  },
  {
    id: "layout-layered",
    category: "diagram-layout",
    title: "Layered (DAG) layout",
    description: "Sugiyama-style DAG layout: nodes may have several parents — declared by name — and each rank aligns into a row. Full pipeline: network-simplex ranks and coordinates, weighted-median + transpose crossing minimization, dummy-routed long edges.",
  },
  {
    id: "dependency-graph",
    category: "diagram-layout",
    title: "Dependency graph — build pipeline",
    description: "A build pipeline as a DAG: multi-parent milestones (test, package) and a config→publish edge spanning four ranks, routed as a straight dummy chain by the network-simplex coordinate assignment.",
  },
  {
    id: "class-hierarchy",
    category: "diagram-layout",
    title: "Class hierarchy with interfaces",
    description: "Interfaces with multiple implementers — a DAG a tree layout cannot express. Weighted-median + transpose sweeps untangle the implements-edges, which point at the interface as in UML; interfaces are dashed by name convention.",
  },
  {
    id: "katex-math",
    category: "paths-decorations",
    title: "KaTeX math labels",
    description: "Any $...$ text renders through the KaTeX you hand over, inside a foreignObject — works in Node too. Without KaTeX it falls back to plain italic text.",
  },
  {
    id: "named-graph",
    category: "graphs-networks",
    title: "Named-node graph with anchored edges",
    description: "Four nodes plus four edges, referenced entirely by name. `'B.east'` / `'D.north'` pin specific anchors; bare `'A'` / `'B'` auto-resolve to the nearest boundary. No JS variables threaded through the scene.",
  },
  {
    id: "flow",
    category: "graphs-networks",
    title: "Flow diagram",
    description: "Three nodes and two labeled arrows — and the edge style uses the typed array form: [thick, { stroke }], TikZ's option list as data.",
  },
  {
    id: "pythagoras",
    category: "geometry-math",
    title: "Pythagorean theorem",
    description: "The texample classic: a 3-4-5 right triangle with outward squares computed from the side vectors — no hand-placed coordinates — and KaTeX area labels at each square's centroid. The right-angle marker is one pen corner statement (TikZ |-).",
  },
  {
    id: "snell",
    category: "physics-engineering",
    title: "Snell's law — interactive refraction",
    description: "LIVE: drag the slider to change the incidence angle — the whole card (slider + redraw) is the code below, re-rendering on every input. n1 sin(θ1) = n2 sin(θ2) computed in code; angle arcs and KaTeX \\theta labels derive from the actual ray directions via angleTo.",
  },
  {
    id: "projectile-motion",
    category: "physics-engineering",
    title: "Projectile motion",
    description: "Drag the slider to change the launch angle: the path, the velocity arrows at equal times and the figures follow. The dashed curve is the other angle that lands in the same place.",
  },
  {
    id: "free-body",
    category: "physics-engineering",
    title: "Free-body diagram on an incline",
    description: "The mechanics staple: mg, N, and friction as stealth-arrow vectors from the block's center. Every vector is angle+length from one point — change the incline angle and only the vector angles follow.",
  },
  {
    id: "pendulum",
    category: "physics-engineering",
    title: "Pendulum with angle arc",
    description: "Pivot, rod, bob, dashed vertical reference, and the θ arc between them — everything derives from pivot + θ via polar() and arc(), the angles-library idiom.",
  },
  {
    id: "circuit-rlc",
    category: "physics-engineering",
    title: "Series RLC tank — ext/circuits",
    description: "Voltage source driving R–L–C around a loop with ground return. Same port discipline as the RC filter: every connection is a name.port spec, symbols rotate for vertical branches, grounds placed by their 'in' terminal.",
  },
  {
    id: "wave-superposition",
    category: "physics-engineering",
    title: "Wave superposition",
    description: "Two traveling waves (dashed) and their pointwise sum (solid) on shared axes — the result can't disagree with the components because it IS the sum, computed in code.",
  },
  {
    id: "lens-rays",
    category: "physics-engineering",
    title: "Thin-lens ray diagram",
    description: "The three principal rays from the arrow tip: parallel-then-focus, through-center-straight, near-focus-then-parallel — and the image tip is their ACTUAL intersection via intersectLineLine, not a hand-placed point.",
  },
  {
    id: "complete-graph",
    category: "graphs-networks",
    title: "Complete graph K5",
    description: "Graph theory: polar() sets the vertices on a ring, then every pair gets an edge referenced by name. Boundary anchoring means the chords clip at the node rims for free.",
  },
  {
    id: "force-graph",
    category: "graphs-networks",
    title: "Force-directed graph — arbitrary graphs",
    description: "A cycle with chords: no hierarchy, no DAG — the case the layered/tree engines can't express. graph().force() runs a seeded Fruchterman–Reingold spring embedder, so the layout is reproducible and needs zero structural assumptions.",
  },
  {
    id: "snake-lemma",
    category: "geometry-math",
    title: "Commutative diagram — the snake lemma",
    description: "What tikz-cd is for: a grid of nodes without a border, arrows with labels between them, and the connecting map winding from the kernel to the cokernel, with a gap where it crosses.",
  },
  {
    id: "riemann",
    category: "geometry-math",
    title: "Riemann sum",
    description: "Left-rule bars under a plotted curve. plot() maps y without flipping (screen coords), so the function is negated — the bars and the curve share one scale/offset pair. fill-opacity keeps the overlap readable.",
  },
  {
    id: "probability-tree",
    category: "graphs-networks",
    title: "Probability tree",
    description: "Statistics classic: two coin flips as a right-growing tree. The tree builder computes positions; edges carry the branch probabilities as labels — TikZ's edge from parent node [above] {1/2}.",
  },
  {
    id: "dfa-acceptor",
    category: "cs-automata",
    title: "DFA acceptor (automata)",
    description: "The automata-textbook DFA for strings ending in \"01\", with TikZ's automata library verbatim: automata.state() at the 2.5em minimum, accepting: true for the double circle, initialArrow() for the start arrow from 3ex outside with \"start\" at its tail — plus bend transitions and self-loops with symbol labels.",
  },
  {
    id: "spy-magnifier",
    category: "diagram-layout",
    title: "Magnifying glass (spy)",
    description: "TikZ's spy library: everything drawn before spy() is replayed into a lens — clipped to a circle, scaled ×4 about the point being watched — with the two outlines and the connecting line of `spy using outlines, connect spies`. The mechanism is the picture's own item list, replayed into a transformed scope.",
  },
  {
    id: "projection-cube",
    category: "geometry-math",
    title: "3D projection — a cube under tdplot main coords",
    description: "tikz-3dplot's \\tdplotsetmaincoords{70}{110} as a projection stage: tdplot(70, 110, unit).point(x, y, z) gives the 2D point and the picture draws that. Axes with arrows, the three hidden edges dashed, a shaded top face and the front edges — ordered by hand, as TikZ's 3D always is.",
  },
  {
    id: "mindmap",
    category: "diagram-layout",
    title: "Mind map (mindmap)",
    description: "TikZ's mindmap library, the manual's Computational Complexity map: concept circles sized by level, children fanned at the level's sibling angle, and every connection a circle connection bar filled with a gradient from the parent's concept color to the child's. One mindmap() call from a nested spec.",
  },
  {
    id: "fadings-footprints",
    category: "paths-decorations",
    title: "Fadings, footprints, shapes along a path",
    description: "Three TikZ libraries: `path fading=west` and `fade out` as opacity masks on fills (the fadings library), footprints alternating sides of a curve and toed out (decorations.footprints), and a diamond repeated every 14 px along a wave (decorations.shapes).",
  },
  {
    id: "er-diagram",
    category: "cs-automata",
    title: "Entity–relationship diagram (er)",
    description: "TikZ's er library: er.entity() rectangles at 4×2 baselineskips, a diamond er.relationship(), ellipse attributes and the italic er.keyAttribute() — every node placed with rightOf/above/aboveRight relative to the last, no coordinates past the seed.",
  },
  {
    id: "binary-search-tree",
    category: "cs-automata",
    title: "Binary search tree with search path",
    description: "A real BST built by insertion in code, laid out by the tree builder; the search path for key 7 is highlighted by name-addressed edges — layout and styling as separate passes.",
  },
  {
    id: "petri-net",
    category: "cs-automata",
    title: "Petri net with marking (petri library)",
    description: "ext/petri, jikz's port of TikZ's petri library: place and transition shapes carrying the library's 5ex and 4mm minimums, petriArcs.post for its `->` shortened by a point, and tokens() for the marking \u2014 positions read straight off the table TikZ hard-codes for one through nine. Tokens stay separate from the place because a pale circle with solid dots is two paints, which one shape cannot carry; TikZ's own tokens=n expands to child nodes for the same reason. t1 is enabled, so its arcs are highlighted.",
  },
  {
    id: "neural-network",
    category: "machine-learning",
    title: "Neural network diagram",
    description: "The ML-slide staple: layered nodes from arrays, 39 dense inter-layer edges clipped at node rims for free, and one highlighted forward-pass path picked out by name.",
  },
  {
    id: "self-attention",
    category: "machine-learning",
    title: "Self-attention",
    description: "Scaled dot-product attention on three words, with the matrices multiplied in the example: queries and keys give the weights, and the weights mix the values. The shades are the numbers.",
  },
  {
    id: "lstm-cell",
    category: "machine-learning",
    title: "LSTM cell",
    description: "The state runs along the top, the gates sit on the line below, and every wire turns its corners with vhTo and rounded corners. Gates are nodes, so the wires stop at their borders.",
  },
  {
    id: "convolution",
    category: "machine-learning",
    title: "2D convolution",
    description: "Drag the kernel over the input: nine products, one sum, one cell of the output. The kernel finds vertical edges, and the numbers are worked out in the example.",
  },
  {
    id: "system-architecture",
    category: "cs-automata",
    title: "System architecture",
    description: "The boxes and arrows of a design document. Only what talks to what is written down: the layered layout places services, databases and the queue, and draws each group round its members.",
  },
  {
    id: "insertion-sort",
    category: "cs-automata",
    title: "Insertion sort, step by step",
    description: "Drag the slider through the sort, one swap at a time. The algorithm runs in the example and writes down its states; each drawing is a function of one.",
  },
  {
    id: "hash-table",
    category: "cs-automata",
    title: "Hash table with linked lists",
    description: "Buckets, cells and pointers. The keys are hashed in the example, so the collisions are real: add a word and it is appended to the list of its bucket.",
  },
  {
    id: "git-branch-graph",
    category: "cs-automata",
    title: "Git branch graph",
    description: "main + feature branch with a merge: commit dots are Anchorable circles, fork and merge edges use out/in angles so the branch joins like railway tracks.",
  },
  {
    id: "venn",
    category: "geometry-math",
    title: "Venn diagram",
    description: "Two set circles as nodes with translucent fills — their labels are node labels anchored north west / north east, so they track the circles. $A \\cap B$ sits at the centers' midpoint.",
  },
  {
    id: "fit-library",
    category: "diagram-layout",
    title: "rectFit — TikZ fit library",
    description: "TikZ's \\node[fit=(api)(cache)] : rectFit computes the tight rectangle around a subset of nodes' bounds; add padding, draw it dashed, and the backend grouping draws itself.",
  },
  {
    id: "angle-marking",
    category: "geometry-math",
    title: "Angle marking (angles)",
    description: "TikZ's angles library: \\pic [draw, fill, \"$\\alpha$\"] {angle = A--O--B} is angle(A, O, B, { label }) handed to filldraw — the wedge takes the fill, the arc the stroke, the label sits at angle eccentricity × radius on the bisector. rightAngle() is the square marker. Everything derived from the rays; no hand-placed points.",
  },
  {
    id: "unit-circle-derivative",
    category: "geometry-math",
    title: "Unit circle — porting a TikZ slide (derivative of sine)",
    description: "A line-for-line port of a Beamer TikZ slide: polar() for (θ:r) coordinates, arc() for the angle marker, a fluent pen statement for the wedge (fill mode), labels hung on the draw verbs themselves — { label: { at: 'east' } } is the node[right] inside a \\draw statement; KaTeX labels included. A canvas Transform.translation centers the origin (toSVG has no auto-fit). The one convention flip: TikZ angles run counterclockwise with y up, jikz clockwise with y down — so TikZ (θ:r) becomes polar(-θ, r) and arc(0:θ:1) becomes arc(o, r, 0, -θ).",
  },
  {
    id: "perp-bisectors",
    category: "geometry-math",
    title: "Perpendicular bisectors → circumcenter",
    description: "Construct the circumcenter instead of calling it: midpoints, side normals, two dashed bisectors, and intersectLineLine recovers O — which the circumscribed circle then proves. Vertex labels are pushed outward from the centroid, no hand-picked offsets.",
  },
  {
    id: "path-operations",
    category: "paths-decorations",
    title: "Path operations — offset / double / smooth / sub",
    description: "Path surgery: offsetPath parallels a curve on either side, twice by 4 px it makes a double line of two real paths, smoothPath runs TikZ's `plot[smooth]` through the corners of a polyline, subPath highlights the middle 30–70% of it.",
  },
  {
    id: "tcp-states",
    category: "graphs-networks",
    title: "TCP state machine",
    description: "The texample classic: five states, bend edges with transition labels, and a self-loop for data transfer — edge routing (bend, out/in, looseness) doing real diagram work.",
  },
  {
    id: "earth-orbit",
    category: "geometry-math",
    title: "Earth's orbit — ellipse foci",
    description: "Kepler's first law as geometry: the Sun sits at orbit.foci[1] (not the center!), Earth positions come from ellipse.pointAtAngle(angle), and perihelion/aphelion labels ride outward from the center-to-planet ray.",
  },
  {
    id: "circle-through",
    category: "geometry-math",
    title: "Circle through 3 points",
    description: "circleThrough recovers the unique circle (null when collinear). Chords show the defining triangle, the center is marked, and point labels are pushed outward along the center-to-point ray.",
  },
  {
    id: "phyllotaxy",
    category: "geometry-math",
    title: "Sunflower phyllotaxy",
    description: "Biology's favorite spiral: 250 florets on a Vogel spiral — radius c·√n, angle n·137.508° (the golden angle). Ten lines of math, and the alternating fills make the Fibonacci arms visible.",
  },
  {
    id: "koch-snowflake",
    category: "geometry-math",
    title: "Koch snowflake (lindenmayer systems)",
    description: "The texample fractal classic, as TikZ's lindenmayersystems library writes it: axiom F--F--F, rule F → F+F--F+F, angle 60, order 4. lsystem() expands the string and walks it with a turtle into one Path; a single filldraw paints the 768-segment outline.",
  },
  {
    id: "lsystem-plant",
    category: "geometry-math",
    title: "L-system plant and a turtle spiral (turtle)",
    description: "Two path generators from TikZ's turtle and lindenmayersystems libraries: the bracketed plant (X → F+[[X]-X]-F[-FX]+X, F → FF, 25°) after five rewrites, where [ and ] push and pop the turtle to branch, and a hand-driven turtle — forward, right, a little farther each step — spiralling out.",
  },
  {
    id: "euler-line",
    category: "geometry-math",
    title: "Euler line",
    description: "Centroid, circumcenter, and orthocenter of any triangle are collinear — all three are computed properties of Triangle, and the dashed line through them is derived from their own positions. The figure proves itself.",
  },
  {
    id: "incircle",
    category: "geometry-math",
    title: "Incircle & angle bisectors",
    description: "The circle tangent to all three sides: center = tri.incenter, radius = its projected distance to a side (computed, not looked up), bisector rays drawn through the incenter from each vertex.",
  },
  {
    id: "honeycomb",
    category: "geometry-math",
    title: "Hexagon tessellation",
    description: "A honeycomb tiled with zero hand-placed cells: jikz hexagons are pointy-top (first vertex at -90°), so they tile in offset ROWS — √3·R across, 1.5·R down, odd rows shifted half a cell.",
  },
  {
    id: "golden-spiral",
    category: "geometry-math",
    title: "Golden spiral in Fibonacci squares",
    description: "Quarter-circle arcTo() arcs with Fibonacci radii, constructed by walking the arc centers (each 90° right of travel); every square is just its arc's bounding box. Path is immutable, so each arc is reassigned, not just called.",
  },
  {
    id: "pythagoras-tree",
    category: "geometry-math",
    title: "Pythagoras tree fractal",
    description: "Each square sprouts two children on the legs of a 30-60-90 triangle built on its top edge — the same squareOn() outward-normal construction as the Pythagorean-theorem card, recursed to depth 8 with a trunk-to-leaf color ramp.",
  },
  {
    id: "unit-circle-tan-sec",
    category: "geometry-math",
    title: "Unit circle — tan & sec as lengths",
    description: "Companion to the derivative-of-sine card: tan θ as the segment where the ray meets the tangent line x=1, sec θ as its hypotenuse — both derived from the ray angle via polar(), with the θ arc drawn by arc(0:−θ) exactly like the Beamer port.",
  },
  {
    id: "plate-diagram",
    category: "graphs-networks",
    title: "Bayesian network — plate diagram",
    description: "The graphical-model staple: latent and observed variables (the observed one shaded), a dashed dependency, and the repetition plate as a rectFit around the subset with the count in the corner — TikZ's \node[fit=(z)(x), label=below right:N]. No hand-computed box coordinates.",
  },
  {
    id: "custom-shape-house",
    category: "custom-extension",
    title: "Custom shape — 'house' via defineShape",
    description: "The full TikZ-library workflow: extend AnchoredPolygon, declare five vertices, and anchors/bounds/contains/SVG come free. A custom 'apex' anchor via customAnchor; `fit` says how large a house has to be for its text; edges stop at the walls by themselves. This is the same seam ext/circuits is built on.",
  },
  {
    id: "custom-pattern",
    category: "custom-extension",
    title: "Custom fill pattern — herringbone",
    description: "definePattern() names an SVG tile fragment and compiles it to a `<defs>` pattern — so it works in Node string output too. The result is a value you hand to a style; nothing is registered, and a drawing carries only the tiles it uses. Shown plain, scaled+rotated, and next to built-in 'bricks' for comparison.",
  },
  {
    id: "clipping",
    category: "custom-extension",
    title: "Clip path — gradient burst in a star",
    description: "A radial-gradient circle clipped to a star silhouette next to its unclipped twin. The clip spec is plain style data compiled to `<clipPath>` — identical in SSR string output and the browser.",
  },
  {
    id: "styled-badges",
    category: "custom-extension",
    title: "Styled nodes — the badge row",
    description: "Round ends (the 'rounded rectangle' shape), rounded corners (the roundedCorners style, on any shape), innerSep breathing room, outerSep label gaps, drop shadow, and TikZ's double border, as a row of UI-badge chips.",
  },
  {
    id: "positioning-tour",
    category: "diagram-layout",
    title: "Positioning library — right=of",
    description: "TikZ's positioning library: nodes placed relative to nodes (rightOf/below are border-to-border, TikZ node distance), a whole weekday row with each day right of the one before — and edges wire them by name.",
  },
  {
    id: "bezier-playground",
    category: "paths-decorations",
    title: "Bézier playground — quadratic vs cubic",
    description: "Same endpoints, two curve kinds: quadraticTo's single control point pulls the whole curve; curveTo's two aim the ends independently. Control handles drawn dashed — the TikZ controls idiom made visible.",
  },
  {
    id: "path-splice",
    category: "paths-decorations",
    title: "Path splice — joinPaths",
    description: "Two open curves become one closed outline: a leaf from a top and bottom arc via joinPaths(…, { close: true }). No segment drawn twice; the seams are shared endpoints.",
  },
  {
    id: "hvto-stairs",
    category: "paths-decorations",
    title: "vhTo stairs — step-function outline",
    description: "A histogram silhouette as ONE filldraw pen statement: vhTo is TikZ's |- (vertical, then horizontal), so each bin is one vhTo call with zero corner coordinates computed.",
  },
  {
    id: "chess-transposition-dag",
    category: "app-prototypes",
    title: "Chess prototype — transposition DAG",
    description: "Repertoire move trees are really DAGs: 1.d4 d5 2.c4 e6 3.Nf3 Nf6 and 1.d4 Nf6 2.c4 e6 3.Nf3 d5 arrive at the SAME Queen's Gambit Declined position. Nodes are plain circle() Anchorables (edges auto-resolve boundary points along the ray), the shared position gets the amber dashed 'transposition' style, and the merge edges use out/in headings so the two histories join like railway tracks.",
  },
  {
    id: "chess-pawn-skeleton",
    category: "app-prototypes",
    title: "Chess prototype — pawn-structure skeleton",
    description: "The textbook pawn-skeleton diagram (French Advance structure), auto-derived from square coordinates: the board grid is ONE multi-subpath pen statement, chains are thick translucent pen runs painted under the pawns, levers (\\u2026c5, \\u2026f6) are dashed stealth-arrow edges with TikZ edge labels, and the chain base is annotated with directional text. In the app, sq() maps FEN squares to points — the diagram derives itself from any position.",
  },
  {
    id: "chess-rating-chart",
    category: "app-prototypes",
    title: "Chess prototype — rating history chart",
    description: "Rapid rating over 12 months as a line chart with a dashed 1500 goal line: ext/dataviz owns the axes (nice y ticks every 50, a band axis of month initials), the series is frame.line with open-circle marks and labels itself at its last sample, and the goal is frame.referenceLine, so it can't drift from the grid.",
  },
  {
    id: "chess-eval-ribbon",
    category: "app-prototypes",
    title: "Chess prototype — evaluation ribbon",
    description: "An engine-evaluation ribbon with nothing drawn by hand: the y axis is a winning-chance axis (pawns through a sigmoid, via the axis `scale` function, so ±1, ±2, ±5 pawn guides are its own ticks and gridlines), the area is one series with `above`/`below` paints split exactly at zero, the current move is the controller's cursor, and a click on the ribbon moves it through onClick's hit.",
  },
  {
    id: "chess-heatmap",
    category: "app-prototypes",
    title: "Chess prototype — puzzle-miss heatmap",
    description: "An 8×8 board heatmap of where tactics puzzles go wrong: one rect per square, fill-opacity from miss frequency, file/rank labels around the rim. The whole board is a data loop.",
  },
  {
    id: "chess-theme-radar",
    category: "app-prototypes",
    title: "Chess prototype — tactics theme radar",
    description: "Puzzle success rate by motif as a polar spider chart — the diagram charting libraries do badly and jikz does natively: rings and axes derive from polar(), both series are closed filldraw pen statements, and axis labels sit on compass placement. Overlaying the previous period (grey) shows training progress per theme at a glance.",
  },
  {
    id: "circuit-symbols",
    category: "physics-engineering",
    title: "Circuit symbol gallery — ext/circuits",
    description: "The circuits extension (jikz's \\usetikzlibrary{circuits.ee} analogue) ships symbols built ONLY on public seams: defineShape, port anchors, rotate. They come in two standards with the same names and ports: circuit and circuitShapes draw them as ANSI/IEEE does, iecCircuit and iecCircuitShapes as IEC 60617 does, so a picture changes its standard by changing one word. Every symbol has an intrinsic size and never stretches to fit text.",
  },
  {
    id: "control-loop",
    category: "physics-engineering",
    title: "Feedback control loop",
    description: "A block diagram: blocks placed to the right of one another, summing points with their signs, and the way back drawn with a pen that works out its corners. The blocks are as wide as their formulas need.",
  },
  {
    id: "timing-diagram",
    category: "physics-engineering",
    title: "Digital timing diagram",
    description: "Signals from strings, one letter for each clock cycle: levels, values on a bus, and stretches nobody may read. The cycles in which a value moves are found from valid and ready.",
  },
  {
    id: "logic-gates",
    category: "physics-engineering",
    title: "Logic gates — ext/gates",
    description: "A half adder from the logic-gate extension (TikZ's shapes.gates.logic): XOR for the sum, AND for the carry. The same lines draw it twice: gates has the ANSI shapes, iecGates the boxes of IEC 60617. Gates expose typed ports (in1/in2/out) and rotate with node({ rotate }); negated gates draw their bubble. Built on the same defineShape seam as ext/circuits.",
  },
  {
    id: "logic-majority",
    category: "physics-engineering",
    title: "A gate with three inputs — majority vote",
    description: "AB + BC + AC: three AND gates into an OR gate with `inputs: 3`. A gate takes any number of inputs from two, with the ports in1, in2, … from the top; from four on it is drawn higher, so that they keep apart.",
  },
  {
    id: "circuit-typed-api",
    category: "physics-engineering",
    title: "Two ways to reference symbols — strings vs typed builders",
    description: "The SAME circuit built twice. Top: string specs — shape names come from the set handed to picture({ shapes }), and 'R1.out'-style port strings resolve at runtime (typo'd ports throw AnchorError listing known names). Bottom: typed builders — circuit.resistor(...) returns ordinary NodeOptions with compile-checked variants, and symbol instances expose ports as Points (r1.out), so even port typos are compile errors. Both styles produce the same objects and mix freely; the RC-filter and op-amp cards use the typed style.",
  },
  {
    id: "circuit-rc-filter",
    category: "physics-engineering",
    title: "RC low-pass filter — ports, rotation, wires",
    description: "A full schematic composed from ports, not coordinates. Symbols are placed with the typed circuit.* builders (names, rotate, anchor — all compile-checked); voltage source and capacitor rotate 90° for vertical branches; wire() chains endpoints (name.port specs and raw points) with arrows off; junctionDot marks the output node; ground nodes are placed by their 'in' terminal (at + anchor, TikZ's at+anchor=). Every connection is 'R1.out', not a hand-computed point.",
  },
  {
    id: "circuit-opamp",
    category: "physics-engineering",
    title: "Inverting amplifier — multi-port op-amp, fully typed",
    description: "The op-amp is the multi-port validation of the port system — and the fully-typed workflow: symbol INSTANCES (opAmp(), resistor()) expose ports as Points (u1.minus/.plus/.out), so even wire endpoints autocomplete and a typo'd port is a compile error. Each instance doubles as its node's shape ({ shape: u1 }); the string path ('U1.-') still resolves against it at runtime. The feedback loop routes Rf around the top with wire() corners; the + input grounds with a single vertical drop.",
  },
]

export const demos: Demo[] = meta.map((m) => {
  const key = './' + m.id + '.ts'
  const render = renderers[key]
  const source = sources[key]
  if (!render || source === undefined) {
    throw new Error(`examples/${m.id}.ts is missing or has no default export`)
  }
  return { ...m, source: source.trim(), render }
})
