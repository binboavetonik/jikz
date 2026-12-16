/**
 * The complex shape catalogue as kinds — TikZ's `shapes.geometric`,
 * `shapes.symbols`, `shapes.callouts`, `shapes.arrows` and
 * `shapes.multipart` equivalents.
 *
 * Each entry types its own options, so `shapeOptions` is checked per
 * name against the factory that will receive it.
 */
import { fitCircle } from '../figures'
import { freeze } from '../../core/freeze'
import { defineShape, type ShapeSet } from '../ShapeKind'
import { basicShapes } from './basic'
import { arrowBox } from '../complex/ArrowBox'
import { callout } from '../complex/Callout'
import { chamferedRectangle, fitChamferedRectangle } from '../complex/ChamferedRectangle'
import { circleSplit } from '../complex/CircleSplit'
import { circularSector, fitSector } from '../complex/CircularSector'
import { cloud, fitCloud } from '../complex/Cloud'
import { cloudCallout, fitCloudCallout } from '../complex/CloudCallout'
import { crossOut } from '../complex/CrossOut'
import { cylinder, fitCylinder } from '../complex/Cylinder'
import { dart, fitDart } from '../complex/Dart'
import { doubleArrow, fitDoubleArrow } from '../complex/DoubleArrow'
import { ellipseCallout } from '../complex/EllipseCallout'
import { forbiddenSign } from '../complex/ForbiddenSign'
import { fitTriangle, isoscelesTriangle } from '../complex/IsoscelesTriangle'
import { fitKite, kite } from '../complex/Kite'
import { fitMagneticTape, magneticTape } from '../complex/MagneticTape'
import { fitMagnifyingGlass, magnifyingGlass } from '../complex/MagnifyingGlass'
import { fitParallelogram, parallelogram } from '../complex/Parallelogram'
import { rectangleSplit } from '../complex/RectangleSplit'
import { fitPolygon, regularPolygon } from '../complex/RegularPolygon'
import { fitRoundedRectangle, roundedRectangle } from '../complex/RoundedRectangle'
import { fitSemicircle, semicircle } from '../complex/Semicircle'
import { fitSignal, signal } from '../complex/Signal'
import { fitSingleArrow, singleArrow } from '../complex/SingleArrow'
import { fitStar, star } from '../complex/Star'
import { fitStarburst, starburst } from '../complex/Starburst'
import { strikeOut } from '../complex/StrikeOut'
import { fitTape, tape } from '../complex/Tape'
import { fitTrapezium, trapezium } from '../complex/Trapezium'

/** Every non-primitive built-in shape, keyed by its TikZ-style name. */
export const complexShapes = /* @__PURE__ */ freeze({
  trapezium: defineShape('trapezium', trapezium, { fit: fitTrapezium }),
  parallelogram: defineShape('parallelogram', parallelogram, { fit: fitParallelogram }),
  'regular polygon': defineShape('regular polygon', regularPolygon, { fit: fitPolygon }),
  star: defineShape('star', star, { fit: fitStar }),
  'isosceles triangle': defineShape('isosceles triangle', isoscelesTriangle, { fit: fitTriangle }),
  cylinder: defineShape('cylinder', cylinder, { fit: fitCylinder }),
  'single arrow': defineShape('single arrow', singleArrow, { fit: fitSingleArrow }),
  'double arrow': defineShape('double arrow', doubleArrow, { fit: fitDoubleArrow }),
  'rectangle callout': defineShape('rectangle callout', callout, { takesPointer: true }),
  cloud: defineShape('cloud', cloud, { fit: fitCloud }),
  signal: defineShape('signal', signal, { fit: fitSignal }),
  tape: defineShape('tape', tape, { fit: fitTape }),
  starburst: defineShape('starburst', starburst, { fit: fitStarburst }),
  semicircle: defineShape('semicircle', semicircle, { fit: fitSemicircle }),
  kite: defineShape('kite', kite, { fit: fitKite }),
  dart: defineShape('dart', dart, { fit: fitDart }),
  'circular sector': defineShape('circular sector', circularSector, { fit: fitSector }),
  'rounded rectangle': defineShape('rounded rectangle', roundedRectangle, { fit: fitRoundedRectangle }),
  'chamfered rectangle': defineShape('chamfered rectangle', chamferedRectangle, { fit: fitChamferedRectangle }),
  'cross out': defineShape('cross out', crossOut),
  'strike out': defineShape('strike out', strikeOut),
  'forbidden sign': defineShape('forbidden sign', forbiddenSign, { fit: fitCircle() }),
  'magnifying glass': defineShape('magnifying glass', magnifyingGlass, { fit: fitMagnifyingGlass }),
  'magnetic tape': defineShape('magnetic tape', magneticTape, { fit: fitMagneticTape }),
  'ellipse callout': defineShape('ellipse callout', ellipseCallout, { fit: basicShapes.ellipse.fit, takesPointer: true }),
  'cloud callout': defineShape('cloud callout', cloudCallout, { fit: fitCloudCallout, takesPointer: true }),
  'arrow box': defineShape('arrow box', arrowBox),
  'circle split': defineShape('circle split', circleSplit, { fit: fitCircle() }),
  'rectangle split': defineShape('rectangle split', rectangleSplit),
} as const satisfies ShapeSet)
