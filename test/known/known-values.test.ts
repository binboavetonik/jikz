/**
 * Known values: intersections, triangle centres, arcs, path
 * operations, decorations, plots and edge bends checked against
 * numbers worked out by hand. They were the 2026-09-03 audit's probe
 * scripts.
 */
import { expect, it } from 'vitest'
import {
  point, polar, circle, ellipse, line, triangle, arc,
  intersectLineCircle, intersectCircleCircle,
  circleThrough, rectFit, path, subPath, offsetPath,
  arcFromBulge, picture, plot, plotPolar, plotParametric,
  intersectSegmentSegment, intersectSegmentCircle, arcThrough,
  lineFromAngle, Transform, origin,
} from '../../src/index'
import { snakePath, zigzagPath, coilPath, bracePath } from '../../src/decorations'

/** One test: `actual` is `expected`, or within `eps` of it. */
function check(name: string, actual: unknown, expected: unknown, eps = 1e-6) {
  it(name, () => {
    if (typeof actual === 'number' && typeof expected === 'number') expect(Math.abs(actual - expected)).toBeLessThan(eps)
    else expect(actual).toEqual(expected)
  })
}

// polar: 0°=east, 90°=south (screen)
check('polar(0,10).x', polar(0, 10).x, 10)
check('polar(0,10).y', polar(0, 10).y, 0)
check('polar(90,10).y', polar(90, 10).y, 10)
check('polar(270,10).y', polar(270, 10).y, -10)

// point ops
check('toward 0.5 x', point(0, 0).toward(point(10, 20), 0.5).x, 5)
check('horAt = (this.x, other.y)', JSON.stringify(point(1, 2).withYOf(point(3, 4)).toArray()), JSON.stringify([1, 4]))
check('verAt = (other.x, this.y)', JSON.stringify(point(1, 2).withXOf(point(3, 4)).toArray()), JSON.stringify([3, 2]))

// circle-line intersection: unit circle at origin, horizontal line y=0 → ±1
const hits = intersectLineCircle(line(point(-2, 0), point(2, 0)), circle(point(0, 0), 1)).points
check('line∩circle count', hits.length, 2)
check('line∩circle x0', hits[0]?.x ?? 0, -1, 1e-9)

// circle-circle: two unit circles at (±0.5,0) → x=0, y=±√(1-0.25)
const cc = intersectCircleCircle(circle(point(-0.5, 0), 1), circle(point(0.5, 0), 1)).points
check('circle∩circle count', cc.length, 2)
check('circle∩circle y', Math.abs(cc[0]?.y ?? 0), Math.sqrt(0.75), 1e-9)

// circleThrough: right triangle 3-4-5 → hypotenuse is diameter
const c = circleThrough(point(0, 0), point(3, 0), point(0, 4))!
check('circleThrough center x', c.center.x, 1.5, 1e-9)
check('circleThrough center y', c.center.y, 2, 1e-9)
check('circleThrough r', c.radius, 2.5, 1e-9)

// ellipse foci: a=5,b=3 → c=4
const el = ellipse(point(0, 0), 5, 3)
check('ellipse focus x', el.foci[0]?.x ?? 0, -4, 1e-9)

// triangle centers: equilateral → all coincide
const eq = triangle(point(0, 0), point(2, 0), point(1, Math.sqrt(3)))
check('equilateral G≡O', eq.centroid.equals(eq.circumcenter, 1e-9), true)
check('equilateral G≡I', eq.centroid.equals(eq.incenter, 1e-9), true)

// right triangle: circumcenter = midpoint of hypotenuse
const rt = triangle(point(0, 0), point(6, 0), point(0, 8))
check('right tri O x', rt.circumcenter.x, 3, 1e-9)
check('right tri O y', rt.circumcenter.y, 4, 1e-9)
// incenter r = (a+b-c)/2 for right triangle: (6+8-10)/2 = 2
check('right tri inradius', rt.incenter.x, 2, 1e-9)
check('right tri incenter y', rt.incenter.y, 2, 1e-9)

// arc: quarter circle from east to south (sweep cw in screen)
const q = arc(point(0, 0), 10, 0, 90)
const mid = q.pointAt(0.5)
check('arc quarter mid x', mid.x, 10 * Math.cos(Math.PI / 4), 1e-9)
check('arc quarter mid y', mid.y, 10 * Math.sin(Math.PI / 4), 1e-9)

// rectFit
const fit = rectFit([point(0, 0), point(10, 4), point(6, 8)])!
check('rectFit', JSON.stringify([fit.x, fit.y, fit.width, fit.height]), JSON.stringify([0, 0, 10, 8]))

// path length: unit square outline
const sq = path().moveTo(point(0, 0)).lineTo(point(1, 0)).lineTo(point(1, 1)).lineTo(point(0, 1)).close()
check('square perimeter', sq.length, 4, 1e-9)

