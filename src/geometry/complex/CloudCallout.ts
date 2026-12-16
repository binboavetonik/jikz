import { origin, type Point } from '../../core/Point'
import { reach } from '../../path/outline'
import { circlePath, Path } from '../../path/Path'
import { OutlineShape, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { tipOf, type PointerOptions } from './Callout'
import { drawCloud, fitCloud, type CloudOptions } from './Cloud'

/** Options of the cloud callout. */
export interface CloudCalloutOptions extends PointerOptions, CloudOptions {
  /** Number of bubbles that lead to the tip. Default 3. */
  bubbleCount?: number
}

export const fitCloudCallout = (content: Size, options: CloudCalloutOptions): Size => fitCloud(content, options)

/**
 * A thought bubble: a cloud, and bubbles that get smaller towards what
 * it points at. Anchors: `'pointer'`, the end of the last bubble, and
 * the cloud's `'puff 1'`, ….
 */
export class CloudCallout extends OutlineShape<CloudCalloutOptions> {
  readonly type = 'cloud callout' as const

  protected draw(width: number, height: number): Drawing {
    const cloud = drawCloud(width, height, this.options)
    const far = (dir: Point) => reach(cloud.outline, origin, dir)
    const { tip, outside } = tipOf(this.options, this.center, far, { angle: 135, length: 30 })
    const anchors = { ...cloud.anchors, pointer: tip }
    if (!outside) return { ...cloud, anchors }
    const end = tip.distanceTo(origin)
    const dir = tip.scale(1 / end)
    const start = far(dir)
    const n = Math.max(1, Math.round(this.options.bubbleCount ?? 3))
    // From a tenth of the cloud down to a twentieth, smaller if need be.
    const sizes = Array.from({ length: n }, (_, i) => Math.min(width, height) * (0.1 - (0.05 * i) / Math.max(1, n - 1)))
    const taken = 2 * sizes.reduce((sum, r) => sum + r, 0)
    const k = Math.min(1, (0.9 * (end - start)) / taken)
    const gap = (end - start - k * taken) / n
    let at = start
    const bubbles = sizes.flatMap((size) => {
      const r = k * size
      at += gap + 2 * r
      return [...circlePath(dir.scale(at - r), r).segments]
    })
    return { ...cloud, lines: new Path(bubbles), anchors }
  }
}

export function cloudCallout(options?: CloudCalloutOptions): CloudCallout {
  return new CloudCallout(options)
}
