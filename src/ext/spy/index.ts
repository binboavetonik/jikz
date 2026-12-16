/**
 * Magnifying-glass insets — jikz's analogue of TikZ's `spy` library.
 *
 * `\spy [circle, magnification=3, size=2cm] on (p) in node at (q);`
 * shows everything drawn so far around `p`, magnified, inside a lens
 * at `q`. The mechanism here is the picture's own item list: the
 * items already in the picture are replayed into a scope that is
 * clipped to the lens and transformed to scale about `p` onto `q`.
 * Two outlines and a connecting line follow TikZ's `spy using
 * outlines` and `connect spies`.
 *
 * ```ts
 * import { spy } from '@ozan.e/jikz/spy'
 *
 * // … draw the picture …
 * spy(pic, { on: point(120, 80), in: point(300, 60), magnification: 3, size: 80 })
 * ```
 *
 * Call it after the content it should magnify: it copies what is in
 * the picture at that moment, as TikZ's spy scope replays what was
 * drawn inside it. To magnify only a part, draw that in a scope and
 * spy on the scope: `pic.scope({}, (s) => { …; spy(s, …) })`.
 *
 * Other lenses and their outlines are not copied, in whatever order the
 * spies come, and neither are the `id`s of what is: an id may be in a
 * document only once.
 */
import { point } from '../../core/Point'
import type { PointLike } from '../../core/types'
import { Transform } from '../../core/Transform'
import { Circle } from '../../geometry/Circle'
import { Rectangle } from '../../geometry/Rectangle'
import { Line } from '../../geometry/Line'
import type { ShapeSet } from '../../geometry/ShapeKind'
import type { ItemContainer, PictureItem, Scope } from '../../picture/Container'
import { screen } from '../../picture/Frame'
import type { StyleSpec } from '../../render/StyleMapper'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyScope = Scope<any>

export interface SpyOptions {
  /** The point being magnified (TikZ `on`), in the picture's frame, or a name (`'A.north'`). */
  on: PointLike | string
  /** Where the middle of the lens is (TikZ `in node at`), likewise. */
  in: PointLike | string
  /** TikZ `magnification`. Default 3. */
  magnification?: number
  /** Lens diameter (or side), px (TikZ `size`). Default 80. */
  size?: number
  /** Lens shape (TikZ `circle` / `rectangle`). Default `'circle'`. */
  shape?: 'circle' | 'rectangle'
  /** Draw the line between the two outlines (TikZ `connect spies`). Default true. */
  connect?: boolean
  /** Style of the outline around the magnified region (TikZ `every spy on node`, `very thin, draw`). */
  onStyle?: StyleSpec
  /** Style of the lens outline (TikZ `every spy in node`, `thick, draw`). */
  inStyle?: StyleSpec
  /** Style of the connecting line (TikZ `thin`). */
  connectionStyle?: StyleSpec
}

/** TikZ `every spy on node`: `very thin, draw`. */
export const SPY_ON_STYLE: Readonly<StyleSpec> = Object.freeze({ stroke: '#000000', strokeWidth: 0.5 })
/** TikZ `every spy in node`: `thick, draw`. */
export const SPY_IN_STYLE: Readonly<StyleSpec> = Object.freeze({ stroke: '#000000', strokeWidth: 2 })
/** TikZ `spy connection path`: `thin`. */
export const SPY_CONNECTION_STYLE: Readonly<StyleSpec> = Object.freeze({ stroke: '#000000', strokeWidth: 1 })

/** What spies have drawn, which is not for other spies to magnify. */
const drawn = new WeakSet<PictureItem>()

/** An item as it is now, with no `id` on it or on anything in it; none of a spy's. */
function copyOf(item: PictureItem): PictureItem[] {
  if (drawn.has(item)) return []
  if (item.kind === 'pen') return item.pen.items().flatMap(copyOf)
  if (item.kind === 'scope') return [{ ...item, scope: copyOfScope(item.scope) }]
  const copy = { ...item, options: { ...item.options, id: undefined } } as Exclude<typeof item, { kind: 'pen' | 'scope' }>
  if (copy.kind === 'bare' && copy.inside) return [{ ...copy, inside: copyOfScope(copy.inside) }]
  return [copy]
}

function copyOfScope<T extends AnyScope>(scope: T): T {
  return Object.create(scope, {
    items: { value: scope.items.flatMap(copyOf) },
    groupOptions: { value: { ...scope.groupOptions, id: undefined } },
  }) as T
}

/**
 * Magnify the picture around `on` into a lens at `in`. Everything in
 * `pic` at the moment of the call is replayed, clipped and scaled, but
 * for what other spies have drawn.
 */
export function spy<S extends ShapeSet>(pic: ItemContainer<S>, options: SpyOptions): void {
  const m = options.magnification ?? 3
  const size = options.size ?? 80
  const p = pic.point(options.on)
  const q = pic.point(options.in)
  const lens = options.shape === 'rectangle' ? new Rectangle(q.x - size / 2, q.y - size / 2, size, size) : new Circle(q, size / 2)
  const region =
    options.shape === 'rectangle'
      ? new Rectangle(p.x - size / (2 * m), p.y - size / (2 * m), size / m, size / m)
      : new Circle(p, size / (2 * m))

  const content = pic.items.flatMap(copyOf)

  // The lens: the same items, scaled about `on` onto `in`. A scope's
  // clip is in the scope's own coordinates (SVG applies a transformed
  // group's clip-path inside its transform), so the clip is the small
  // region around `on` — the transform carries it onto the lens.
  const [from, to] = [pic.frame.unmap(p), pic.frame.unmap(q)]
  pic.scope(
    { clip: screen(region), canvas: Transform.translation(to.x, to.y).scale(m).translate(-from.x, -from.y) },
    (inside) => {
      inside.include(content)
    }
  )
  drawn.add(pic.items[pic.items.length - 1]!)

  // Outlines and connection, in screen space (bypassing the frame).
  const outlines: PictureItem[] = [
    { kind: 'bare', obj: region, mode: 'draw', options: { style: options.onStyle ?? SPY_ON_STYLE } },
    { kind: 'bare', obj: lens, mode: 'draw', options: { style: options.inStyle ?? SPY_IN_STYLE } },
  ]
  if (options.connect !== false && !p.equals(q)) {
    outlines.unshift({
      kind: 'bare',
      obj: new Line(region.anchor(p.angleTo(q)), lens.anchor(q.angleTo(p))),
      mode: 'draw',
      options: { style: options.connectionStyle ?? SPY_CONNECTION_STYLE },
    })
  }
  for (const item of outlines) drawn.add(item)
  pic.include(outlines)
}

export { point }
