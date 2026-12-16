import { describe, it, expect } from 'vitest'
import { point } from '../../src/core/Point'
import { node } from '../../src/node/Node'
import { calculateRelativePosition } from '../../src/node/Positioning'

describe('Positioning', () => {
  describe('calculateRelativePosition', () => {
    it('calculates position above a point', () => {
      const pos = calculateRelativePosition(
        { x: 100, y: 100 },
        'above',
        { distance: 10 },
        { width: 40, height: 30 }
      )
      // Should be at y = 100 - 10 (distance) - 15 (half height) = 75
      expect(pos.x).toBe(100)
      expect(pos.y).toBe(75)
    })

    it('calculates position below a point', () => {
      const pos = calculateRelativePosition(
        { x: 100, y: 100 },
        'below',
        { distance: 10 },
        { width: 40, height: 30 }
      )
      // Should be at y = 100 + 10 + 15 = 125
      expect(pos.x).toBe(100)
      expect(pos.y).toBe(125)
    })

    it('calculates position right of a point', () => {
      const pos = calculateRelativePosition(
        { x: 100, y: 100 },
        'right',
        { distance: 10 },
        { width: 40, height: 30 }
      )
      // Should be at x = 100 + 10 + 20 = 130
      expect(pos.x).toBe(130)
      expect(pos.y).toBe(100)
    })

    it('calculates position left of a point', () => {
      const pos = calculateRelativePosition(
        { x: 100, y: 100 },
        'left',
        { distance: 10 },
        { width: 40, height: 30 }
      )
      // Should be at x = 100 - 10 - 20 = 70
      expect(pos.x).toBe(70)
      expect(pos.y).toBe(100)
    })

    it('uses default distance when not specified', () => {
      const pos = calculateRelativePosition(
        { x: 100, y: 100 },
        'right',
        {},
        { width: 40, height: 30 }
      )
      // 10 px
      expect(pos.x).toBe(130)
    })

    it('calculates diagonal positions', () => {
      const pos = calculateRelativePosition(
        { x: 100, y: 100 },
        'above right',
        { distance: 10 },
        { width: 40, height: 30 }
      )
      expect(pos.x).toBe(130) // 100 + 10 + 20
      expect(pos.y).toBe(75)  // 100 - 10 - 15
    })

    it('supports separate x and y distances for diagonal', () => {
      const pos = calculateRelativePosition(
        { x: 100, y: 100 },
        'above right',
        { xDistance: 20, yDistance: 30 },
        { width: 40, height: 30 }
      )
      expect(pos.x).toBe(140) // 100 + 20 + 20
      expect(pos.y).toBe(55)  // 100 - 30 - 15
    })

    it('starts from the border of a node', () => {
      const a = node({ at: point(100, 100), width: 50, height: 40 })
      const size = { width: 30, height: 20 }
      const place = (d: Parameters<typeof calculateRelativePosition>[1]) =>
        calculateRelativePosition(a, d, { distance: 15 }, size)
      expect(place('right')).toMatchObject({ x: 155, y: 100 }) // 125 + 15 + 15
      expect(place('left')).toMatchObject({ x: 45, y: 100 })
      expect(place('below')).toMatchObject({ x: 100, y: 145 }) // 120 + 15 + 10
      expect(place('above')).toMatchObject({ x: 100, y: 55 })
      expect(place('below left')).toMatchObject({ x: 45, y: 145 })
      expect(place('above right')).toMatchObject({ x: 155, y: 55 })
    })
  })
})
