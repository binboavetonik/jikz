/**
 * How styles reach an item — TikZ's option scoping.
 *
 * Two kinds of statement meet in the cascade. The item itself (its verb,
 * the `every` defaults for its kind, its own `style`) decides WHETHER it
 * is stroked and filled. A scope's `style` only says in WHICH colour:
 * `scope({ style: { fill: 'red' } })` makes every `fill` red and leaves
 * every `draw` unfilled, as `\begin{scope}[fill=red]` does. Everything
 * else — widths, dashes, opacity — simply cascades.
 */
import type { StyleSpec, RenderStyle } from '../render/StyleMapper'
import type { TextStyle } from '../text/Label'

/**
 * Kind-scoped defaults — TikZ's `every node`, `every edge`, `every
 * path` and `every label`. At each level they sit above the scope's
 * `style`, and a scope further in beats both: `every: { edge: dashed }`
 * dashes every edge, an inner scope's `style` may change it, and an
 * edge's own `style` always wins.
 */
export interface EveryOptions {
  /** Applied to every node's shape. */
  node?: StyleSpec
  /** Applied to every edge. */
  edge?: StyleSpec
  /** Applied to every bare shape and pen statement. */
  path?: StyleSpec
  /** Applied to every label, node text and bare text. */
  text?: TextStyle
}

/** Style objects, weakest first, names resolved. */
export type StyleChain = readonly Partial<RenderStyle>[]

/** What one picture or scope adds to the cascade, names resolved. */
export interface StyleLevel {
  /** The scope's `style`. */
  readonly style: StyleChain
  /** Its `every` defaults; they beat `style` at the same level. */
  readonly every: {
    readonly node?: StyleChain
    readonly edge?: StyleChain
    readonly path?: StyleChain
    readonly text?: TextStyle
  }
}

type Channel = 'stroke' | 'fill'

const BLACK = '#000000'

/** Take a gradient or pattern out of a style. */
function dry(style: Partial<RenderStyle>): void {
  delete style.gradient
  delete style.fillPattern
}

/** What TikZ's `double`, shadows and fadings are: a one-off, not a state. */
const ONE_OFF = ['doubleLine', 'dropShadow', 'fading'] as const

/** The paint of one item, built up from the weakest statement to the strongest. */
export class Paint {
  private style: Partial<RenderStyle> = {}
  /** The colour each channel is in, painted or not. */
  private ink: Partial<Record<Channel, string>> = {}
  /** Whether the item paints it; undefined where nobody has said. */
  private readonly on: Record<Channel, boolean | undefined>
  /** Set once the item itself asks for a gradient or a pattern. */
  private washed = false

  /** `base`: what the verb paints. A node or an edge, `{}`, is stroked. */
  constructor(private readonly base: Pick<RenderStyle, Channel> = {}) {
    this.on = {
      stroke: base.stroke !== 'none',
      fill: base.fill === undefined ? undefined : base.fill !== 'none',
    }
  }

  /** Styles from around the item: colours, but no say in what is painted. */
  under(styles: StyleChain | undefined): this {
    return this.add(styles, false)
  }

  /** Styles said of the item itself. */
  say(styles: StyleChain | undefined): this {
    return this.add(styles, true)
  }

  /** Everything the levels around an item of this kind add to it. */
  within(levels: readonly StyleLevel[], kind: 'node' | 'edge' | 'path'): this {
    for (const level of levels) this.under(level.style).say(level.every[kind])
    return this
  }

  private add(styles: StyleChain = [], own: boolean): this {
    for (const entry of styles) {
      const { stroke, fill, ...rest } = entry
      const wash = Boolean(rest.gradient || rest.fillPattern)
      // A colour replaces a gradient that came with a scope.
      if (fill !== undefined && fill !== 'none' && fill !== 'inherit' && !wash && !this.washed) dry(this.style)
      // Later wins between the two spellings of a dash, too.
      if (rest.dash !== undefined && rest.strokeDasharray === undefined) delete this.style.strokeDasharray
      Object.assign(this.style, rest)
      this.colour('stroke', stroke, own)
      this.colour('fill', fill, own)
      if (own && wash) this.washed = true
    }
    return this
  }

  private colour(channel: Channel, value: string | undefined, own: boolean): void {
    if (value === undefined) return
    if (own) this.on[channel] = value !== 'none'
    if (value !== 'inherit' && !(own && value === 'none')) this.ink[channel] = value
  }

  /** The style to paint with: only what was said, over the verb's baseline. */
  get result(): Partial<RenderStyle> {
    const out = { ...this.style }
    if (!this.on.fill && !this.washed) dry(out)
    if (this.on.stroke) {
      const stroke = this.ink.stroke ?? (this.base.stroke === 'none' ? BLACK : this.base.stroke)
      if (stroke !== undefined) out.stroke = stroke
    } else out.stroke = 'none'
    if (this.on.fill) out.fill = this.ink.fill ?? BLACK
    else if (this.on.fill === false) out.fill = 'none'
    return out
  }

  /**
   * The paint a postaction starts from: the item's pen — colours,
   * widths, dashes, opacity — with nothing painted yet, as TikZ resets
   * its modes inside the path's own options. Shadows, fadings and
   * double lines are not repeated.
   */
  again(): Paint {
    const next = new Paint({ stroke: 'none', fill: 'none' })
    next.style = { ...this.style }
    for (const key of ONE_OFF) delete next.style[key]
    next.ink = { ...this.ink }
    return next
  }
}

/** `every.text` merged outermost first. */
export function everyText(levels: readonly StyleLevel[]): TextStyle | undefined {
  let merged: TextStyle | undefined
  for (const { every } of levels) if (every.text) merged = { ...merged, ...every.text }
  return merged
}
