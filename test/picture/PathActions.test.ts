/** preaction/postaction, path picture, use as bounding box, even odd rule, pen shorten. */
import { describe, it, expect } from 'vitest'
import { picture, type Picture, type PictureOptions } from '../../src/picture/Picture'
import { point } from '../../src/core/Point'
import { circle } from '../../src/geometry/Circle'
import { rect } from '../../src/geometry/Rectangle'
import { basicShapes } from '../../src/geometry/shapes/basic'

describe('preactions and postactions', () => {
  it('paint the outline again before/after with only what the action says', () => {
    const svg = picture()
      .draw(circle(point(50, 50), 20), {
        style: { stroke: '#000000' },
        preactions: [{ stroke: '#fde68a', strokeWidth: 8 }],
        postactions: [{ fill: '#dc2626', fillOpacity: 0.2 }],
      })
      .toSVG({ width: 100, height: 100 })
    const circles = [...svg.matchAll(/<circle[^>]*>/g)].map((m) => m[0])
    expect(circles).toHaveLength(3)
    expect(circles[0]).toMatch(/fill="none"[^>]*stroke="#fde68a"[^>]*stroke-width="8"/)
    expect(circles[1]).toMatch(/stroke="#000000"/)
    expect(circles[2]).toMatch(/fill="#dc2626"[^>]*fill-opacity="0.2"[^>]*stroke="none"/)
  })

  it('work on nodes and edges, and may name styles', () => {
    const svg = picture({ shapes: basicShapes, styles: { halo: { stroke: '#bfdbfe', strokeWidth: 6 } } })
      .node('A', { at: point(30, 30), shape: 'circle', width: 20, height: 20, preactions: ['halo'] })
      .edge(point(60, 30), point(90, 30), { preactions: ['halo'] })
      .toSVG({ width: 100, height: 60 })
    expect(svg.match(/stroke="#bfdbfe"/g)).toHaveLength(2)
    expect(svg.indexOf('stroke="#bfdbfe"')).toBeLessThan(svg.indexOf('<g>'))
  })
})

