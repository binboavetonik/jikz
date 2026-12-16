import { OutlineShape, type BorderRotateOptions, type Drawing } from '../OutlineShape'
import type { Size } from '../Shape'
import { drawTrapezium, fitTrapezium } from './Trapezium'

/** Options of the parallelogram. */
export interface ParallelogramOptions extends BorderRotateOptions {
  /** Degrees the sides lean from upright: to the right, or left when negative. Default 15. */
  slant?: number
}

const asTrapezium = ({ slant = 15, ...rest }: ParallelogramOptions) => ({
  ...rest,
  leftAngle: 90 - slant,
  rightAngle: 90 + slant,
})

export const fitParallelogram = (content: Size, options: ParallelogramOptions): Size =>
  fitTrapezium(content, asTrapezium(options))

/** A rectangle leaning to one side. Anchors as the trapezium's. */
export class Parallelogram extends OutlineShape<ParallelogramOptions> {
  readonly kind = 'parallelogram' as const

  protected draw(width: number, height: number): Drawing {
    return drawTrapezium(width, height, asTrapezium(this.options))
  }
}

export function parallelogram(options?: ParallelogramOptions): Parallelogram {
  return new Parallelogram(options)
}
