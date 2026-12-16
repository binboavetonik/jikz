/**
 * `@ozan.e/jikz/shapes` — the node shapes beyond the rectangle, circle,
 * ellipse and diamond: TikZ's `shapes.geometric`, `.symbols`, `.arrows`,
 * `.callouts` and `.multipart`.
 *
 * ```ts
 * import { picture, point } from '@ozan.e/jikz'
 * import { allShapes } from '@ozan.e/jikz/shapes'
 *
 * picture({ shapes: allShapes }).node('A', { at: point(40, 40), shape: 'cloud', text: 'A' })
 * ```
 *
 * `allShapes` is every shape by its name, the basic four included;
 * `complexShapes` is without those. A factory makes one shape with a
 * place and a size of its own, to draw, clip to or hand to a node:
 * `pic.draw(star({ center: point(80, 80), width: 60 }))`.
 *
 * The classes are types: to make a shape of your own extend
 * `OutlineShape` or `AnchoredPolygon`, from `@ozan.e/jikz`.
 *
 * @module @ozan.e/jikz/shapes
 */
export { allShapes } from './geometry/shapes/all'
export { complexShapes } from './geometry/shapes/complex'

// Quadrilaterals, polygons and stars
export { trapezium } from './geometry/complex/Trapezium'
export type { Trapezium, TrapeziumOptions } from './geometry/complex/Trapezium'
export { parallelogram } from './geometry/complex/Parallelogram'
export type { Parallelogram, ParallelogramOptions } from './geometry/complex/Parallelogram'
export { kite } from './geometry/complex/Kite'
export type { Kite, KiteOptions } from './geometry/complex/Kite'
export { dart } from './geometry/complex/Dart'
export type { Dart, DartOptions } from './geometry/complex/Dart'
export { regularPolygon } from './geometry/complex/RegularPolygon'
export type { RegularPolygon, RegularPolygonOptions } from './geometry/complex/RegularPolygon'
export { isoscelesTriangle } from './geometry/complex/IsoscelesTriangle'
export type { IsoscelesTriangle, IsoscelesTriangleOptions } from './geometry/complex/IsoscelesTriangle'
export { star } from './geometry/complex/Star'
export type { Star, StarOptions } from './geometry/complex/Star'
export { starburst } from './geometry/complex/Starburst'
export type { Starburst, StarburstOptions } from './geometry/complex/Starburst'

// Round ones
export { semicircle } from './geometry/complex/Semicircle'
export type { Semicircle, SemicircleOptions } from './geometry/complex/Semicircle'
export { circularSector } from './geometry/complex/CircularSector'
export type { CircularSector, CircularSectorOptions } from './geometry/complex/CircularSector'
export { cylinder } from './geometry/complex/Cylinder'
export type { Cylinder, CylinderOptions } from './geometry/complex/Cylinder'
export { cloud } from './geometry/complex/Cloud'
export type { Cloud, CloudOptions } from './geometry/complex/Cloud'

// Boxes and symbols
export { roundedRectangle } from './geometry/complex/RoundedRectangle'
export type { RoundedRectangle, RoundedRectangleOptions } from './geometry/complex/RoundedRectangle'
export { chamferedRectangle } from './geometry/complex/ChamferedRectangle'
export type { ChamferedRectangle, ChamferedRectangleOptions } from './geometry/complex/ChamferedRectangle'
export { signal } from './geometry/complex/Signal'
export type { Signal, SignalOptions, SignalDirection } from './geometry/complex/Signal'
export { tape } from './geometry/complex/Tape'
export type { Tape, TapeOptions, TapeBend } from './geometry/complex/Tape'
export { magneticTape } from './geometry/complex/MagneticTape'
export type { MagneticTape, MagneticTapeOptions } from './geometry/complex/MagneticTape'
export { magnifyingGlass } from './geometry/complex/MagnifyingGlass'
export type { MagnifyingGlass, MagnifyingGlassOptions } from './geometry/complex/MagnifyingGlass'
export { forbiddenSign } from './geometry/complex/ForbiddenSign'
export type { ForbiddenSign, ForbiddenSignOptions } from './geometry/complex/ForbiddenSign'
export { crossOut } from './geometry/complex/CrossOut'
export type { CrossOut, CrossOutOptions } from './geometry/complex/CrossOut'
export { strikeOut } from './geometry/complex/StrikeOut'
export type { StrikeOut, StrikeOutOptions } from './geometry/complex/StrikeOut'

// Arrows
export { singleArrow } from './geometry/complex/SingleArrow'
export type { SingleArrow, SingleArrowOptions } from './geometry/complex/SingleArrow'
export { doubleArrow } from './geometry/complex/DoubleArrow'
export type { DoubleArrow, DoubleArrowOptions } from './geometry/complex/DoubleArrow'
export { arrowBox } from './geometry/complex/ArrowBox'
export type { ArrowBox, ArrowBoxOptions, ArrowBoxSide } from './geometry/complex/ArrowBox'

// Callouts
export { callout } from './geometry/complex/Callout'
export type { Callout, CalloutOptions, PointerOptions } from './geometry/complex/Callout'
export { ellipseCallout } from './geometry/complex/EllipseCallout'
export type { EllipseCallout, EllipseCalloutOptions } from './geometry/complex/EllipseCallout'
export { cloudCallout } from './geometry/complex/CloudCallout'
export type { CloudCallout, CloudCalloutOptions } from './geometry/complex/CloudCallout'

// In several parts
export { circleSplit } from './geometry/complex/CircleSplit'
export type { CircleSplit, CircleSplitOptions } from './geometry/complex/CircleSplit'
export { rectangleSplit } from './geometry/complex/RectangleSplit'
export type { RectangleSplit, RectangleSplitOptions } from './geometry/complex/RectangleSplit'
