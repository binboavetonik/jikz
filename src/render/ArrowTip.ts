/**
 * Arrow tips — TikZ's `arrows.meta`.
 *
 * A tip is drawn pointing right, the line arriving from the left along
 * y = 0. Its size is worked out from the width of the line it ends: a
 * fixed part plus so much per px of line, PGF's numbers read as px. The
 * tip ends exactly where the path did, and the line stops short beneath
 * it, so nothing shows through an open tip or past a sharp one.
 *
 * Tips are SVG `<marker>` defs. Marker paint cannot inherit the path's
 * stroke, and the tip's shape depends on the line's width, so each
 * combination gets a def of its own, named by its content. A start tip
 * is the mirror image of the end one — not `orient="auto-start-reverse"`,
 * which some renderers (older WebKit, QuickLook) apply to the wrong
 * markers, flipping every arrowhead on the page.
 *
 * Register your own with {@link registerArrowTip}:
 *
 * ```ts
 * registerArrowTip('spike', { d: 'M 0 -3 L 10 0 L 0 3 Z' })
 * edge(a, b, { arrowEnd: 'spike' })
 * ```
 */
import { JikzError } from '../core/errors'
import type { ArrowTipSpec } from '../node/Edge'
import type { Path } from '../path/Path'
import type { RenderStyle } from './StyleMapper'
import { pathFromSVG } from '../path/svgPath'

/** What a tip looks like. */
export interface ArrowTipArtwork {
  /** SVG path data pointing right; the line arrives from the left along y = 0. */
  d: string
  /** Painted solid in the line's colour (default), or only stroked with it. */
  filled?: boolean
  /** Pen width where the artwork is stroked, px. Default: the line's width. */
  strokeWidth?: number
  /** How the pen ends an open stroke. Default `'round'`. */
  strokeLinecap?: 'butt' | 'round'
  /** The x that lands on the end of the path. Default: the rightmost. */
  tip?: number
  /** The x of the back, where the next tip of a row ends. Default: the leftmost. */
  back?: number
  /** The x where the line stops, hidden by the tip. Default: `back`. */
  line?: number
}

/** The size a tip is to be drawn at. */
export interface ArrowTipSize {
  /** px along the line. */
  length: number
  /** px across the line. */
  width: number
  /** Width of the line the tip ends, px. */
  lineWidth: number
  /** Only the outline shows: draw the middle of a stroke that stays inside the size. */
  outlined: boolean
  /** The tip points backwards: the line arrives at its point. */
  reversed: boolean
}

/** How a tip's size follows the line: px, plus px per px of line width. */
export type ArrowTipLength = readonly [px: number, perLineWidth: number]

/**
 * A named arrow tip: artwork of any size, scaled to fit, or a function
 * drawing it in px.
 */
export type ArrowTipDefinition = {
  /** Default `[3, 4.5]`, as `stealth`: 7.5px on a 1px line. */
  length?: ArrowTipLength
  /** As `length`, or a share of it. Default: the artwork's proportions, or 0.75 for `draw`. */
  width?: ArrowTipLength | number
} & (ArrowTipArtwork | { draw: (size: ArrowTipSize) => ArrowTipArtwork })

const registry = new Map<string, ArrowTipDefinition>()
/** The library's own, filled on first use. */
const builtins = new Map<string, ArrowTipDefinition>()

/**
 * Register an arrow tip under a name, for the whole process: for one
 * drawing, `picture({ arrowTips })`. It replaces one of that name, and
 * stands in front of a built-in one.
 */
export function registerArrowTip(name: string, def: ArrowTipDefinition): void {
  checkTip(def)
  registry.set(name, def)
}

/** Forget a tip of {@link registerArrowTip}, and have the built-in one of that name back; whether there was one. */
export function unregisterArrowTip(name: string): boolean {
  return registry.delete(name)
}

function checkTip(def: ArrowTipDefinition): void {
  if ('draw' in def || def.d) return
  throw new JikzError('invalid-argument',
    'An arrow tip is described by its artwork `d`, pointing right along y = 0, or by a `draw` function.'
  )
}

/**
 * Look up a registered arrow tip (undefined when absent).
 */
export function getArrowTip(name: string): ArrowTipDefinition | undefined {
  ensureBuiltins()
  return registry.get(name) ?? builtins.get(name)
}

/**
 * Whether an arrow tip is registered under `name`.
 */
export function hasArrowTip(name: string): boolean {
  return getArrowTip(name) !== undefined
}

/**
 * All registered arrow tip names.
 */
export function registeredArrowTips(): readonly string[] {
  ensureBuiltins()
  return [...new Set([...builtins.keys(), ...registry.keys()])]
}

