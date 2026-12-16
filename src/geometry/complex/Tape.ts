import { point } from '../../core/Point'
import { path, type Path } from '../../path/Path'
import { boxAnchors, OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'

/** How a side of a tape waves, going round it clockwise. */
export type TapeBend = 'in and out' | 'out and in' | 'none'

/** Options of the tape. */
export interface TapeOptions extends ShapeOptions {
  /** How the top waves. Default `'in and out'`. */
  bendTop?: TapeBend
  /** How the bottom waves. Alike, the two run side by side. Default `'in and out'`. */
  bendBottom?: TapeBend
  /** Height of a wave from crest to trough, px. Default 8. */
  bendHeight?: number
}

const read = ({ bendTop = 'in and out', bendBottom = 'in and out', bendHeight = 8 }: TapeOptions) => ({
  bendTop,
  bendBottom,
  top: bendTop === 'none' ? 0 : bendHeight,
  bottom: bendBottom === 'none' ? 0 : bendHeight,
})

/** The waves keep clear of the text. */
export function fitTape(content: Size, options: TapeOptions): Size {
  const { top, bottom } = read(options)
  return { width: content.width, height: content.height + top + bottom }
}

/** On to `x`, level but for a wave `height` high. */
function wave(p: Path, x: number, height: number, bend: TapeBend): Path {
  const { x: from, y } = p.currentPoint!
  if (height === 0) return p.lineTo(point(x, y))
  const [half, rise] = [Math.abs(x - from) / 2, height / 2]
  const radius = (half * half) / (8 * rise) + rise / 2
  const large = rise > half / 2
  const out = bend === 'out and in'
  return p
    .arcTo(point((from + x) / 2, y), { radius, largeArc: large, clockwise: out })
    .arcTo(point(x, y), { radius, largeArc: large, clockwise: !out })
}

/** A rectangle whose top and bottom wave: the flowchart's paper tape. */
export class Tape extends OutlineShape<TapeOptions> {
  readonly kind = 'tape' as const

  protected draw(width: number, height: number): Drawing {
    const { bendTop, bendBottom, ...asked } = read(this.options)
    const [top, bottom] = [Math.min(asked.top, height / 2), Math.min(asked.bottom, height / 2)]
    const x = width / 2
    const [up, down] = [(top - height) / 2, (height - bottom) / 2]
    const lid = wave(path().moveTo(point(-x, up)), x, top, bendTop)
    const box = boxAnchors(width, height - (top + bottom) / 2)
    return {
      outline: wave(lid.lineTo(point(x, down)), -x, bottom, bendBottom).close(),
      text: point(0, (top - bottom) / 2),
      anchors: Object.fromEntries(Object.entries(box).map(([name, p]) => [name, p.add(0, (top - bottom) / 4)])),
    }
  }
}

export function tape(options?: TapeOptions): Tape {
  return new Tape(options)
}
