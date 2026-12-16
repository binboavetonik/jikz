/**
 * Lengths. jikz coordinates are pixels; TikZ writes `2cm`, `10pt`,
 * `3mm`. These convert at 96 px per inch, the CSS reference pixel —
 * so `cm(1)` is what a browser shows as one centimetre.
 *
 * `pt` is TeX's point (1/72.27 in), which is what a TikZ source means
 * by `pt`; `bp` is the PostScript/CSS "big point" (1/72 in).
 *
 * `em` and `ex` go with the font size: of the node, where a shape is
 * sized by them, and else {@link DEFAULT_FONT_SIZE}.
 */
import { JikzError } from './errors'

export const PX_PER_INCH: number = 96
export const PX_PER_CM = PX_PER_INCH / 2.54
export const PX_PER_MM = PX_PER_CM / 10
export const PX_PER_PT = PX_PER_INCH / 72.27
export const PX_PER_BP = PX_PER_INCH / 72

/** Font size of any text that does not name one, px: TikZ's 10pt, near enough. */
export const DEFAULT_FONT_SIZE = 14
/** Of TeX's own font, so that what TikZ measures in `ex` keeps its proportions. */
const EX_PER_EM = 0.430554

/** Centimetres to px. */
export const cm = (v: number): number => v * PX_PER_CM
/** Millimetres to px. */
export const mm = (v: number): number => v * PX_PER_MM
/** Inches to px. */
export const inch = (v: number): number => v * PX_PER_INCH
/** TeX points to px. */
export const pt = (v: number): number => v * PX_PER_PT
/** Big points (1/72 in) to px. */
export const bp = (v: number): number => v * PX_PER_BP
/** Font sizes to px. */
export const em = (v: number, fontSize: number = DEFAULT_FONT_SIZE): number => v * fontSize
/** Heights of an x (0.43 em, as in TeX's own font) to px. */
export const ex = (v: number, fontSize: number = DEFAULT_FONT_SIZE): number => v * EX_PER_EM * fontSize

const UNITS: Record<string, number> = {
  cm: PX_PER_CM,
  mm: PX_PER_MM,
  in: PX_PER_INCH,
  pt: PX_PER_PT,
  bp: PX_PER_BP,
  px: 1,
}

/**
 * A TikZ length to px: `'2cm'`, `'10pt'`, `'3mm'`, `'1in'`, `'12px'`,
 * `'2.5em'`, `'3ex'`, or a bare number (already px). `fontSize` is what
 * `em` and `ex` go by. Whitespace between number and unit is fine; an
 * unknown unit throws.
 */
export function length(spec: string | number, fontSize: number = DEFAULT_FONT_SIZE): number {
  if (typeof spec === 'number') return spec
  const m = spec.trim().match(/^(-?\d*\.?\d+)\s*([a-z]*)$/i)
  if (!m) {
    throw new JikzError('invalid-argument', `length: cannot parse "${spec}" (expected e.g. "2cm", "10pt", "3mm").`)
  }
  const unit = (m[2] ?? '').toLowerCase()
  const units: Record<string, number> = { ...UNITS, em: fontSize, ex: ex(1, fontSize) }
  const factor = unit === '' ? 1 : units[unit]
  if (factor === undefined) {
    throw new JikzError(
      'invalid-argument',
      `length: unknown unit "${m[2]}" in "${spec}" (known: ${Object.keys(units).join(', ')}).`
    )
  }
  return parseFloat(m[1]!) * factor
}
