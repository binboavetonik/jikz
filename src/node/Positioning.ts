import { Point, point } from '../core/Point'
import type { PointLike } from '../core/types'
import type { Anchorable } from '../core/Anchor'

/**
 * Direction for relative positioning
 */
export type PositionDirection =
  | 'above'
  | 'below'
  | 'left'
  | 'right'
  | 'above left'
  | 'above right'
  | 'below left'
  | 'below right'

/**
 * Options for relative positioning
 */
export interface PositionOptions {
  /**
   * Distance between nodes (edge to edge)
   * Default: 10
   */
  distance?: number

  /**
   * For diagonal positioning, x distance
   */
  xDistance?: number

  /**
   * For diagonal positioning, y distance
   */
  yDistance?: number
}

/**
 * Default node distance (like TikZ's node distance)
 */
export const DEFAULT_NODE_DISTANCE = 10

/**
 * Map direction to the anchor names used for attachment.
 * `from` is the reference node's anchor; `to` is the new node's anchor
 * (both screen convention — `north` is the visual top edge).
 */
const DIRECTION_TO_ANCHOR: Record<PositionDirection, { from: string; to: string }> = {
  'above': { from: 'north', to: 'south' },
  'below': { from: 'south', to: 'north' },
  'left': { from: 'west', to: 'east' },
  'right': { from: 'east', to: 'west' },
  'above left': { from: 'north west', to: 'south east' },
  'above right': { from: 'north east', to: 'south west' },
  'below left': { from: 'south west', to: 'north east' },
  'below right': { from: 'south east', to: 'north west' },
}

/**
 * Calculate the position for a new node relative to a reference node
 *
 * This implements TikZ-style positioning where:
 * - The new node's opposite anchor touches the reference node's anchor
 * - Plus an optional gap distance
 *
 * @param reference - The reference node/point
 * @param direction - Direction to place the new node
 * @param options - Positioning options including distance
 * @param newNodeSize - Size of the new node (for proper anchor calculation)
 */
export function calculateRelativePosition(
  reference: Anchorable | PointLike,
  direction: PositionDirection,
  options: PositionOptions = {},
  newNodeSize: { width: number; height: number } = { width: 20, height: 20 }
): Point {
  const dist = options.distance ?? DEFAULT_NODE_DISTANCE
  const dirInfo = DIRECTION_TO_ANCHOR[direction]

  // Get the reference anchor point
  let refAnchor: Point
  if ('anchor' in reference) {
    refAnchor = reference.anchor(dirInfo.from)
  } else {
    refAnchor = point(reference.x, reference.y)
  }

  // Calculate offset based on direction
  // The offset needs to account for the new node's size
  const halfW = newNodeSize.width / 2
  const halfH = newNodeSize.height / 2

  let dx = 0
  let dy = 0

  switch (direction) {
    case 'above':
      dy = -(dist + halfH)
      break
    case 'below':
      dy = dist + halfH
      break
    case 'left':
      dx = -(dist + halfW)
      break
    case 'right':
      dx = dist + halfW
      break
    case 'above left':
      dx = -(options.xDistance ?? dist) - halfW
      dy = -(options.yDistance ?? dist) - halfH
      break
    case 'above right':
      dx = (options.xDistance ?? dist) + halfW
      dy = -(options.yDistance ?? dist) - halfH
      break
    case 'below left':
      dx = -(options.xDistance ?? dist) - halfW
      dy = (options.yDistance ?? dist) + halfH
      break
    case 'below right':
      dx = (options.xDistance ?? dist) + halfW
      dy = (options.yDistance ?? dist) + halfH
      break
  }

  return point(refAnchor.x + dx, refAnchor.y + dy)
}
