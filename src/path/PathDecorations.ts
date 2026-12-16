/**
 * TikZ's `decorate`: a path drawn as a wave, a spring or a brace.
 *
 * ```ts
 * pic.draw(snakePath(line(a, b)))                       // \draw[decorate, decoration=snake] (a) -- (b);
 * pic.draw(zigzagPath(circle(c, 40), { amplitude: 4 })) // round a shape
 * pic.draw(bracePath(line(a, b), { raise: 6 }))
 * ```
 *
 * A decorated path begins and ends where its guide does. Where TikZ
 * repeats a pattern of exactly `segment length` and finishes with a
 * straight bit, jikz fits a whole number of them by stretching each a
 * little, and on every side of a guide with corners, so that the corners
 * stay where they are.
 *
 * All sizes are px, and left is left as seen, in a picture with a frame
 * of its own too: there the decoration is drawn when the path is, round
 * the guide as it lies on the page. So decorate last — shift or cut the
 * guide, not the result.
 */
import { JikzError } from '../core/errors'
import { pt } from '../core/units'
import { random } from '../utils/math'
import { Path, type PathSegment } from './Path'
import { toPath, type PathLike } from './PathLike'
import { rail, rails, type Rail, type Stroke } from './along'

/** Options of every decoration. */
export interface DecorationOptions {
  /** How far it goes to either side, px. TikZ's default, 2.5pt: about 3.3. */
  amplitude?: number
  /** About how long one wave, tooth or coil is, px (TikZ `segment length`). TikZ's default, 10pt: about 13.3. */
  segmentLength?: number
  /** Draw it on the other side: the right of the way the path runs. */
  mirror?: boolean
  /** Distance from the path, px, to the side the decoration is on. Default 0. */
  raise?: number
  /** Px at the start left undecorated (TikZ `pre length`). Default 0. */
  preLength?: number
  /** Px at the end left undecorated (TikZ `post length`). Default 0. */
  postLength?: number
  /** Whether what is left undecorated is drawn as it was or left out. Default `'lineto'`. */
  pre?: 'lineto' | 'moveto'
  post?: 'lineto' | 'moveto'
}

/** One side of a guide to decorate: its length, and whether it is a round that closes smoothly. */
type Motif = (length: number, loop: boolean) => Stroke[]

/**
 * A drawing in px round a guide. In a picture with a frame of its own it
 * is made anew round the guide as mapped, so that its sizes stay px.
 */
function around(guide: Path, draw: (guide: Path) => Path): Path {
  const mapFrame = (frame: { path(p: Path): Path }) => draw(frame.path(guide))
  return Object.assign(Object.create(draw(guide)) as Path, { mapFrame })
}

/** Draw `motif` along each side of a guide; with `once`, from its one end to the other whatever the corners. */
function decorate(guide: PathLike, options: DecorationOptions, motif: Motif, once = false): Path {
  const { mirror, raise = 0, pre = 'lineto', post = 'lineto' } = options
  const side = mirror ? -1 : 1
  return around(toPath(guide), (p) => {
    const out: PathSegment[] = []
    for (const sub of p.subpaths) {
      const { length } = sub
      if (length < 1e-6) continue
      const all = rail(sub)
      const from = Math.max(0, options.preLength ?? 0)
      const to = length - Math.max(0, options.postLength ?? 0)
      const first = out.length
      const add = (on: Rail, strokes: readonly Stroke[]) => {
        const [head] = strokes
        const opens = head?.[0] === 'M'
        const start = on.lay(opens ? [head] : [['M', 0, 0]], raise, side)[0]!
        const last = out[out.length - 1]?.points
        const joined = out.length > first && last![last!.length - 1]!.equals(start.points[0]!, 1e-6)
        if (!joined) out.push(out.length > first && !opens ? { ...start, type: 'L' } : start)
        out.push(...on.lay(strokes, raise, side).slice(opens ? 1 : 0))
      }
      const plain = (a: number, b: number, how: 'lineto' | 'moveto') => {
        if (b - a > 1e-9 && how === 'lineto') add(rail(new Path(all.cut(a, b))), [['L', b - a, 0]])
      }
      if (from >= to) {
        plain(0, length, 'lineto')
        continue
      }
      plain(0, from, pre)
      const middle = from > 0 || to < length ? new Path(all.cut(from, to)) : sub
      for (const part of once ? [rail(middle)] : rails(middle)) add(part, motif(part.length, part.loop))
      plain(to, length, post)
      if (sub.isClosed && !once && out.slice(first + 1).every((seg) => seg.type !== 'M')) out.push({ type: 'Z', points: [] })
    }
    return new Path(out)
  })
}