/** TikZ's shorthands. The arrows mean their tip; which end is the caller's to say. */
const SHORTHANDS: Readonly<Record<string, string>> = {
  '>': 'to',
  '->': 'to',
  '<-': 'to',
  '<->': 'to',
  '|': 'bar',
  '||': 'doubleBar',
  '*': 'circle',
  o: 'openCircle',
}

/** The tip a shorthand stands for; any other name is returned as it is. */
export function resolveArrowTipKind(arrowType: string): string {
  return SHORTHANDS[arrowType] ?? arrowType
}

// ─────────────────────────────────────────────────────────────────────────────
// Fitting tips to a line
// ─────────────────────────────────────────────────────────────────────────────

/** The line a tip ends. */
export interface TipPen {
  color: string
  /** Width of the line, px. */
  width: number
  /** The width tips are sized by; a double line counts for more than one stroke. */
  weight?: number
}

/**
 * The pen of a line in `style`, which its tips are sized by; none where
 * nothing is stroked. PGF sizes a tip on a double line by 0.6 of its
 * full width less 0.4 of its gap.
 */
export function tipPen({ stroke, strokeWidth: width = 1, doubleLine }: Partial<RenderStyle>): TipPen | undefined {
  if (stroke === 'none' || width <= 0) return undefined
  const double = doubleLine === true ? {} : doubleLine || undefined
  return { color: stroke ?? '#000000', width, weight: double && 1.2 * width + 0.2 * (double.gap ?? 1.5) }
}

/** A tip at its size, px: its outline, its paint, and where it meets the line. */
export interface FittedTip {
  outline: Path
  paint: Record<string, string | number>
  tip: number
  back: number
  line: number
  /** How wide it is meant to be, outline and all: an outlined tip is drawn inside it. */
  width: number
}

/** Draw one tip for a line. */
export function fitTip(def: ArrowTipDefinition, spec: ArrowTipSpec, pen: TipPen): FittedTip {
  checkTip(def)
  const reversed = spec.reversed === true
  const outlined = Boolean(spec.open || spec.fill)
  const sized = ([px, per]: ArrowTipLength) => (px + per * (pen.weight ?? pen.width)) * (spec.scale ?? 1)
  const length = spec.length ?? sized(def.length ?? [3, 4.5])
  const across = (width: ArrowTipLength | number) =>
    spec.width ?? (typeof width === 'number' ? width * length : sized(width))

  let art: ArrowTipArtwork
  let outline: Path
  let wide: number
  if ('draw' in def) {
    wide = across(def.width ?? 0.75)
    art = def.draw({ length, width: wide, lineWidth: pen.width, outlined, reversed })
    outline = pathFromSVG(art.d)
  } else {
    const drawn = pathFromSVG(def.d)
    const [x0, y0, x1, y1] = drawn.bounds
    const sx = length / ((def.tip ?? x1) - (def.back ?? x0) || 1)
    const height = y1 - y0 || 1
    const scaled = (x: number | undefined) => (x === undefined ? undefined : x * sx)
    wide = across(def.width ?? (height * sx) / length)
    outline = drawn.scale(sx, wide / height)
    art = { ...def, tip: scaled(def.tip), back: scaled(def.back), line: scaled(def.line) }
  }

  const closed = outline.isClosed
  const solid = art.filled !== false && !outlined
  const stroke = solid ? 0 : (art.strokeWidth ?? pen.width)
  const color = spec.color ?? pen.color
  const [x0, , x1] = outline.bounds
  const tip = art.tip ?? x1 + stroke / 2
  const back = art.back ?? x0 - stroke / 2
  return {
    outline,
    paint: solid
      ? { fill: color }
      : {
          fill: (closed && !spec.open && spec.fill) || 'none',
          stroke: color,
          'stroke-width': stroke,
          // The built-in outlines allow for sharp corners; barbs and your own artwork get round ones.
          ...(closed && 'draw' in def
            ? { 'stroke-miterlimit': 10 }
            : { 'stroke-linecap': art.strokeLinecap ?? 'round', 'stroke-linejoin': 'round' }),
        },
    tip,
    back,
    // Arriving at the point of a reversed tip, the line runs on until the tip is wide enough to hide it.
    line: art.line ?? (reversed ? Math.max(back, tip - 1.5 * pen.width) : back),
    width: wide,
  }
}

/** A row of tips at one end of a path, drawn around where the path ended. */
export interface TipRow {
  /** Each tip's path data and paint. */
  parts: { d: string; paint: Record<string, string | number> }[]
  /** [minX, minY, maxX, maxY], strokes included, with room for mitred corners. */
  box: [number, number, number, number]
  /** [minX, minY, maxX, maxY] of the outlines and half their strokes: what a bounding box counts, as TikZ's hull. */
  ink: [number, number, number, number]
  /** How far from its end the line stops. */
  cut: number
}

/**
 * Line up tips at an end of a path, outermost first. The origin is the
 * end of the path, +x the way it runs. The line goes on to the
 * outermost tip, as TikZ draws `>>`.
 */
