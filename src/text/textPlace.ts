import { anchorName, type StandardAnchor } from '../core/Anchor'
import { JikzError } from '../core/errors'

/** From the middle of a line of text down to its baseline, em — where `Node`'s `base` anchor puts it. */
export const BASELINE_EM = 0.3

/** How an anchor of a text reads: which edge is on the point, and which height. */
export interface TextPlace {
  side: 'start' | 'middle' | 'end'
  level: 'center' | keyof typeof TO_BASELINE
}

/**
 * From the height that is on the point down to a baseline, em (typical
 * sans-serif metrics): the first line's for the top of the capitals,
 * the last line's for the others.
 */
export const TO_BASELINE = { north: 0.7, base: 0, south: -0.2 } as const

/** Read the `anchor` of a text: the part of it that goes on the point. */
export function textPlace(anchor: StandardAnchor = 'center'): TextPlace {
  const [, level, side] = /^(center|mid|base|north|south)?\b ?(east|west)?$/.exec(anchorName(anchor)) ?? []
  if (!level && !side) {
    throw new JikzError(
      'invalid-argument',
      `Text anchor '${anchor}' is not one: use 'center', a side or corner ('west', 'south east'), or 'base', 'base west', 'base east'.`
    )
  }
  return {
    side: side === 'west' ? 'start' : side === 'east' ? 'end' : 'middle',
    level: level && level in TO_BASELINE ? (level as keyof typeof TO_BASELINE) : 'center',
  }
}
