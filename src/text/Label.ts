/**
 * The one label vocabulary.
 *
 * TikZ has a single `node[...]{text}` that hangs off a node
 * (`label=`), rides a path (`node[midway]`), or sits at a point. jikz
 * uses one {@link Label} type in every one of those places — node
 * `labels`, edge `labels`, the draw verbs' `label`/`labels`, the pen's
 * `.label()` — and one {@link TextStyle} wherever text is styled:
 * a label's `style`, a node's `textStyle`, `pic.text()`'s `style`, and
 * `every.text`.
 */
import type { AnchorSpec } from '../core/Anchor'
import type { RenderStyle, StyleSpec } from '../render/StyleMapper'

/** How a piece of text is set. TikZ: `text=`, `font=`. */
export interface TextStyle {
  /** Text colour. Absent, text follows the pen (the enclosing stroke). */
  fill?: string
  /** Font size, px. */
  fontSize?: number
  fontFamily?: string
  fontWeight?: 'normal' | 'bold' | number
  /** TikZ `font=\itshape`. */
  fontStyle?: 'normal' | 'italic'
}

/**
 * A label: text placed relative to something — a node's border, a
 * point on a path, or a reference point.
 *
 * `distance` is always the gap between the reference and the text's own
 * box. What the reference is, and which way the label goes from it:
 *
 * - **Beside** a node, a shape or the pen: `at` is the direction — a
 *   compass name, alias or angle (TikZ `label=<angle>:<text>`).
 * - **Riding** a line, with `pos`: the reference is the line there, and
 *   the label goes to the left of the way it travels (TikZ
 *   `node[pos=…, auto]`) or, with `swap`, to the right. An `at` places
 *   it in that direction from the point instead (TikZ `node[midway,
 *   above]`), and `at: 'center'` on it. An edge's label always rides;
 *   `pos` defaults to 0.5.
 */
export interface Label {
  /** Label text. `$...$` routes through the math renderer. */
  text: string
  /** The whole text is a formula: `{ text: '\\alpha', math: true }` is `'$\\alpha$'`. */
  math?: boolean
  /** Direction from the reference. Default: `'north'`, or beside the line for a label with `pos`. */
  at?: AnchorSpec
  /** Gap between the reference and the text's box, px. Default 4. */
  distance?: number
  /**
   * Which frame `at` is read in on a rotated node: `'local'` (default)
   * follows the node's rotation, `'screen'` is screen-absolute.
   */
  frame?: 'local' | 'screen'
  /** Ride the line this far along it — see {@link PathPosition}. */
  pos?: PathPosition
  /** Go to the right of the line instead of the left — TikZ `swap`, `'`. */
  swap?: boolean
  /** This label's text style. */
  style?: TextStyle
  /**
   * Riding placement: rotate the text along the path's tangent (TikZ
   * `sloped`), flipped where needed so it never reads upside down.
   */
  sloped?: boolean
}

/**
 * A place on a path: a fraction of its length, so 0.5 is half way
 * along whatever its shape, or `{ t }`, TikZ's `pos=t` — the curve's own
 * parameter, which is not distance, and 0.5 on a `-|` is its corner.
 */
export type PathPosition = number | { t: number }

/**
 * A pin — TikZ `pin=<angle>:<text>`: a {@link Label} placed like a
 * label (default gap 12 px, TikZ `pin distance`) plus a thin line from
 * the node's border to the text (TikZ `pin edge`, default `help lines`).
 */
export interface Pin extends Label {
  /** Style of the connecting line; merged over the default thin grey. */
  edge?: StyleSpec
}

/** Default gap between a node's border and a pin's text, px. */
export const DEFAULT_PIN_DISTANCE = 12

/** TikZ `every pin edge` — `help lines`. */
export const DEFAULT_PIN_EDGE_STYLE: Readonly<Partial<RenderStyle>> = Object.freeze({
  stroke: '#9ca3af',
  strokeWidth: 0.6,
})

/** The angle text should be rotated by to lie along `tangent`, kept readable. */
export function readableAngle(tangent: number): number {
  let a = ((tangent % 360) + 360) % 360
  if (a > 90 && a < 270) a -= 180
  if (a >= 270) a -= 360
  return a
}

/** A label, or just its text. */
export type LabelSpec = string | Label

/** `text` as a label writes a formula, if that is what it is. */
export function mathText(text: string, math: boolean | undefined): string {
  return math && !/^\$.*\$$/s.test(text) ? `$${text}$` : text
}

/** Normalise a {@link LabelSpec}: a formula has its `$`s. */
export function toLabel(spec: LabelSpec): Label {
  if (typeof spec === 'string') return { text: spec }
  const { math, ...label } = spec
  return math ? { ...label, text: mathText(spec.text, math) } : spec
}

/** Collect the `label` shorthand and the `labels` list into one array. */
export function labelList(
  label: LabelSpec | undefined,
  labels: readonly Label[] | undefined
): Label[] {
  const out: Label[] = []
  if (label !== undefined && label !== '') out.push(toLabel(label))
  if (labels) out.push(...labels.map(toLabel))
  return out
}