export function layTips(
  tips: readonly { def: ArrowTipDefinition; spec: ArrowTipSpec }[],
  end: 'start' | 'end',
  pen: TipPen
): TipRow {
  const box: TipRow['box'] = [Infinity, Infinity, -Infinity, -Infinity]
  const ink: TipRow['ink'] = [Infinity, Infinity, -Infinity, -Infinity]
  let at = 0
  let cut = 0
  const parts = tips.map(({ def, spec }, i) => {
    const fitted = fitTip(def, spec, pen)
    const turn = spec.reversed ? -1 : 1
    const [tip, back] = spec.reversed ? [-fitted.back, -fitted.tip] : [fitted.tip, fitted.back]
    const x = at - (spec.sep ?? 0) - tip
    if (i === 0) cut = -(x + turn * fitted.line)
    at = x + back
    const side = end === 'start' ? -1 : 1
    const placed = fitted.outline.scale(turn * side, 1).translate(x * side, 0)
    // Room for a mitred corner, up to the miter limit.
    const room = (Number(fitted.paint['stroke-width']) || 0) * 5
    const [x0, y0, x1, y1] = placed.bounds
    box[0] = Math.min(box[0], x0 - room)
    box[1] = Math.min(box[1], y0 - room)
    box[2] = Math.max(box[2], x1 + room)
    box[3] = Math.max(box[3], y1 + room)
    // The outline and half its stroke; and the size the tip is meant to
    // have, which a mitred corner of an outlined one reaches out to:
    // from its back to its point, its width across — TikZ's hull.
    const half = (Number(fitted.paint['stroke-width']) || 0) / 2
    const ends = [fitted.tip, fitted.back].map((v) => (v * turn + x) * side)
    ink[0] = Math.min(ink[0], x0 - half, ...ends)
    ink[1] = Math.min(ink[1], y0 - half, -fitted.width / 2)
    ink[2] = Math.max(ink[2], x1 + half, ...ends)
    ink[3] = Math.max(ink[3], y1 + half, fitted.width / 2)
    return { d: placed.toSVGPath(4), paint: fitted.paint }
  })
  return { parts, box, ink, cut }
}

// ─────────────────────────────────────────────────────────────────────────────
// Built-in tips — pgflibraryarrows.meta.code.tex, its numbers in px.
// ─────────────────────────────────────────────────────────────────────────────

type Corner = readonly [x: number, y: number]

/** A closed outline moved in by `by`, corners kept sharp: where a pen that wide has its middle. */
function inset(corners: readonly Corner[], by: number): Corner[] {
  const n = corners.length
  return corners.map(([x, y], i) => {
    const [px, py] = corners[(i + n - 1) % n]!
    const [qx, qy] = corners[(i + 1) % n]!
    const a = Math.atan2(y - py, x - px)
    const b = Math.atan2(qy - y, qx - x)
    // Along the bisector of the two sides' inward normals.
    const reach = by / Math.cos((b - a) / 2)
    const mid = (a + b) / 2 + Math.PI / 2
    return [x + reach * Math.cos(mid), y + reach * Math.sin(mid)]
  })
}

/**
 * A straight-sided tip from its corners, clockwise from the point;
 * `back` is the corner the line arrives at. The line stops a quarter of
 * a pen's width short of the inner corner there — or further back where
 * only the outline hides it, since its cap must not reach the inside.
 */
function polygonTip(
  size: ArrowTipSize,
  corners: readonly Corner[],
  back = 2,
  strokeWidth = Math.min(size.lineWidth, (size.length - corners[back]![0]) / 4)
): ArrowTipArtwork {
  const inner = inset(corners, strokeWidth / 2)
  const line = inner[size.reversed ? 0 : back]![0]
  return {
    d: `M ${(size.outlined ? inner : corners).map((c) => c.join(' ')).join(' L ')} Z`,
    strokeWidth,
    tip: size.length,
    back: 0,
    line:
      size.outlined && !size.reversed
        ? Math.max(corners[back]![0], line - size.lineWidth / 2)
        : line - strokeWidth / 4,
  }
}

function circleTip({ length, width, lineWidth, outlined, reversed }: ArrowTipSize): ArrowTipArtwork {
  const strokeWidth = Math.min(lineWidth, length / 2)
  const pen = outlined ? strokeWidth / 2 : 0
  const r = `A ${length / 2 - pen} ${width / 2 - pen} 0 0 1`
  return {
    d: `M ${length - pen} 0 ${r} ${pen} 0 ${r} ${length - pen} 0 Z`,
    strokeWidth,
    tip: length,
    back: 0,
    line: reversed ? length - strokeWidth / 2 : strokeWidth / 2,
  }
}

