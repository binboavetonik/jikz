/**
 * `@ozan.e/jikz` — pictures, and what goes into them: points, figures,
 * nodes, edges, paths, styles and math.
 *
 * Every public name has one home, listed in the entry file of the
 * subpath it is imported from:
 *
 * | entry | what is there |
 * |---|---|
 * | `@ozan.e/jikz` | this file |
 * | `/shapes` | the node shapes beyond the basic four, and `allShapes` |
 * | `/layout` | trees, layered graphs, chains, matrices, graphs |
 * | `/decorations` | snake, brace, markings, text along a path, … |
 * | `/styles` | the presets as values: `thick`, `dashed`, `red`, … |
 * | `/panzoom` | pan and zoom for mounted pictures |
 * | `/svg` | the SVG renderer and builder under `picture()` |
 * | `/circuits`, `/gates`, … | the extensions in `src/ext` |
 *
 * What no entry lists is internal and may change at any time.
 *
 * @module @ozan.e/jikz
 */

// ── Picture ──────────────────────────────────────────────────────────
// A TikZ-style scope with named nodes and the verbs `path`, `draw`,
// `fill`, `filldraw`. It ends in `toSVG(viewBox)`, a string, or
// `mount(container, viewBox)`, live DOM.
export { Picture, picture } from './picture/Picture'
export type {
  PictureOptions, PictureViewBox, MountOptions, PanZoomAttach, PanZoomMount,
} from './picture/Picture'
export type {
  ItemContainer, Scope, NodeOptionsFor, AddableItems, AddableCluster, AddOptions,
  PictureEdgeOptions, PlacementOptions, AliasOptions, BuilderOptions, BuiltNode, PictureEndpoint, PathMode,
  PictureTextOptions, DrawOptions, ShadeOptions, ScopeOptions, GroupRenderOptions,
} from './picture/Container'
export type { EveryOptions } from './picture/cascade'
export type { Pen, PenOptions, PenPoint, ToOptions } from './picture/Pen'
export { rel, screen, isRelative } from './picture/Frame'
export type { Frame, FrameOptions, FrameName, RelativePoint, FrameMappable } from './picture/Frame'

// ── Points, units, colours, errors ───────────────────────────────────
export { Point, point, polar, origin } from './core/Point'
export type { PointLike, Matrix, AngleOptions } from './core/types'
export { Transform, transform, fromMatrix } from './core/Transform'
export {
  cm, mm, inch, pt, bp, em, ex, length, PX_PER_CM, PX_PER_MM, PX_PER_INCH, PX_PER_PT, PX_PER_BP,
} from './core/units'
export { color, mix, parseColor, toHex, registerColor, unregisterColor, registeredColors, definePalette, xcolor } from './core/color'
export type { RGB } from './core/color'
export { JikzError, setWarningHandler, warn } from './core/errors'
export type { JikzErrorCode, WarningHandler } from './core/errors'

// ── Figures ──────────────────────────────────────────────────────────
export { Line, line, lineFromAngle, horizontalLine, verticalLine } from './geometry/Line'
export {
  Circle, circle, circleFromCenterAndPoint, circleFromDiameter, circleThrough, circleEnclosing2,
  circleEnclosing3,
} from './geometry/Circle'
export { Arc, arc, arcThrough, arcFromBulge, arcFromRadius } from './geometry/Arc'
export {
  Rectangle, rect, rectFromCenter, rectFromCorners, square, rectFit, rectFromBounds,
} from './geometry/Rectangle'
export { Diamond, diamond } from './geometry/Diamond'
export { Polygon, polygon, regularPolygon, pentagon, hexagon } from './geometry/Polygon'
export {
  Triangle, triangle, rightTriangle, isoscelesTriangle, equilateralTriangle,
} from './geometry/Triangle'
export { Ellipse, ellipse, ellipseFromAxes, ellipseFromFoci, ellipseInRect } from './geometry/Ellipse'
export {
  Parabola, parabola, parabolaFromFocus, parabolaThrough, parabolaBend, parabolaFromCoefficient,
} from './geometry/Parabola'
export {
  Hyperbola, hyperbola, hyperbolaFromFoci, hyperbolaFromFociAndPoint, hyperbolaFromEccentricity,
  rectangularHyperbola, hyperbolaFromAsymptote,
} from './geometry/Hyperbola'
export { Rotated, rotated } from './geometry/Rotated'
export {
  intersect, intersectLineLine, intersectSegmentSegment, intersectLineCircle,
  intersectSegmentCircle, intersectCircleCircle, intersectLineArc, intersectSegmentArc,
  intersectArcArc, intersectLineRect, intersectSegmentRect, intersectCircleRect,
} from './geometry/intersect'
export type { IntersectionResult, IntersectableShape } from './geometry/intersect'

// Plots of functions and data
export {
  Plot, plot, plotParametric, plotPolar, plotFromCoords, plotFromPoints, plotSin, plotCos,
  plotPolynomial, plotExp, plotGaussian, plotCircle, plotLissajous, plotSpiral, plotRose,
  plotCardioid,
} from './geometry/Plot'
export type { PlotOptions, ParametricPlotOptions, PolarPlotOptions } from './geometry/Plot'
export { plotMarkPath, plotMarkFilled, PLOT_MARK_NAMES } from './geometry/PlotMark'
export type { PlotMark, PlotMarkSpec } from './geometry/PlotMark'

