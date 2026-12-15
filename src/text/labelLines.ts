/**
 * A label as it is laid out: lines of text and math runs. Node sizing
 * and the renderer both start from here, so a label is measured as the
 * lines it is painted as.
 */
import { splitLabelRuns, runsBody, type LabelRun } from '../render/MathRenderer'
import type { TextStyle } from './Label'
import type { TextMeasureOptions } from './measureText'
import { fillLines, wrapText } from './wrapText'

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
 * Break a label into lines at `\n`, and at spaces to fit `maxWidth`
 * when one is given. A formula is never broken, and stays with text it
 * touches: `CuSO$_4$` is one word. A label that is one formula is one
 * line however its TeX is written.
 */
export function labelLines(text: string, font: TextMeasureOptions = {}, maxWidth?: number): LabelRun[][] {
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
  return maxWidth === undefined ? lines : lines.flatMap((line) => wrapRuns(line, maxWidth, font))
}

function wrapRuns(line: readonly LabelRun[], maxWidth: number, font: TextMeasureOptions): LabelRun[][] {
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
  let from = 0
  return fillLines(words.map(runsBody), maxWidth, font).map((count) => {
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