/** How many `step`s go into `length`, and how long each is then. */
function whole(length: number, step: number): [count: number, step: number] {
  const n = Math.max(1, Math.round(length / step))
  return [n, length / n]
}

const repeat = (n: number, strokes: (i: number) => Stroke[]): Stroke[] =>
  Array.from({ length: n }, (_, i) => strokes(i)).flat()

const sizes = ({ amplitude = pt(2.5), segmentLength = pt(10) }: DecorationOptions) => ({
  amplitude,
  segmentLength: Math.max(segmentLength, 0.1),
})

/** TikZ `decoration=snake`: a smooth wave that sets off and arrives along the path. */
export function snakePath(guide: PathLike, options: DecorationOptions = {}): Path {
  const { amplitude: a, segmentLength } = sizes(options)
  /** From a crest to the next trough, half a wave on: a cosine. */
  const swing = (x: number, y: number, half: number): Stroke =>
    ['C', x + 0.3642 * half, y, x + 0.6358 * half, -y, x + half, -y]
  return decorate(guide, options, (length, loop) => {
    if (loop) {
      const [n, l] = whole(length, segmentLength)
      return [['M', 0, a], ...repeat(2 * n, (i) => [swing((i * l) / 2, i % 2 ? -a : a, l / 2)])]
    }
    // Five sixteenths of a wave lead to the first crest, and as much from the last.
    const n = Math.max(0, Math.round(2 * (length / segmentLength - 0.625)))
    const l = length / (0.625 + n / 2)
    const lead = 0.3125 * l
    const last = n % 2 ? -a : a
    return [
      ['C', 0.125 * l, 0, 0.1875 * l, a, lead, a],
      ...repeat(n, (i) => [swing(lead + (i * l) / 2, i % 2 ? -a : a, l / 2)]),
      ['C', length - 0.1875 * l, last, length - 0.125 * l, 0, length, 0],
    ]
  })
}

/** TikZ `decoration=zigzag`. */
export function zigzagPath(guide: PathLike, options: DecorationOptions = {}): Path {
  const { amplitude: a, segmentLength } = sizes(options)
  return decorate(guide, options, (length) => {
    const [n, l] = whole(length, segmentLength)
    return [...repeat(n, (i) => [['L', (i + 0.25) * l, a], ['L', (i + 0.75) * l, -a]]), ['L', length, 0]]
  })
}

/** TikZ `decoration=saw`: each tooth a slope and a sheer drop. */
export function sawPath(guide: PathLike, options: DecorationOptions = {}): Path {
  const { amplitude: a, segmentLength } = sizes(options)
  return decorate(guide, options, (length) => {
    const [n, l] = whole(length, segmentLength)
    return repeat(n, (i) => [['L', (i + 1) * l, a], ['L', (i + 1) * l, 0]])
  })
}

/** Control points for a quarter of an ellipse, as a share of its radii. */
const ROUND = 0.5523

/** TikZ `decoration=bumps`: half-ellipses on one side, two to a `segmentLength`. */
export function bumpsPath(guide: PathLike, options: DecorationOptions = {}): Path {
  const { amplitude: a, segmentLength } = sizes(options)
  return decorate(guide, options, (length) => {
    const [n, l] = whole(length, segmentLength / 2)
    const r = l / 2
    return repeat(n, (i) => {
      const x = i * l
      return [
        ['C', x, ROUND * a, x + r - ROUND * r, a, x + r, a],
        ['C', x + r + ROUND * r, a, x + l, ROUND * a, x + l, 0],
      ]
    })
  })
}