describe('what an action starts from', () => {
  const render = (build: (p: Picture<typeof basicShapes>) => void, options: PictureOptions<typeof basicShapes> = {}) => {
    const p = picture({ shapes: basicShapes, ...options })
    build(p)
    return p.toSVG({ width: 100, height: 100 })
  }
  const tags = (svg: string, name = 'circle') =>
    [...svg.matchAll(new RegExp(`<${name} [^>]*>`, 'g'))].map((m) =>
      Object.fromEntries([...m[0].matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]))
    )
  const ring = circle(point(50, 50), 20)

  it('a postaction has the item’s colours, widths and dashes', () => {
    const [item, again] = tags(
      render((p) =>
        p.draw(ring, {
          style: { stroke: '#dc2626', strokeWidth: 4, opacity: 0.5, strokeDasharray: '5 5' },
          postactions: [{ stroke: 'inherit', dash: 'dotted' }],
        })
      )
    )
    expect(item).toMatchObject({ stroke: '#dc2626', 'stroke-dasharray': '5 5' })
    expect(again).toMatchObject({ stroke: '#dc2626', 'stroke-width': '4', opacity: '0.5', fill: 'none' })
    expect(again!['stroke-dasharray']).toBe('0 12') // its own dash, at the item's width: 4px dots, 8 apart
  })

  it('but paints only what it names', () => {
    const all = tags(render((p) => p.filldraw(ring, { style: { fill: '#fde68a' }, postactions: [{ strokeWidth: 9 }, { fill: 'inherit', fillOpacity: 0.5 }] })))
    expect(all[1]).toMatchObject({ stroke: 'none', fill: 'none' })
    expect(all[2]).toMatchObject({ stroke: 'none', fill: '#fde68a', 'fill-opacity': '0.5' })
  })

  it('takes the defaults and scopes around the item with it, on nodes and edges too', () => {
    const svg = render(
      (p) =>
        p.scope({ style: { stroke: '#16a34a' } }, (s) =>
          s
            .node('A', { at: point(20, 20), shape: 'circle', width: 20, height: 20, postactions: [{ stroke: 'inherit', strokeWidth: 1 }] })
            .edge(point(50, 20), point(90, 20), { postactions: [{ stroke: 'inherit', strokeOpacity: 0.3 }] })
        ),
      { every: { node: { strokeWidth: 3 }, edge: { strokeWidth: 7 } } }
    )
    const widths = (name: string) => tags(svg, name).map((t) => [t.stroke, t['stroke-width']])
    expect(widths('circle')).toEqual([['#16a34a', '1']]) // the node's, over its own 3px outline
    expect(widths('path')).toEqual([['#16a34a', '3'], ['#16a34a', '7'], ['#16a34a', '7']])
  })

  it('does not repeat a shadow, a fading or a double line', () => {
    const svg = render((p) =>
      p.draw(ring, {
        style: { dropShadow: true, fading: 'west', doubleLine: true },
        postactions: [{ stroke: 'inherit' }],
      })
    )
    expect(svg.match(/filter="/g)).toHaveLength(1)
    expect(svg.match(/mask="/g)).toHaveLength(1)
  })

  it('a colour in an action is not hidden by the item’s gradient', () => {
    const stops = [{ offset: 0, color: '#fff' }, { offset: 1, color: '#000' }]
    const all = tags(
      render((p) =>
        p.fill(ring, { style: { gradient: { type: 'linear', stops } }, postactions: [{ fill: '#dc2626' }, { fill: 'inherit' }, { stroke: '#000' }] })
      )
    )
    expect(all.map((t) => t.fill!.replace(/\(.*/, ''))).toEqual(['url', '#dc2626', 'url', 'none'])
  })

  it('a preaction sees the scopes, not the item — except for rounded corners', () => {
    const svg = render((p) =>
      p.scope({ style: { strokeOpacity: 0.4 } }, (s) =>
        s.draw(rect(10, 10, 50, 50), {
          style: { stroke: '#dc2626', strokeWidth: 4, roundedCorners: 6 },
          preactions: [{ stroke: '#fde68a' }],
        })
      )
    )
    const [halo, item] = tags(svg, 'rect')
    expect(halo).toMatchObject({ stroke: '#fde68a', 'stroke-width': '1', 'stroke-opacity': '0.4', rx: '6' })
    expect(item).toMatchObject({ stroke: '#dc2626', 'stroke-width': '4', rx: '6' })
  })
})

describe('path picture', () => {
  it('draws inside the shape, clipped, between fill and stroke', () => {
    const svg = picture()
      .filldraw(circle(point(50, 50), 30), {
        style: { fill: '#f1f5f9', stroke: '#0f172a' },
        pathPicture: (inside) => inside.draw(rect(0, 0, 100, 100), { style: { stroke: '#dc2626' } }),
      })
      .toSVG({ width: 100, height: 100 })
    expect(svg).toContain('<clipPath')
    const fill = svg.indexOf('fill="#f1f5f9"')
    const inner = svg.indexOf('stroke="#dc2626"')
    const stroke = svg.indexOf('stroke="#0f172a"')
    expect(fill).toBeLessThan(inner)
    expect(inner).toBeLessThan(stroke)
    expect(svg).toMatch(/<g clip-path="url\(#jikz-clip-[0-9a-z]+\)">/)
  })

  it('paints a gradient and a shadow once, under it, and nothing that was not asked for', () => {
    const gradient = { type: 'linear' as const, stops: [{ offset: 0, color: 'gold' }, { offset: 1, color: 'green' }] }
    const draw = (mode: 'draw' | 'fill' | 'filldraw', style: object) =>
      picture()
        [mode](circle(point(50, 50), 30), { id: 'ball', style, pathPicture: (inside) => inside.draw(rect(0, 0, 9, 9)) })
        .toSVG({ width: 100, height: 100 })
    const ball = draw('filldraw', { gradient, dropShadow: true })
    expect(ball.match(/<circle/g)).toHaveLength(2)
    expect(ball.match(/fill="url\(/g)).toHaveLength(1)
    expect(ball.match(/filter="url\(/g)).toHaveLength(1)
    expect(ball.match(/id="ball"/g)).toHaveLength(1)
    expect(draw('draw', {}).match(/<circle/g)).toHaveLength(1)
    expect(draw('fill', { fill: 'pink' }).match(/<circle/g)).toHaveLength(1)
  })
})

describe('use as bounding box', () => {
  it('restricts fit to the flagged items', () => {
    const svg = picture()
      .path(rect(0, 0, 50, 50), { useAsBoundingBox: true })
      .draw(circle(point(200, 200), 30))
      .toSVG({ fit: true, padding: 0 })
    expect(svg).toContain('viewBox="0 0 50 50"')
  })
})

describe('fill rule and pen shorten', () => {
  it('fillRule reaches the attribute', () => {
    const svg = picture().fill(rect(0, 0, 10, 10), { style: { fillRule: 'evenodd' } }).toSVG({ width: 10, height: 10 })
    expect(svg).toContain('fill-rule="evenodd"')
  })

  it('shortenStart/shortenEnd trim a pen statement', () => {
    const pic = picture()
    pic.pen({ shortenStart: 5, shortenEnd: 10 }).moveTo(0, 0).lineTo(100, 0).lineTo(100, 50)
    expect(pic.toSVG({ width: 110, height: 60 })).toContain('M 5 0 L 100 0 L 100 40')
  })
})
