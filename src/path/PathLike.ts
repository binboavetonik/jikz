import { JikzError } from '../core/errors'
import { Path } from './Path'
import { Point } from '../core/Point'
import { pathFromSVG } from './svgPath'

/**
 * A guide to draw along (`snakePath`, `bracePath`, `markPath`,
 * `textAlongPath`, …): a {@link Path}, anything with an
 * SVG outline, or a line (two points).
 */
export type PathLike =
  | Path
  | { toSVGPath(): string }
  | { start: { x: number; y: number }; end: { x: number; y: number } }

/** The guide as a {@link Path}. */
export function toPath(guide: PathLike): Path {
  if (guide instanceof Path) return guide
  const given: unknown = guide
  const known = typeof given === 'object' && given !== null
  if (known && 'toSVGPath' in guide) return pathFromSVG(guide.toSVGPath())
  if (!known || !('start' in guide && 'end' in guide)) {
    throw new JikzError(
      'invalid-argument',
      "Expected a path: a path, a shape, a line such as line(a, b), or a node, pic.getNode('a')."
    )
  }
  return new Path([
    { type: 'M', points: [new Point(guide.start.x, guide.start.y)] },
    { type: 'L', points: [new Point(guide.end.x, guide.end.y)] },
  ])
}
