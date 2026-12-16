import { point, polar } from '../../core/Point'
import { path } from '../../path/Path'
import { radToDeg } from '../../utils/math'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { ShapeOptions, Size } from '../Shape'
import { squareBox } from '../figures'

/** Options of the magnetic tape. */
export interface MagneticTapeOptions extends ShapeOptions {
  /** How thick the tail is, as a share of the reel's radius. Default 0.15. */
  tail?: number
  /** How far the tail reaches beyond the reel, px. Default 0. */
  tailExtend?: number
}

const extendOf = ({ tailExtend = 0 }: MagneticTapeOptions): number => Math.max(0, tailExtend)

const reelBox = (asked: Partial<Size>, extend: number): Size => {
  const width = asked.width && Math.max(1, asked.width - extend)
  const { height } = squareBox({ width, height: asked.height })
  return { width: height + extend, height }
}

/** The reel goes round the corners of the text's box. */
export function fitMagneticTape(content: Size, options: MagneticTapeOptions): Size {
  const { width, height } = options
  const asked = width || height ? { width, height } : { height: Math.hypot(content.width, content.height) }
  return reelBox(asked, extendOf(options))
}

/**
 * A reel with a short tail at the bottom right: the flowchart's
 * sequential store. Anchors: `'tail east'`, `'tail north east'` and
 * `'tail south east'`.
 */
export class MagneticTape extends OutlineShape<MagneticTapeOptions> {
  readonly kind = 'magnetic tape' as const

  protected override box(asked: Partial<Size>): Size {
    return reelBox(asked, extendOf(this.options))
  }

  protected draw(width: number, height: number): Drawing {
    const r = height / 2
    const reel = point(r - width / 2, 0)
    const end = width / 2
    const thick = r * Math.min(1, Math.max(0.01, this.options.tail ?? 0.15))
    const joint = polar(radToDeg(Math.asin(1 - thick / r)), r)
    return {
      outline: path()
        .moveTo(reel.add(0, r))
        .arcTo(reel.add(joint), { radius: r, largeArc: true })
        .lineTo(point(end, r - thick))
        .lineTo(point(end, r))
        .close(),
      text: reel,
      anchors: {
        'tail north east': point(end, r - thick),
        'tail east': point(end, r - thick / 2),
        'tail south east': point(end, r),
      },
    }
  }
}

export function magneticTape(options?: MagneticTapeOptions): MagneticTape {
  return new MagneticTape(options)
}
