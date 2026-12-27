import { describe, it, expect } from 'vitest'
import {
  normalizePatternSpec,
  type FillPatternSpec,
} from '../../src/render/FillPattern'
import { fillPatterns, type FillPatternName } from '../../src/render/patterns'

describe('FillPattern', () => {
  describe('fillPatterns', () => {
    const patternNames: FillPatternName[] = [
      'horizontal lines',
      'vertical lines',
      'north east lines',
      'north west lines',
      'grid',
      'crosshatch',
      'dots',
      'crosshatch dots',
      'fivepointed stars',
      'sixpointed stars',
      'bricks',
      'checkerboard',
    ]

    it('has all 12 TikZ patterns defined', () => {
      expect(Object.keys(fillPatterns)).toHaveLength(12)
      for (const name of patternNames) {
        expect(fillPatterns[name]).toBeDefined()
      }
    })

    describe.each(patternNames)('%s pattern', (name) => {
      const def = fillPatterns[name]

      it('has valid width', () => {
        expect(def.width).toBeGreaterThan(0)
      })

      it('has valid height', () => {
        expect(def.height).toBeGreaterThan(0)
      })

      it('has defaultLineWidth defined', () => {
        expect(typeof def.defaultLineWidth).toBe('number')
        expect(def.defaultLineWidth).toBeGreaterThanOrEqual(0)
      })

      it('has createContent function', () => {
        expect(typeof def.createContent).toBe('function')
      })

      it('createContent produces valid SVG fragments', () => {
        const color = '#ff0000'
        const lw = 1
        const content = def.createContent(color, lw)

        expect(typeof content).toBe('string')
        expect(content.length).toBeGreaterThan(0)

        // Should contain valid SVG elements
        expect(content).toMatch(/<(line|circle|rect|polygon|path)\s/)
      })

      it('createContent uses the specified color', () => {
        const color = '#e74c3c'
        const content = def.createContent(color, def.defaultLineWidth)
        expect(content).toContain(color)
      })
    })

    describe('specific pattern content', () => {
      it('horizontal lines produces horizontal line', () => {
        const content = fillPatterns['horizontal lines'].createContent('#000', 1)
        expect(content).toContain('y1="5"')
        expect(content).toContain('y2="5"')
      })

      it('vertical lines produces vertical line', () => {
        const content = fillPatterns['vertical lines'].createContent('#000', 1)
        expect(content).toContain('x1="5"')
        expect(content).toContain('x2="5"')
      })

      it('dots produces circles', () => {
        const content = fillPatterns['dots'].createContent('#000', 0)
        expect(content).toContain('<circle')
        expect(content).toContain('fill="#000"')
      })

      it('checkerboard produces rectangles', () => {
        const content = fillPatterns['checkerboard'].createContent('#000', 0)
        expect(content).toContain('<rect')
        // Should have two rects for checkerboard
        expect((content.match(/<rect/g) || []).length).toBe(2)
      })

      it('bricks has horizontal and vertical lines', () => {
        const content = fillPatterns['bricks'].createContent('#000', 1)
        // Should have multiple lines for mortar
        const lineCount = (content.match(/<line/g) || []).length
        expect(lineCount).toBeGreaterThanOrEqual(5)
      })

      it('fivepointed stars produces polygon', () => {
        const content = fillPatterns['fivepointed stars'].createContent('#000', 0)
        expect(content).toContain('<polygon')
        expect(content).toContain('points="')
      })

      it('sixpointed stars produces two triangles', () => {
        const content = fillPatterns['sixpointed stars'].createContent('#000', 0)
        expect(content).toContain('<polygon')
        // Should have two polygons for star of david
        expect((content.match(/<polygon/g) || []).length).toBe(2)
      })

      it('the two triangles of a sixpointed star point opposite ways', () => {
        const content = fillPatterns['sixpointed stars'].createContent('#000', 0)
        const ys = [...content.matchAll(/points="([^"]*)"/g)].map((m) => m[1]!.split(' ').map((p) => Number(p.split(',')[1])))
        expect(Math.min(...ys[0]!)).toBeCloseTo(2) // the tip of one, 5 above the middle
        expect(Math.max(...ys[1]!)).toBeCloseTo(12) // and of the other, 5 below
      })

      it('crosshatch dots produces 4 circles', () => {
        const content = fillPatterns['crosshatch dots'].createContent('#000', 0)
        expect((content.match(/<circle/g) || []).length).toBe(4)
      })
    })
  })

  describe('pattern names', () => {
    it('the set is keyed by the twelve TikZ names', () => {
      for (const name of ['horizontal lines', 'vertical lines', 'dots', 'crosshatch', 'bricks', 'checkerboard']) {
        expect(fillPatterns).toHaveProperty(name)
      }
    })

    it('a kind reports the name it was defined under', () => {
      expect(fillPatterns.dots.patternName).toBe('dots')
      expect(fillPatterns['north east lines'].patternName).toBe('north east lines')
    })

    it('nothing answers for a name the set does not have', () => {
      const names = Object.keys(fillPatterns)
      expect(names).not.toContain('invalid')
      expect(names).not.toContain('horizontal')
      expect(names).toHaveLength(12)
    })
  })

  describe('normalizePatternSpec', () => {
    it('converts string name to spec object', () => {
      const result = normalizePatternSpec(fillPatterns.dots)
      expect(result).toEqual({ pattern: fillPatterns['dots'] })
    })

    it('passes spec objects through unchanged', () => {
      const spec: FillPatternSpec = {
        pattern: fillPatterns['crosshatch'],
        color: '#ff0000',
        backgroundColor: '#ffffff',
        scale: 2,
        lineWidth: 1.5,
        rotation: 45,
      }
      const result = normalizePatternSpec(spec)
      expect(result).toBe(spec) // Same reference
    })

    it('handles minimal spec object', () => {
      const spec: FillPatternSpec = { pattern: fillPatterns['grid'] }
      const result = normalizePatternSpec(spec)
      expect(result).toEqual({ pattern: fillPatterns['grid'] })
    })

    it('points a pattern given by its TikZ name to the value', () => {
      expect(() => normalizePatternSpec('north east lines' as never)).toThrow(
        /fillPattern takes a pattern, not "north east lines": fillPatterns\["north east lines"\] from '@ozan.e\/jikz'/
      )
    })
  })
})