/** Options of {@link coilPath}. */
export interface CoilOptions extends DecorationOptions {
  /** How far the coils lean: 0 is a wave seen from the side, 1 nearly circles. Default 0.5. */
  aspect?: number
}

/** TikZ `decoration=coil`: a spring. */
export function coilPath(guide: PathLike, options: CoilOptions = {}): Path {
  const { amplitude: a, segmentLength } = sizes(options)
  const lean = (options.aspect ?? 0.5) * a
  // A turn in four quarters: share of the lean, share of the amplitude.
  const turn = [
    [[0, ROUND], [1 - ROUND, 1], [1, 1]],
    [[1 + ROUND, 1], [2, ROUND], [2, 0]],
    [[2, -ROUND], [1 + ROUND, -1], [1, -1]],
    [[1 - ROUND, -1], [0, -ROUND], [0, 0]],
  ] as const
  return decorate(guide, options, (length) => {
    // Whole turns and a half, which is what carries it past where it began.
    const room = length - 2 * lean
    if (room <= 0) return [['L', length, 0]]
    const n = Math.max(0, Math.round(room / segmentLength - 0.5))
    const l = room / (n + 0.5)
    return repeat(4 * n + 2, (i) => {
      const [p, q, r] = turn[i % 4]!.map(([x, y], k) => [x * lean + ((3 * i + k + 1) * l) / 12, y * a]) as [
        [number, number],
        [number, number],
        [number, number],
      ]
      return [['C', ...p, ...q, ...r]]
    })
  })
}

/** Options of {@link randomStepsPath}. */
export interface RandomStepsOptions extends DecorationOptions {
  /** Which of the random paths it is: the same seed draws the same one. Default 1. */
  seed?: number
}

/**
 * TikZ `decoration=random steps`: straight steps of about
 * `segmentLength`, each ending up to `amplitude` off in any direction.
 * With the style `roundedCorners` it looks drawn by hand.
 */
export function randomStepsPath(guide: PathLike, options: RandomStepsOptions = {}): Path {
  const { amplitude: a, segmentLength } = sizes(options)
  return around(toPath(guide), (p) => {
    const next = random(options.seed ?? 1)
    const off = () => (2 * next() - 1) * a
    return decorate(p, options, (length) => {
      const [n, l] = whole(length, segmentLength)
      return [...repeat(n - 1, (i) => [['L', (i + 1) * l + off(), off()]]), ['L', length, 0]]
    })
  })
}

/** Options of {@link bracePath} and {@link bracketPath}. */
export interface BraceOptions extends Omit<DecorationOptions, 'segmentLength'> {
  /** How far the tip stands off the path, px. Default 10. */
  amplitude?: number
  /** Where along the brace its tip is, from 0 to 1. Default 0.5. */
  aspect?: number
}

/**
 * TikZ `decoration=brace`: a curly brace from one end of the guide to
 * the other, its tip on the left of the way there. From left to right
 * it opens downwards; `mirror` turns it over.
 */
export function bracePath(guide: PathLike, options: BraceOptions = {}): Path {
  const a = options.amplitude ?? 10
  const aspect = Math.min(1, Math.max(0, options.aspect ?? 0.5))
  return decorate(
    guide,
    options,
    (length) => {
      const tip = aspect * length
      // An arm bends over `a` px, or half its length if that is short.
      const [r, s] = [tip, length - tip].map((arm) => (2 * a > arm ? arm / 2 : a)) as [number, number]
      return [
        ['C', 0.15 * r, 0.3 * a, 0.5 * r, 0.5 * a, r, 0.5 * a],
        ['L', tip - r, 0.5 * a],
        ['C', tip - 0.5 * r, 0.5 * a, tip - 0.15 * r, 0.7 * a, tip, a],
        ['C', tip + 0.15 * s, 0.7 * a, tip + 0.5 * s, 0.5 * a, tip + s, 0.5 * a],
        ['L', length - s, 0.5 * a],
        ['C', length - 0.5 * s, 0.5 * a, length - 0.15 * s, 0.3 * a, length, 0],
      ]
    },
    true
  )
}

