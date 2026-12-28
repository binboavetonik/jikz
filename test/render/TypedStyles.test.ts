import { JikzError } from '../../src/core/errors'
import { describe, it, expect, vi } from 'vitest'
import {
  styleToSVGAttributes,
  mergeStyles,
  parseStyleString,
  applyPreset,
  DASH_PATTERN_NAMES,
  STYLE_PRESETS,
  type DashPatternName,
  type StyleSpec,
} from '../../src/render/StyleMapper'
import {
  thick,
  dashed,
  red,
  denselyDotted,
  ultraThick,
  PRESET_OBJECTS,
} from '../../src/render/presets'
import { SVGRenderer } from '../../src/render/SVGRenderer'
import { picture } from '../../src/picture/Picture'
import { line } from '../../src/geometry/Line'
import { point } from '../../src/core/Point'

describe('dash style field (TikZ names)', () => {
  const dashes = (dash: DashPatternName, strokeWidth?: number, strokeLinecap?: 'butt' | 'round' | 'square') =>
    styleToSVGAttributes({ dash, strokeWidth, strokeLinecap })['stroke-dasharray']

  it('has TikZ\'s patterns, and a preset for each', () => {
    // tikz.code.tex:1582–1598; a dot is as long as the line is wide.
    expect(Object.fromEntries(DASH_PATTERN_NAMES.map((n) => [n, dashes(n)]))).toEqual({
      solid: '',
      dotted: '1 2',
      'densely dotted': '1 1',
      'loosely dotted': '1 4',
      dashed: '3 3',
      'densely dashed': '3 2',
      'loosely dashed': '3 6',
      dashdotted: '3 2 1 2',
      'densely dashdotted': '3 1 1 1',
      'loosely dashdotted': '3 4 1 4',
      dashdotdotted: '3 2 1 2 1 2',
      'densely dashdotdotted': '3 1 1 1 1 1',
      'loosely dashdotdotted': '3 4 1 4 1 4',
    })
    for (const name of DASH_PATTERN_NAMES) expect(STYLE_PRESETS[name]).toEqual({ dash: name })
  })

  it('grow with a line wider than 1px, and never shrink', () => {
    expect(dashes('dashed', 4)).toBe('12 12')
    expect(dashes('dashdotted', 2)).toBe('6 4 2 4')
    expect(dashes('dashed', 0.5)).toBe('3 3')
    expect(dashes('dotted', 0.5)).toBe('0.5 2')
  })

  it('leave room for the caps, so the pattern seen is the pattern named', () => {
    for (const cap of ['round', 'square'] as const) {
      for (const width of [0.5, 1, 1.5, 4]) {
        for (const name of DASH_PATTERN_NAMES) {
          const butt = (dashes(name, width) as string).split(' ').map(Number)
          const capped = (dashes(name, width, cap) as string).split(' ').map(Number)
          // A cap adds half a width at both ends of every dash.
          const seen = capped.map((n, i) => (i % 2 ? n - width : n + width))
          if (name !== 'solid') seen.forEach((n, i) => expect(n).toBeCloseTo(butt[i]!, 2))
          expect(Math.min(...capped)).toBeGreaterThanOrEqual(0)
        }
      }
    }
    expect(dashes('densely dotted', 2, 'round')).toBe('0 4') // round dots, not a solid line
  })

  it('a later dash replaces an earlier dash array, and the other way round', () => {
    const attrs = (style: StyleSpec) => styleToSVGAttributes(mergeStyles({ strokeLinecap: 'butt' }, style))['stroke-dasharray']
    expect(attrs([{ strokeDasharray: '9 9' }, dashed])).toBe('3 3')
    expect(attrs([dashed, { strokeDasharray: '9 9' }])).toBe('9 9')
    expect(attrs([dashed, 'solid'])).toBe('')
  })

  it('explicit strokeDasharray overrides dash', () => {
    const attrs = styleToSVGAttributes({ dash: 'dashed', strokeDasharray: '1 1' })
    expect(attrs['stroke-dasharray']).toBe('1 1')
  })

  it('renders into actual SVG output (the demo bug)', () => {
    const r = new SVGRenderer()
    r.renderLine(line(point(0, 0), point(100, 0)), {
      style: { stroke: '#334155', dash: 'densely dashed' },
    })
    const svg = r.toSVG({ width: 100, height: 10 })
    expect(svg).toContain('stroke-dasharray="2 3"') // 3 on, 2 off once the round caps are drawn
  })
})

