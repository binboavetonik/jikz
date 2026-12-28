/**
 * The size of a KaTeX formula, without a browser: KaTeX lays a formula
 * out as a tree of boxes before it writes any HTML, with the width of
 * every glyph and the height of every box in it. What is left to do
 * here is to add the widths up, as its stylesheet would.
 */

import { LINE_HEIGHT } from '../text/measureText'

/** What this reads of a node of KaTeX's tree; every part may be missing. */
interface Box {
  text?: string
  width?: number
  height?: number
  depth?: number
  italic?: number
  classes?: string[]
  style?: Record<string, string | undefined>
  children?: Box[]
}

/** KaTeX's font sizes `size1` … `size11`, em. */
const SIZES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.44, 1.728, 2.074, 2.488]
/** `.katex { font-size: 1.21em }` */
const FONT_SIZE = 1.21
/** The line KaTeX's font makes about its baseline, whatever is on it, em. */
const LINE = { above: 0.909, below: 0.349 }

/** Boxes that take no room, whatever is in them: an accent lies over its letter. */
const NO_WIDTH = /^(thinbox|[clr]lap|accent-body|katex-mathml|tag)$/
/** Padding and margins that are in the stylesheet, not in the tree: both sides together, em. */
const EXTRA: Record<string, number> = { nulldelimiter: 0.12, 'x-arrow-pad': 1, boxpad: 0.6, root: -0.27778 }

/** The command for a glyph's font; upright when it has none of these. */
const FONTS: [RegExp, string][] = [
  [/^mathnormal$/, 'mathnormal'],
  [/^(mathbf|textbf|boldsymbol)$/, 'mathbf'],
  [/^(mathit|textit)$/, 'mathit'],
  [/^(mathsf|textsf)$/, 'mathsf'],
  [/^(mathtt|texttt)$/, 'mathtt'],
]

const em = (length: string | undefined): number => (length?.endsWith('em') ? Number.parseFloat(length) : 0)

export interface FormulaSize {
  width: number
  height: number
  depth: number
}

/**
 * The size of the formula whose tree is `layout(tex)`, em of the text
 * round it, or undefined when that is no tree this can read.
 */
export function katexSize(tex: string, layout: (tex: string) => unknown): FormulaSize | undefined {
  /** KaTeX sets `coker` as one glyph, with the width of its `c`. */
  const letter = (char: string, classes: readonly string[]): number => {
    const font = FONTS.find(([name]) => classes.some((c) => name.test(c)))?.[1] ?? 'mathrm'
    const code = char.codePointAt(0)!.toString(16).toUpperCase()
    return glyph(layout(`\\${font}{\\char"${code}}`) as Box)?.width ?? 0.5
  }

  const width = (box: Box): number => {
    const { classes = [], style = {}, children = [] } = box
    const size = (name: RegExp) => SIZES[Number(classes.map((c) => name.exec(c)?.[1]).find(Boolean)) - 1]
    const [from, to] = [size(/^reset-size(\d+)$/), size(/^size(\d+)$/)]
    const scale = from && to ? to / from : 1
    const outside = em(style.marginLeft) + em(style.marginRight) + em(style.paddingLeft) + em(style.paddingRight)
    if (box.text !== undefined) {
      const chars = [...box.text]
      const letters = chars.length > 1 ? chars.reduce((sum, c) => sum + letter(c, classes), 0) : (box.width ?? 0)
      return (box.text === '\u200b' ? 0 : letters + (box.italic ?? 0)) * scale + outside
    }
    if (classes.some((c) => NO_WIDTH.test(c))) return outside
    const widths = children.map(width)
    let inner = classes.includes('vlist') || classes.includes('vlist-t') ? Math.max(0, ...widths) : widths.reduce((a, b) => a + b, 0)
    if (style.width) inner = em(style.width)
    inner += em(style.borderRightWidth) // a \rule
    inner = Math.max(inner, em(style.minWidth)) // an arrow, a root sign
    return (inner + classes.reduce((sum, c) => sum + (EXTRA[c] ?? 0), 0)) * scale + outside
  }

  const root = layout(tex) as Box | undefined
  if (!root?.children || root.height === undefined || root.depth === undefined) return undefined
  // A browser centres the line, whose empty parts take no room here: the
  // box has the same middle, and is as high as a line of text at least.
  const middle = (Math.max(root.height, LINE.above) - Math.max(root.depth, LINE.below)) / 2
  const half = Math.max(LINE_HEIGHT / FONT_SIZE / 2, root.height - middle, root.depth + middle)
  const size = {
    width: width(root) * FONT_SIZE,
    height: 2 * half * FONT_SIZE,
    depth: (half - middle) * FONT_SIZE,
  }
  return Object.values(size).every(Number.isFinite) ? size : undefined
}

/** The one glyph of a tree that has one. */
function glyph(box: Box | undefined): Box | undefined {
  if (!box || box.classes?.includes('katex-mathml')) return undefined
  if (box.text !== undefined && box.text !== '\u200b') return box
  for (const child of box.children ?? []) {
    const found = glyph(child)
    if (found) return found
  }
  return undefined
}
