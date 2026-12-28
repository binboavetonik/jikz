/**
 * A label as it is laid out: lines of text and math runs. Node sizing
 * and the renderer both start from here, so a label is measured as the
 * lines it is painted as.
 */
import {
  formulaGlyphs,
  labelBody,
  resolveMathRenderer,
  runsBody,
  splitLabelRuns,
  type LabelRun,
  type MathRenderer,
} from '../render/MathRenderer'
import type { TextStyle } from './Label'
import { DEFAULT_FONT_SIZE, measureText, type TextMeasureOptions, type TextMetrics } from './measureText'
import { fillLines, fillWidths, wrapText } from './wrapText'

const SPACE: LabelRun = { kind: 'text', text: ' ' }

/** The measurer's font options for a text style. */
export function measureFont(style: TextStyle | undefined): TextMeasureOptions {
  return {
    fontSize: style?.fontSize,
    fontFamily: style?.fontFamily,
    fontWeight: style?.fontWeight === undefined ? undefined : String(style.fontWeight),
  }
}

/**
 * The size at which Times letters are as wide as KaTeX's, em: KaTeX
 * sets a formula at 1.21 times the label's font size, in wider letters.
 */
const FORMULA_EM = 1.4

/**
 * The size `math` sets a formula at — measured, or failing that estimated
 * from its letters. TeX that `math` throws on is painted as it is written.
 */
export function formulaSize(
  run: Extract<LabelRun, { kind: 'math' }>,
  fontSize: number,
  math: MathRenderer
): { width: number; height?: number; depth?: number } {
  let size
  try {
    size = math.measure?.(run.tex, { displayMode: run.displayMode, fontSize })
  } catch {
    return { width: measureText(run.tex, { fontSize, fontFamily: 'serif' }).width }
  }
  return size ?? {
    width: measureText(formulaGlyphs(run.tex), { fontSize: fontSize * FORMULA_EM, fontFamily: 'serif' }).width,
  }
}

/**
 * The box a label takes up, px: {@link measureText} for text that may
 * hold `$…$` formulas, line breaks and all. Formulas count at the size
 * the math renderer sets them — `math`, else the page's default — and as
 * their TeX source when there is none, since that is what gets painted.
 * For an extension that lays out text of its own, as a chart does its
 * tick labels.
 */
export function measureLabel(
  text: string,
  options: TextMeasureOptions = {},
  math?: MathRenderer
): TextMetrics {
  const renderer = resolveMathRenderer(math)
  return (renderer && measureLines(labelLines(text), options, renderer)) ?? measureText(labelBody(text), options)
}

/** The box of lines laid out already, or undefined when there is no formula in them. */
export function measureLines(
  lines: readonly (readonly LabelRun[])[],
  options: TextMeasureOptions,
  renderer: MathRenderer
): TextMetrics | undefined {
  if (!lines.some((line) => line.some((run) => run.kind === 'math'))) return undefined
  let width = 0
  let height = 0
  for (const line of lines) {
    let tall = measureText('', options).height
    for (const run of line) {
      if (run.kind === 'math') tall = Math.max(tall, runSize(run, options, renderer).height ?? 0)
    }
    width = Math.max(width, runsWidth(line, options, renderer))
    height += tall
  }
  return { width, height }
}

const runSize = (run: LabelRun, font: TextMeasureOptions, math: MathRenderer): { width: number; height?: number } =>
  run.kind === 'text' ? measureText(run.text, font) : formulaSize(run, font.fontSize ?? DEFAULT_FONT_SIZE, math)

const runsWidth = (runs: readonly LabelRun[], font: TextMeasureOptions, math: MathRenderer): number =>
  runs.reduce((sum, run) => sum + runSize(run, font, math).width, 0)

/**
 * Break a label into lines at `\n`, and at spaces to fit `maxWidth`
 * when one is given. A formula is never broken, and stays with text it
 * touches: `CuSO$_4$` is one word. A label that is one formula is one
 * line however its TeX is written. `math` says how wide the formulas are.
 */
export function labelLines(
  text: string,
  font: TextMeasureOptions = {},
  maxWidth?: number,
  math?: MathRenderer
): LabelRun[][] {
  const runs = splitLabelRuns(text)
  if (runs.length === 1) {
    const only = runs[0]!
    if (only.kind === 'math') return [runs]
    const lines = maxWidth === undefined ? only.text.split('\n') : wrapText(only.text, maxWidth, font)
    return lines.map((line) => [{ kind: 'text', text: line }])
  }
  const lines: LabelRun[][] = [[]]
  for (const run of runs) {
    if (run.kind === 'math') {
      lines[lines.length - 1]!.push(run)
      continue
    }
    run.text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([])
      if (part) lines[lines.length - 1]!.push({ kind: 'text', text: part })
    })
  }
  return maxWidth === undefined ? lines : lines.flatMap((line) => wrapRuns(line, maxWidth, font, math))
}

function wrapRuns(line: readonly LabelRun[], maxWidth: number, font: TextMeasureOptions, math?: MathRenderer): LabelRun[][] {
  const words: LabelRun[][] = []
  let touching = false
  const add = (run: LabelRun): void => {
    if (touching) words[words.length - 1]!.push(run)
    else words.push([run])
    touching = true
  }
  for (const run of line) {
    if (run.kind === 'math') {
      add(run)
      continue
    }
    for (const part of run.text.split(/(\s+)/)) {
      if (part === '') continue
      if (/^\s/.test(part)) touching = false
      else add({ kind: 'text', text: part })
    }
  }
  const space = measureText(' ', font).width
  const counts = math
    ? fillWidths(words.map((word) => runsWidth(word, font, math)), maxWidth, space)
    : fillLines(words.map(runsBody), maxWidth, font)
  let from = 0
  return counts.map((count) => {
    const out: LabelRun[] = []
    words.slice(from, from + count).forEach((word, i) => {
      for (const run of i > 0 ? [SPACE, ...word] : word) {
        const last = out[out.length - 1]
        if (run.kind === 'text' && last?.kind === 'text') {
          out[out.length - 1] = { kind: 'text', text: last.text + run.text }
        } else {
          out.push(run)
        }
      }
    })
    from += count
    return out
  })
}