// ── Nodes and edges ──────────────────────────────────────────────────
export { Node, node } from './node/Node'
export type { NodeOptions, ShapeSpec, ShapeOptionsFor } from './node/Node'
export { Edge, edge } from './node/Edge'
export type {
  ArrowTip, ArrowTipSpec, ArrowSpec, EdgeRouting, EdgeAnchorSpec, EdgeOptions, LoopDirection,
} from './node/Edge'
export { straightRouter, orthogonalRouter, busRouter } from './node/routers'
export type { EdgeRouter } from './node/routers'
export {
  anchorOnRect, anchorOnCircle, anchorOnEllipse, anchorOnDiamond, oppositeAnchor, isTextAnchor,
  AnchorError,
} from './core/Anchor'
export type { CardinalAnchor, TextAnchor, StandardAnchor, AnchorSpec, Anchorable } from './core/Anchor'

// Rectangle, circle, ellipse and diamond as node shapes; the others are
// in `/shapes`. And what it takes to define your own.
export { basicShapes } from './geometry/shapes/basic'
export type { DiamondOptions } from './geometry/shapes/basic'
export { defineShape, isShapeKind } from './geometry/ShapeKind'
export type { ShapeKind, ShapeSet, ShapeOptionsOf, ShapeFactory, FactoryOptions } from './geometry/ShapeKind'
export type { Shape, ShapeOptions, Size } from './geometry/Shape'
export { OutlineShape, boxAnchors } from './geometry/OutlineShape'
export type { Drawing, BorderRotateOptions } from './geometry/OutlineShape'
export { AnchoredPolygon } from './geometry/AnchoredPolygon'
export { PortedShape } from './geometry/PortedShape'
export type { SymbolStandard } from './geometry/PortedShape'

// ── Text and math ────────────────────────────────────────────────────
export type { Label, LabelSpec, PathPosition, Pin, TextStyle } from './text/Label'
export type { RiddenLabel } from './text/rideLabel'
// Text is measured by a table of font metrics, the same everywhere, or
// by a canvas in the browser.
export { measureText, setTextMeasurementBackend, getTextMeasurementBackend } from './text/measureText'
export { measureLabel } from './text/labelLines'
export type { TextMeasureOptions, TextMetrics, TextMeasurementBackend } from './text/measureText'
export {
  katexAdapter, mathjaxAdapter, setDefaultMathRenderer, getDefaultMathRenderer,
} from './render/MathRenderer'
export type {
  MathRenderer, MathOutput, MathRendererOptions, KaTeXLike, MathJaxLike,
} from './render/MathRenderer'

// ── Paths ────────────────────────────────────────────────────────────
export {
  Path, path, pathFrom, rectPath, circlePath, ellipsePath, polygonPath, polylinePath,
} from './path/Path'
export type {
  PathSegment, PathSegmentType, PenArcOptions, PenGridOptions, ArcToOptions, PenCircleOptions,
} from './path/Path'
export {
  offsetPath, subdividePath, smoothPath, subPath, joinPaths, roundCorners, shortenPath,
} from './path/PathOperations'
export { toPath } from './path/PathLike'
export type { PathLike } from './path/PathLike'
export { pathFromSVG, parsePathData } from './path/svgPath'
export { bezierControlPoints } from './path/bezier'
export type { BezierRouteOptions } from './path/bezier'

// ── Styles ───────────────────────────────────────────────────────────
export {
  registerStyle, unregisterStyle, hasStyle, registeredStyles, resolveStyle, parseStyleString, mergeStyles,
  DASH_PATTERN_NAMES,
} from './render/StyleMapper'
export type {
  StyleSpec, StyleEntry, StyleRecipe, RenderStyle, Color, LineCap, LineJoin, DashPatternName,
  ClipSpec, DoubleLineSpec,
} from './render/StyleMapper'
export { registerArrowTip, unregisterArrowTip, hasArrowTip, registeredArrowTips } from './render/ArrowTip'
export type { ArrowTipDefinition, ArrowTipArtwork, ArrowTipSize, ArrowTipLength } from './render/ArrowTip'
export { definePattern } from './render/FillPattern'
export type { FillPatternSpec, PatternDefinition, PatternKind } from './render/FillPattern'
export { fillPatterns } from './render/patterns'
export type { FillPatternName } from './render/patterns'
export type { GradientStop, LinearGradientSpec, RadialGradientSpec, GradientSpec } from './render/Gradient'
export { axisShading, radialShading, ballShading } from './render/Shadings'
export type { ShadingName, ShadingOptions } from './render/Shadings'
export { FADING_NAMES } from './render/Fading'
export type { FadingSpec, FadingName, FadingStop } from './render/Fading'
export type { DropShadowSpec } from './render/Shadow'

// ── What can be drawn ────────────────────────────────────────────────
export {
  isPoint, isPath, isMarkedPath, isTextPath, isLine, isCircle, isArc, isEllipse, isRectangle,
  isPolygon, isNode, isEdge, isPaintable,
} from './render/Renderer'
export type {
  PictureRenderer, Renderable, CustomRenderable, Paintable, PaintContext, Bounds, RenderOptions, TextOptions,
  SVGAnimation,
} from './render/Renderer'
