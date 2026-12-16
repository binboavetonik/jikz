import { JikzError } from '../core/errors'
import { freeze } from '../core/freeze'

/**
 * Fadings — TikZ's `path fading` / `scope fading` (`fadings` library):
 * an opacity ramp over the painted area, drawn as an SVG `<mask>` that
 * holds a white-to-transparent gradient.
 *
 * The named fadings are pgf's own: `west` is transparent at the west
 * edge and opaque from a quarter of the way in, `east`/`north`/`south`
 * likewise; `fade out` is a disc opaque at the centre and transparent
 * at the rim, `fade in` the reverse; `circle with fuzzy edge` is opaque
 * to 90% of the radius, then fades.
 */
export type FadingName =
  | 'west'
  | 'east'
  | 'north'
  | 'south'
  | 'fade out'
  | 'fade in'
  | 'circle with fuzzy edge'

/** An opacity stop: `offset` 0–1 across the ramp, `opacity` 0–1. */
export interface FadingStop {
  offset: number
  opacity: number
}

export type FadingSpec =
  | FadingName
  | {
      type: 'linear'
      /** Direction of the ramp, degrees, 0 = right, 90 = up (as gradients). Default 0. */
      angle?: number
      stops: readonly FadingStop[]
    }
  | { type: 'radial'; stops: readonly FadingStop[] }

export interface NormalizedFading {
  type: 'linear' | 'radial'
  angle: number
  stops: readonly FadingStop[]
}

const NAMED: Record<FadingName, NormalizedFading> = {
  west: { type: 'linear', angle: 0, stops: [{ offset: 0, opacity: 0 }, { offset: 0.25, opacity: 0 }, { offset: 0.75, opacity: 1 }, { offset: 1, opacity: 1 }] },
  east: { type: 'linear', angle: 0, stops: [{ offset: 0, opacity: 1 }, { offset: 0.25, opacity: 1 }, { offset: 0.75, opacity: 0 }, { offset: 1, opacity: 0 }] },
  south: { type: 'linear', angle: 90, stops: [{ offset: 0, opacity: 0 }, { offset: 0.25, opacity: 0 }, { offset: 0.75, opacity: 1 }, { offset: 1, opacity: 1 }] },
  north: { type: 'linear', angle: 90, stops: [{ offset: 0, opacity: 1 }, { offset: 0.25, opacity: 1 }, { offset: 0.75, opacity: 0 }, { offset: 1, opacity: 0 }] },
  'fade out': { type: 'radial', angle: 0, stops: [{ offset: 0, opacity: 1 }, { offset: 1, opacity: 0 }] },
  'fade in': { type: 'radial', angle: 0, stops: [{ offset: 0, opacity: 0 }, { offset: 1, opacity: 1 }] },
  'circle with fuzzy edge': { type: 'radial', angle: 0, stops: [{ offset: 0, opacity: 1 }, { offset: 0.9, opacity: 1 }, { offset: 1, opacity: 0 }] },
}

/** The names of the ready-made fadings. */
export const FADING_NAMES = /* @__PURE__ */ freeze(Object.keys(NAMED)) as readonly FadingName[]

export function normalizeFading(spec: FadingSpec): NormalizedFading {
  if (typeof spec === 'string') {
    const named = NAMED[spec]
    if (!named) throw new JikzError('unknown-name', `Unknown fading "${spec}" (known: ${FADING_NAMES.join(', ')}).`)
    return named
  }
  return { type: spec.type, angle: spec.type === 'linear' ? (spec.angle ?? 0) : 0, stops: spec.stops }
}
