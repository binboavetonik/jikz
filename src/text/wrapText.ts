/**
 * Greedy word wrap for node text — TikZ `text width`. Each `\n`
 * paragraph is filled word by word up to `maxWidth`; a word wider
 * than the box gets a line of its own rather than being split.
 */
import { measureText, type TextMeasureOptions } from './measureText'

export function wrapText(text: string, maxWidth: number, font: TextMeasureOptions = {}): string[] {
  const out: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter((w) => w.length > 0)
    let from = 0
    for (const count of fillLines(words, maxWidth, font)) {
      out.push(words.slice(from, from + count).join(' '))
      from += count
    }
  }
  return out
}

/** How many of `words` go on each line; one empty line when there are none. */
export function fillLines(words: readonly string[], maxWidth: number, font: TextMeasureOptions): number[] {
  const counts: number[] = []
  let line = ''
  let count = 0
  for (const word of words) {
    const candidate = count > 0 ? `${line} ${word}` : word
    if (count > 0 && measureText(candidate, font).width > maxWidth) {
      counts.push(count)
      line = word
      count = 1
    } else {
      line = candidate
      count++
    }
  }
  counts.push(count)
  return counts
}

/** {@link fillLines} for words whose widths are known, `space` px between them. */
export function fillWidths(widths: readonly number[], maxWidth: number, space: number): number[] {
  const counts: number[] = []
  let line = 0
  let count = 0
  for (const width of widths) {
    if (count > 0 && line + space + width > maxWidth) {
      counts.push(count)
      line = width
      count = 1
    } else {
      line += (count > 0 ? space : 0) + width
      count++
    }
  }
  counts.push(count)
  return counts
}