/** Upright strokes across the line, the first at its end. */
function barTip({ width, lineWidth, reversed }: ArrowTipSize, ...at: number[]): ArrowTipArtwork {
  return {
    d: at.map((x) => `M ${x} ${-width / 2} L ${x} ${width / 2}`).join(' '),
    filled: false,
    strokeLinecap: 'butt',
    line: reversed ? at[at.length - 1]! + lineWidth / 4 : -lineWidth / 4,
  }
}

/**
 * Fill in the built-ins on first use. Loading this module changes no
 * table, which is what makes the package tree-shakeable
 * (`"sideEffects": false`): a bundle that never resolves a name can
 * drop the artwork.
 */
function ensureBuiltins(): void {
  if (builtins.size) return

  builtins.set('stealth', {
    draw: (s) => {
      const notch = 0.325 * s.length
      // A finer pen than PGF's, which at its own sizes fills an open tip in.
      const pen = Math.min(s.lineWidth, (s.length - notch) / 7)
      return polygonTip(s, [[s.length, 0], [0, s.width / 2], [notch, 0], [0, -s.width / 2]], 2, s.outlined ? pen : undefined)
    },
  })

  // Curved sides, flat back.
  builtins.set('latex', {
    draw: ({ length, width, lineWidth, outlined, reversed }) => {
      const strokeWidth = Math.min(lineWidth, length / 5)
      // How far an outline's pen keeps from the point and from the back corners.
      const point = (strokeWidth / 2) * Math.hypot((3 * length) / width, 1)
      const lean = Math.atan2(0.7 * width, 0.9 * length)
      const corner = ((strokeWidth / 2) * (1 + Math.sin(lean))) / Math.cos(lean)
      const x = outlined ? strokeWidth / 2 : 0
      const l = outlined ? length - point - x : length
      const y = outlined ? width / 2 - corner : width / 2
      const side = (s: number) => [`${x + 0.877192 * l} ${s * 0.077922 * y}`, `${x + 0.337381 * l} ${s * 0.51948 * y}`]
      return {
        d: `M ${x + l} 0 C ${side(1).join(' ')} ${x} ${y} L ${x} ${-y} C ${side(-1).reverse().join(' ')} ${x + l} 0 Z`,
        strokeWidth,
        tip: length,
        back: 0,
        line: reversed ? length - point - strokeWidth / 2 : strokeWidth / 2,
      }
    },
  })

  // Open, curved barbs: Computer Modern's →.
  builtins.set('to', {
    length: [1.6, 2.2],
    width: 2.096774,
    draw: ({ length, width, lineWidth }) => {
      const l = length - lineWidth
      const h = (width - lineWidth) / 2
      const side = (s: number) => [`${-0.81731 * l} ${s * 0.4 * h}`, `${-0.41019 * l} ${s * 0.116667 * h}`]
      return {
        d: `M ${-l} ${h} C ${side(1).join(' ')} 0 0 C ${side(-1).reverse().join(' ')} ${-l} ${-h}`,
        filled: false,
        line: -lineWidth / 2,
      }
    },
  })

  builtins.set('bar', { length: [0, 1], width: [3, 4], draw: (s) => barTip(s, 0) })
  builtins.set('doubleBar', {
    length: [0, 1],
    width: [3, 4],
    draw: (s) => barTip(s, 0, -0.88 - 1.3 * s.lineWidth),
  })

  builtins.set('circle', { length: [2.39365, 3.191538], width: 1, draw: circleTip })
  builtins.set('openCircle', {
    length: [2.39365, 3.191538],
    width: 1,
    draw: (s) => ({ ...circleTip({ ...s, outlined: true }), filled: false }),
  })

  builtins.set('square', {
    length: [2.12132, 2.828427],
    width: 1,
    draw: (s) => {
      const strokeWidth = Math.min(s.lineWidth, s.length / 2)
      const h = s.width / 2
      return {
        ...polygonTip(s, [[s.length, -h], [s.length, h], [0, h], [0, -h]], 2, strokeWidth),
        line: s.reversed ? s.length - strokeWidth / 2 : strokeWidth / 2,
      }
    },
  })

  // The long axis along the line.
  builtins.set('diamond', {
    length: [3.6, 5.4],
    width: 0.5,
    draw: (s) => polygonTip(s, [[s.length, 0], [s.length / 2, s.width / 2], [0, 0], [s.length / 2, -s.width / 2]]),
  })

  // A half disc as wide as the line, and enough of the line to hide its own end.
  builtins.set('roundCap', {
    length: [0, 0.5],
    width: [0, 1],
    draw: ({ length, width, lineWidth }) => ({
      d: `M ${-lineWidth} ${-width / 2} L 0 ${-width / 2} A ${length} ${width / 2} 0 0 1 0 ${width / 2} L ${-lineWidth} ${width / 2} Z`,
      back: 0,
      line: -lineWidth / 2,
    }),
  })
}