describe('CSS-alias opacity keys', () => {
  it("'stroke-opacity' / 'fill-opacity' aliases are honored", () => {
    const attrs = styleToSVGAttributes({ strokeOpacity: 0.35, fillOpacity: 0.15 })
    expect(attrs['stroke-opacity']).toBe(0.35)
    expect(attrs['fill-opacity']).toBe(0.15)
  })

  it('aliases render through the picture pipeline', () => {
    const svg = picture()
      .draw(line(point(0, 0), point(10, 0)), { style: { stroke: '#000', strokeOpacity: 0.35 } })
      .toSVG({ width: 20, height: 10 })
    expect(svg).toContain('stroke-opacity="0.35"')
  })
})

describe('array form of style (TikZ option list)', () => {
  it('merges left-to-right, later wins', () => {
    const merged = mergeStyles([thick, ultraThick])
    expect(merged.strokeWidth).toBe(4)
  })

  it('mixes preset objects and inline overrides', () => {
    const merged = mergeStyles([thick, dashed, { stroke: '#2563eb' }])
    expect(merged.strokeWidth).toBe(2)
    expect(merged.dash).toBe('dashed')
    expect(merged.stroke).toBe('#2563eb')
  })

  it('plain objects still work unchanged', () => {
    const merged = mergeStyles({ stroke: '#000', strokeWidth: 2 })
    expect(merged.stroke).toBe('#000')
    expect(merged.strokeWidth).toBe(2)
  })

  it('picture draw verbs accept the array form', () => {
    const svg = picture()
      .draw(line(point(0, 5), point(100, 5)), { style: [thick, dashed, red] })
      .toSVG({ width: 100, height: 10 })
    expect(svg).toContain('stroke-width="2"')
    expect(svg).toContain('stroke-dasharray="4 8"') // 6 and 6 at 2px, round caps
    expect(svg).toContain('stroke="#ff0000"')
  })

  it('caller style entries override path-mode baselines', () => {
    // 'draw' baseline is stroke #000000; an array entry must win
    const svg = picture()
      .draw(line(point(0, 5), point(100, 5)), { style: [red] })
      .toSVG({ width: 100, height: 10 })
    expect(svg).toContain('stroke="#ff0000"')
    expect(svg).not.toContain('stroke="#000000"')
  })
})

describe('preset objects', () => {
  it('are frozen', () => {
    expect(Object.isFrozen(thick)).toBe(true)
    expect(Object.isFrozen(denselyDotted)).toBe(true)
  })

  it('carry the STYLE_PRESETS values', () => {
    expect(thick).toBe(STYLE_PRESETS.thick)
    expect(dashed).toBe(STYLE_PRESETS.dashed)
    expect(red).toBe(STYLE_PRESETS.red)
  })

  it('PRESET_OBJECTS covers the whole catalog', () => {
    expect(Object.keys(PRESET_OBJECTS).length).toBeGreaterThanOrEqual(50)
  })
})

describe('unknown style names', () => {
  it('parseStyleString throws a JikzError naming the unknown name', () => {
    expect(() => parseStyleString('thick, dasheed, red')).toThrow(/dasheed/)
    try {
      parseStyleString('thick, dasheed, red')
    } catch (e) {
      expect((e as JikzError).code).toBe('unknown-name')
    }
  })

  it('applyPreset throws for unknown names', () => {
    // @ts-expect-error — intentionally passing an invalid preset
    expect(() => applyPreset('dasheed')).toThrow(/dasheed/)
  })

  it('an unknown dash says which there are', () => {
    for (const dash of ['dahsed', 'toString']) {
      expect(() => styleToSVGAttributes({ dash: dash as DashPatternName })).toThrow(/Unknown dash .* Known: solid, dashed/)
    }
  })

  it('known names resolve', () => {
    expect(parseStyleString('thick, dashed, red')).toEqual({ strokeWidth: 2, dash: 'dashed', stroke: '#ff0000' })
  })

  it('a string entry in a style list resolves like the preset object', () => {
    expect(mergeStyles(['thick', { stroke: '#2563eb' }])).toEqual(
      mergeStyles([thick, { stroke: '#2563eb' }])
    )
  })
})