// subPath of a line: middle half
const ln = path().moveTo(point(0, 0)).lineTo(point(10, 0))
const sub = subPath(ln, 0.25, 0.75)
check('subPath length', sub.length, 5, 1e-9)

// offsetPath of a horizontal line: ±d vertical shift
const off = offsetPath(ln, 5)
check('offsetPath starts at y=-5 or +5', Math.abs(off.pointAt(0).y), 5, 1e-9)

// arcFromBulge: bulge 1 = semicircle
const bulge = arcFromBulge(point(0, 0), point(10, 0), 1)!
check('bulge semicircle radius', bulge.radius, 5, 1e-9)
check('bulge semicircle center y', bulge.center.y, 0, 1e-9)
check('bulge semicircle ends on the chord', bulge.end.x, 10, 1e-9)

// ── Decorations, plots, routing ──────────────────────────────────────

// ── Decorations preserve endpoints ──────────────────────────────────
const base = path().moveTo(point(20, 40)).lineTo(point(320, 40))
for (const [name, p] of [
  ['snake', snakePath(base, { amplitude: 6, segmentLength: 18 })],
  ['zigzag', zigzagPath(base, { amplitude: 6, segmentLength: 14 })],
  ['coil', coilPath(base, { amplitude: 8 })],
] as const) {
  const s = p.segments[0]!
  const first = s.points[0]!
  check(`${name} starts at base start`, first.equals(point(20, 40), 0.5), true)
  const e = p.endPoint!
  check(`${name} ends near base end (x)`, Math.abs(e.x - 320) < 18, true)
}

// brace endpoints
const br = bracePath(line(point(40, 45), point(280, 45)), { amplitude: 8 })
check('brace starts at a', br.segments[0]!.points[0]!.equals(point(40, 45), 0.6), true)

// ── Plot mapping: x→x*scale+off, y UNFLIPPED ────────────────────────
const pl = plot((x) => x, { domain: [0, 10], samples: 11, xScale: 10, yScale: 5, xOffset: 100, yOffset: 50 })
check('plot x maps', pl.points[10]!.x, 200)
check('plot y unflipped', pl.points[10]!.y, 100) // y=10*5+50

// plotPolar: theta in DEGREES; r at 90° goes DOWN (screen)
const pp = plotPolar(() => 10, { domain: [0, 90], samples: 2, center: { x: 0, y: 0 } })
check('polar 90° → y+10', pp.points[1]!.y, 10, 1e-9)

// plotParametric unit circle
const para = plotParametric((t) => [Math.cos(t), Math.sin(t)], { domain: [0, 2 * Math.PI], samples: 200 })
check('parametric radius ≈ 1', para.points[50]!.length, 1, 1e-3)

// ── Segment intersection respects endpoints ─────────────────────────
const s1 = intersectSegmentSegment(line(point(0, 0), point(1, 0)), line(point(2, 0), point(3, 0))).points
check('disjoint segments: no hit', s1.length, 0)
const s2 = intersectSegmentCircle(line(point(5, 0), point(6, 0)), circle(origin, 1)).points
check('segment missing circle: no hit', s2.length, 0)

// arcThrough: semicircle through (0,0),(0,10),(10,0)? pick 3 pts on circle r=5 c=(5,0)
// Collinear inputs would give null; these three are not.
const at = arcThrough(point(0, 0), point(5, 5), point(10, 0))!
check('arcThrough center x', at.center.x, 5, 1e-6)
check('arcThrough radius', at.radius, 5, 1e-6)

// lineFromAngle: 90° = down
const lfa = lineFromAngle(point(0, 0), 90, 10)
check('lineFromAngle 90° down', lfa.end.y, 10, 1e-9)

// Transform: translation then point transform
const T = Transform.translation(100, 50)
check('translation maps origin', JSON.stringify(T.apply(origin).toArray()), JSON.stringify([100, 50]))

// ── Edge routing: bend left of travel ───────────────────────────────
// A→B going east (+x). bend>0 should bow the path DOWN-screen?
// TikZ: bend left of travel = toward north for eastward travel (y-up).
// Screen: left of +x travel is -y (up on screen). Control point should
// have y < start y.
const pic = picture()
pic.edge(point(0, 100), point(100, 100), { bend: 45 })
const svg = pic.toSVG({ width: 200, height: 200 })
const m = svg.match(/d="M ([\d.]+) ([\d.]+) [QC] ([\d.]+) ([\d.-]+)/)
if (m) {
  const cy = parseFloat(m[4]!)
  check('bend left of eastward travel curves UP-screen (cy < 100)', cy < 100, true)
} else {
  check('bend edge path parses', svg, 'a path with a curve')
}