/**
 * A square bracket: the guide itself, with a jaw of `amplitude` px at
 * either end on the left of the way along it, or with `mirror` the right.
 */
export function bracketPath(guide: PathLike, options: Omit<BraceOptions, 'aspect'> = {}): Path {
  const a = options.amplitude ?? 10
  return decorate(guide, options, (length) => [['M', 0, a], ['L', 0, 0], ['L', length, 0], ['L', length, a]], true)
}

// ─────────────────────────────────────────────────────────────────────────────
// Decorations by name
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A decoration: from a path in px to the one that is drawn instead.
 * Options are its own; the built-in ones share {@link DecorationOptions}.
 */
export type DecorationFn = (
  p: Path,
  options?: DecorationOptions & Record<string, unknown>
) => Path

const decorationRegistry = new Map<string, DecorationFn>()

/**
 * Register a decoration under a name, making it available to
 * {@link decoratePath}. Later registrations replace earlier ones under
 * the same name.
 *
 * @example
 * ```ts
 * registerDecoration('heartbeat', (p, o) => myHeartbeatTransform(p, o))
 * decoratePath(myPath, 'heartbeat', { amplitude: 6 })
 * ```
 */
export function registerDecoration(name: string, fn: DecorationFn): void {
  ensureBuiltins()
  decorationRegistry.set(name, fn)
}

/**
 * Whether a decoration is registered under `name`.
 */
export function hasDecoration(name: string): boolean {
  ensureBuiltins()
  return decorationRegistry.has(name)
}

/**
 * All registered decoration names (built-ins plus user registrations).
 */
export function registeredDecorations(): readonly string[] {
  ensureBuiltins()
  return Array.from(decorationRegistry.keys())
}

// Built-in decorations — registered on first use.
let builtinsRegistered = false

/**
 * Register the built-ins on first use. Every public function of this
 * registry calls this first, so built-ins are always present and always
 * registered BEFORE anything the caller adds — a user registration under
 * a built-in name still wins, exactly as when built-ins registered at
 * import time.
 *
 * Deferring to first use is what makes the package tree-shakeable
 * (`"sideEffects": false`): loading this module no longer mutates any
 * table, so a bundle that never resolves a name by string can drop the
 * shapes/artwork this function references.
 */
function ensureBuiltins(): void {
  if (builtinsRegistered) return
  builtinsRegistered = true
  registerDecoration('snake', snakePath)
  registerDecoration('zigzag', zigzagPath)
  registerDecoration('saw', sawPath)
  registerDecoration('coil', coilPath)
  registerDecoration('bumps', bumpsPath)
  registerDecoration('random steps', randomStepsPath)
  registerDecoration('brace', bracePath)
}

/**
 * Built-in decoration names. Any name registered via
 * {@link registerDecoration} is accepted too (the `string & {}` branch
 * keeps autocomplete for built-ins).
 */
export type PathDecorationType =
  | 'snake'
  | 'zigzag'
  | 'saw'
  | 'coil'
  | 'bumps'
  | 'random steps'
  | 'brace'
  | (string & {})

/**
 * Apply a named decoration to a path. Throws with the list of known
 * decorations when the name is not registered.
 *
 * @example
 * const decorated = decoratePath(myPath, 'snake', { amplitude: 8 })
 */
export function decoratePath(
  guide: PathLike,
  type: PathDecorationType,
  options: DecorationOptions & CoilOptions & RandomStepsOptions & Record<string, unknown> = {}
): Path {
  ensureBuiltins()
  const fn = decorationRegistry.get(type)
  if (!fn) {
    const known = registeredDecorations().map((n) => `"${n}"`).join(', ')
    throw new JikzError('unknown-name', `Unknown decoration: "${type}" (known: ${known}).`)
  }
  return around(toPath(guide), (p) => fn(p, options))
}
