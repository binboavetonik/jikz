import { katexSize, type FormulaSize } from './katexSize'

/**
 * Pluggable math (LaTeX) rendering for labels and node text.
 *
 * A math renderer is always **injected** — jikz never reads a global
 * `katex` or `MathJax`, so a page that merely loads one of them from a
 * `<script>` tag gets the plain-text fallback until it says so:
 *
 * ```ts
 * import katex from 'katex'
 * import { picture, katexAdapter, setDefaultMathRenderer } from '@ozan.e/jikz'
 *
 * picture({ mathRenderer: katexAdapter(katex) })     // this picture
 * setDefaultMathRenderer(katexAdapter(katex))        // every picture on the page
 * ```
 *
 * {@link katexAdapter} (HTML in a `foreignObject`, for live pages) and
 * {@link mathjaxAdapter} (SVG glyph paths, for anything an SVG goes)
 * are the two shipped adapters.
 */
export interface MathRendererOptions {
  /** Display mode (centered, larger) */
  displayMode?: boolean
  /** Throw on parse error instead of rendering an error message */
  throwOnError?: boolean
  /** Color for parse errors */
  errorColor?: string
  /** Macro definitions */
  macros?: Record<string, string>
}

/**
 * How a renderer's markup gets carried into the SVG tree.
 *
 * SVG offers exactly two ways to hold foreign content, which is why
 * this has two values rather than an arbitrary set: a `foreignObject`
 * for HTML, or native SVG elements inlined directly.
 *
 * - `'html'` (the default) goes in a `foreignObject`. Right for KaTeX,
 *   whose output is HTML and CSS — but a `foreignObject` needs that
 *   CSS and its web fonts, so it renders only in a live document, not
 *   in a standalone `.svg` opened through an `<img>` tag.
 * - `'svg'` is inlined as-is. Right for MathJax's SVG output, which is
 *   glyph *paths*: no stylesheet, no fonts, nothing external, so it
 *   renders anywhere an SVG renders.
 */
export type MathOutput = 'html' | 'svg'

/**
 * Anything that can turn a TeX string into markup.
 *
 * Structural, with every member beyond `renderToString` optional, so
 * your own adapter is a plain object — see {@link katexAdapter} and
 * {@link mathjaxAdapter} for the two shipped ones, which get no
 * privileged access and are written against this same interface.
 */
export interface MathRenderer {
  renderToString(tex: string, options?: MathRendererOptions): string
  /**
   * What {@link renderToString} produces. Defaults to `'html'`, so an
   * adapter written before this existed keeps working unchanged.
   *
   * A value this version of jikz does not recognise is treated as
   * `'html'` rather than throwing, so a newer adapter degrades on an
   * older jikz instead of breaking it.
   */
  readonly output?: MathOutput
  /**
   * Measured size of the rendered formula in px. Optional; return
   * undefined when it cannot be told, and callers fall back to
   * estimates. Nodes are sized by it, and labels placed: it makes
   * their `distance` exact.
   *
   * `depth` is how far the box reaches below the formula's baseline,
   * px (negative when it ends above it). With it, a formula among text
   * — the `_4` of `CuSO$_4$` — sits on the text's baseline; without it,
   * the box is centred on the line.
   */
  measure?(
    tex: string,
    options?: MathRendererOptions & { fontSize?: number }
  ): { width: number; height: number; depth?: number } | undefined
}

/**
 * Structural type for a KaTeX instance (matches `katex.renderToString`).
 */
export interface KaTeXLike {
  renderToString(tex: string, options?: MathRendererOptions): string
  /**
   * KaTeX's layout, before it is HTML: what {@link katexAdapter} takes
   * the size of a formula from. KaTeX exports it without documenting
   * it, so it may be missing.
   */
  __renderToDomTree?(tex: string, options?: MathRendererOptions): unknown
}

/**
 * Wrap a KaTeX instance as a {@link MathRenderer}.
 *
 * `measure` adds up the glyph widths of KaTeX's own layout, so a formula
 * has the same size on a server as in a browser, and there before the
 * fonts are loaded as after. Of an instance that does not export its
 * layout it measures the HTML, in a hidden span: that takes a browser,
 * and elsewhere it returns undefined and callers estimate.
 */
export function katexAdapter(katex: KaTeXLike): MathRenderer {
  const sizes = new Map<string, FormulaSize | undefined>()
  /** The size from KaTeX's layout, em. */
  const sizeOf = (tex: string, displayMode: boolean, macros: MathRendererOptions['macros']): FormulaSize | undefined => {
    const layout = katex.__renderToDomTree
    if (!layout) return undefined
    const key = `${displayMode ? 'D' : 'I'}:${macros ? JSON.stringify(macros) : ''}:${tex}`
    if (!sizes.has(key)) {
      if (sizes.size >= FORMULA_CACHE_LIMIT) sizes.clear()
      let size: FormulaSize | undefined
      try {
        // A copy of the macros: `\gdef` writes to them.
        size = katexSize(tex, (t) => layout(t, { displayMode, throwOnError: false, ...(macros ? { macros: { ...macros } } : {}) }))
      } catch {
        // Not a tree we can read: measured another way.
      }
      sizes.set(key, size)
    }
    return sizes.get(key)
  }
  return {
    renderToString: (tex, options) => katex.renderToString(tex, options),
    measure: (tex, options) => {
      const size = sizeOf(tex, options?.displayMode ?? false, options?.macros)
      if (size) {
        const em = options?.fontSize ?? 14
        return { width: size.width * em, height: size.height * em, depth: size.depth * em }
      }
      if (typeof document === 'undefined') return undefined
      const probe = document.createElement('span')
      probe.style.position = 'absolute'
      probe.style.visibility = 'hidden'
      probe.style.whiteSpace = 'nowrap'
      if (options?.fontSize) probe.style.fontSize = `${options.fontSize}px`
      probe.innerHTML = katex.renderToString(tex, {
        ...options,
        throwOnError: false,
      })
      document.body.appendChild(probe)
      try {
        const r = probe.getBoundingClientRect()
        return { width: r.width, height: r.height }
      } finally {
        probe.remove()
      }
    },
  }
}

/**
 * Structural type for a MathJax instance with SVG output — the browser
 * bundle's `MathJax.tex2svg`, or `mathjax-full`'s document API wrapped
 * to match. Either may hand back MathJax's own `<mjx-container>`
 * wrapper, as an element or as markup; the adapter unwraps it.
 */
export interface MathJaxLike {
  tex2svg(tex: string, options?: { display?: boolean }): { outerHTML?: string } | string
}

/**
 * MathJax sizes its SVG in `ex`; jikz places it in px. MathJax's own
 * default is 1ex = 0.5em, and a label's em is its font size.
 */
const MATHJAX_EX_TO_EM = 0.5

/** Formulas repeat (every tick, every node); convert each once. */
const FORMULA_CACHE_LIMIT = 500

/**
 * The formula's own `<svg>…</svg>` out of whatever `tex2svg` returned.
 * MathJax wraps its output in an `<mjx-container>` (with an assistive
 * MathML copy beside it in the browser): an HTML element, which is
 * nothing at all inside an SVG tree — inlined as it comes, the
 * formula renders 0×0.
 */
function mathjaxSvg(out: { outerHTML?: string } | string): string {
  const markup = typeof out === 'string' ? out : (out.outerHTML ?? '')
  const start = markup.indexOf('<svg')
  const end = markup.lastIndexOf('</svg>')
  const svg = start === -1 || end === -1 ? markup : markup.slice(start, end + '</svg>'.length)
  // MathJax's serializers are HTML's. An error message comes out as
  // `title="Misplaced &"` and `<title>Misplaced &</title>`, which is no
  // XML, and an SVG file holding it does not load: a `&` that starts no
  // reference is escaped, and so is a `<` in an attribute. A browser
  // writes a no-break space by a name XML does not have.
  return svg
    .replace(/&(?!(?:[a-z][\w.-]*|#\d+|#x[\da-f]+);)/gi, '&amp;')
    .replace(/="[^"]*"/g, (v) => v.replace(/</g, '&lt;'))
    .replace(/&nbsp;/g, '&#160;')
}

/**
 * Wrap MathJax's **SVG output** as a {@link MathRenderer}.
 *
 * The reason to reach for this over {@link katexAdapter}: MathJax's
 * SVG output is glyph paths, so it needs no stylesheet and no web
 * fonts and survives anywhere an SVG goes — a standalone `.svg`, an
 * `<img>` tag, Inkscape, a PDF converter. KaTeX cannot do this at all;
 * its outputs are HTML+CSS and MathML, and both need a live document.
 *
 * ```ts
 * import { mathjaxAdapter } from '@ozan.e/jikz'
 * picture({ shapes, mathRenderer: mathjaxAdapter(MathJax) })
 * ```
 *
 * For the live DOM, KaTeX is still the lighter, faster choice. Pick
 * per picture; the two coexist in one process.
 *
 * The adapter takes `tex2svg`'s output as it comes — the
 * `<mjx-container>` element of the browser bundle, or serialized
 * markup from `mathjax-full` — keeps the formula's own `<svg>`, lets
 * it fill the box jikz places it in, and measures that box from the
 * `ex` size MathJax gave it. Configure MathJax with
 * `svg: { fontCache: 'none' }` (or `'local'`): the default global
 * cache draws glyphs through `<use>` references into a page-level
 * sprite, which a standalone SVG does not carry.
 *
 * With TeX from your users, load MathJax's `safe` extension
 * (`SafeHandler` from `mathjax-full/js/ui/safe/SafeHandler.js`, or
 * `ui/safe` in the browser loader). Without it MathJax follows
 * `\href{javascript:…}` into a link, and `\class`, `\cssId` and
 * `\style` into markup; the adapter passes on what MathJax returns.
 * KaTeX refuses those unless its `trust` option is set.
 */
export function mathjaxAdapter(mathjax: MathJaxLike): MathRenderer {
  const cache = new Map<string, string>()
  const convert = (tex: string, display: boolean): string => {
    const key = `${display ? 'D' : 'I'}:${tex}`
    let svg = cache.get(key)
    if (svg === undefined) {
      svg = mathjaxSvg(mathjax.tex2svg(tex, { display }))
      if (cache.size >= FORMULA_CACHE_LIMIT) cache.clear()
      cache.set(key, svg)
    }
    return svg
  }
  /** The root tag's size and depth in ex, or undefined when MathJax gave none. */
  const sizeOf = (svg: string): { width: number; height: number; depth?: number } | undefined => {
    const tag = /^<svg\b[^>]*>/.exec(svg)?.[0] ?? ''
    const w = /\swidth="([\d.]+)ex"/.exec(tag)
    const h = /\sheight="([\d.]+)ex"/.exec(tag)
    if (!w || !h) return undefined
    // MathJax hangs the box below the text baseline by its depth:
    // `style="vertical-align: -0.339ex"`, or a bare `0`.
    const v = /vertical-align:\s*(-?[\d.]+)(?:ex)?\s*[;"]/.exec(tag)
    return { width: Number(w[1]), height: Number(h[1]), ...(v ? { depth: 0 - Number(v[1]) } : {}) }
  }
  return {
    output: 'svg',
    renderToString: (tex, options) =>
      // Let the formula fill the box jikz sized from `measure`; its
      // own viewBox keeps the aspect, so nothing distorts.
      convert(tex, options?.displayMode ?? false).replace(/^<svg\b[^>]*>/, (tag) =>
        tag.replace(/\swidth="[^"]*"/, ' width="100%"').replace(/\sheight="[^"]*"/, ' height="100%"')
      ),
    measure: (tex, options) => {
      const ex = sizeOf(convert(tex, options?.displayMode ?? false))
      if (!ex) return undefined
      // One factor for both axes, so the aspect ratio survives.
      const px = (options?.fontSize ?? 14) * MATHJAX_EX_TO_EM
      return {
        width: ex.width * px,
        height: ex.height * px,
        ...(ex.depth !== undefined ? { depth: ex.depth * px } : {}),
      }
    },
  }
}

/**
 * Whether a label has math in it: a formula between `$`s. A bare
 * `\frac` is text, and so is a `$` that opens no formula (see
 * {@link splitLabelRuns}).
 */
export function isLaTeX(text: string): boolean {
  return splitLabelRuns(text).some((r) => r.kind === 'math')
}

/**
 * Extract TeX content from delimiters: `$$...$$` (display mode),
 * `$...$` (inline), or raw TeX with no delimiters.
 */
export function extractLaTeX(text: string): { tex: string; displayMode: boolean } {
  // Display mode: $$...$$
  const displayMatch = text.match(/^\$\$(.*)\$\$$/s)
  if (displayMatch) {
    return { tex: displayMatch[1]!, displayMode: true }
  }

  // Inline mode: $...$
  const inlineMatch = text.match(/^\$(.*)\$$/s)
  if (inlineMatch) {
    return { tex: inlineMatch[1]!, displayMode: false }
  }

  // Raw LaTeX (no delimiters)
  return { tex: text, displayMode: false }
}

/** One run of a label: plain text, or a formula with its mode. */
export type LabelRun = { kind: 'text'; text: string } | { kind: 'math'; tex: string; displayMode: boolean }

/**
 * Split a label into text and math runs: `CuSO$_4$` is the text
 * `CuSO` then the formula `_4`; `time $t$ in s` is three runs. A
 * label that is one formula (`$x^2$`, `$$\sum$$`) is one math run; a
 * label with no `$`s is one text run, backslashes and all.
 *
 * Labels carry prices as well as formulas, so a `$…$` inside a longer
 * label is math only where it reads as math — Pandoc's rule: no space
 * just inside either `$`, and no digit right after the closing one.
 * `from $5 to $10` is text. `\$` is always a literal dollar sign, and
 * a `$` with no partner is text.
 */
export function splitLabelRuns(text: string): LabelRun[] {
  if (!text.includes('$')) return [{ kind: 'text', text }]
  const runs: LabelRun[] = []
  let plain = ''
  let i = 0
  while (i < text.length) {
    if (text.startsWith('\\$', i)) {
      plain += '$'
      i += 2
      continue
    }
    const formula = text[i] === '$' ? formulaAt(text, i) : undefined
    if (formula) {
      if (plain) runs.push({ kind: 'text', text: plain })
      plain = ''
      runs.push(formula.run)
      i = formula.end
      continue
    }
    const n = text.startsWith('$$', i) ? 2 : 1
    plain += text.slice(i, i + n)
    i += n
  }
  if (plain || runs.length === 0) runs.push({ kind: 'text', text: plain })
  return runs
}

/** The formula whose opening delimiter is at `start`, if there is one. */
function formulaAt(text: string, start: number): { run: LabelRun; end: number } | undefined {
  const displayMode = text.startsWith('$$', start)
  const delimiter = displayMode ? '$$' : '$'
  const from = start + delimiter.length
  const close = closingDelimiter(text, from, delimiter)
  if (close === -1) return undefined
  const tex = text.slice(from, close)
  const end = close + delimiter.length
  if (tex.trim() === '') return undefined
  // `$$…$$` never means money, and neither does a label delimited end to
  // end (`$ x $`). Only a `$…$` among text has to look like math.
  const whole = start === 0 && end === text.length
  if (!displayMode && !whole && (/^\s|\s$|\n/.test(tex) || /^\d/.test(text.slice(end)))) {
    return undefined
  }
  return { run: { kind: 'math', tex, displayMode }, end }
}

/**
 * Index of the `delimiter` closing a formula whose body starts at
 * `from`, or -1. Escapes are skipped, and so is anything in braces: the
 * inner `$`s of `$\text{if $x$}$` belong to the `\text`.
 */
function closingDelimiter(text: string, from: number, delimiter: string): number {
  let depth = 0
  for (let i = from; i < text.length; i++) {
    const c = text[i]
    if (c === '\\') i++
    else if (c === '{') depth++
    else if (c === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0 && text.startsWith(delimiter, i)) return i
  }
  return -1
}

/** Whether a label has to be set as runs: it has math, but is not one formula. */
export function isMixedLabel(text: string): boolean {
  return splitLabelRuns(text).length > 1
}

/** A run as a label writes it, delimiters and all. */
export function runSource(run: LabelRun): string {
  if (run.kind === 'text') return run.text
  return run.displayMode ? `$$${run.tex}$$` : `$${run.tex}$`
}

/**
 * Runs with the math delimiters removed — what to measure when
 * estimating the size of a label before anything renders it.
 */
export function runsBody(runs: readonly LabelRun[]): string {
  return runs.map((r) => (r.kind === 'text' ? r.text : r.tex)).join('')
}

/** {@link runsBody} of a whole label. */
export function labelBody(text: string): string {
  return runsBody(splitLabelRuns(text))
}

/**
 * The letters a formula sets, roughly: a command is one glyph, an
 * operator name its letters, a relation has space around it, braces and
 * script marks are nothing. For the width of a formula that no renderer
 * has measured (KaTeX outside a browser), where the TeX source would be
 * several times too wide: `\theta` is one letter, not six.
 */
export function formulaGlyphs(tex: string): string {
  return tex
    .replace(/\\(?:(?:text|math|operatorname)[a-zA-Z]*|(?:left|right|displaystyle|[bB]igg?[lr]?)(?![a-zA-Z]))/g, '')
    .replace(/\\(?:[a-zA-Z]*arrow|to|leq?|geq?|neq?|in|approx|equiv|sim|times|cdot|pm|cap|cup|subset)(?![a-zA-Z])/g, '=')
    .replace(/\\(a?(?:sin|cos|tan)|cot|sec|csc|log|ln|lim|max|min|exp|det)(?![a-zA-Z])/g, '$1')
    .replace(/\\[a-zA-Z]+/g, 'x')
    .replace(/\\.|[{}^_&\s]/g, '')
    .replace(/[=<>+-]/g, ' $& ')
}

let defaultMathRenderer: MathRenderer | undefined

/**
 * Set the math renderer used by pictures that do not name one of their
 * own. Call it once, as early as you like:
 *
 * ```ts
 * import katex from 'katex'
 * import { setDefaultMathRenderer, katexAdapter } from '@ozan.e/jikz'
 *
 * setDefaultMathRenderer(katexAdapter(katex))
 * ```
 *
 * **Prefer `picture({ mathRenderer })`** where you own the code that
 * builds the picture — explicit beats ambient, and two pictures can
 * then differ. This exists for the case that option cannot reach: a
 * harness rendering pictures it does not own. jikz's own cookbook
 * builder is exactly that, and so is any SSR host rendering
 * third-party examples.
 *
 * jikz does not depend on KaTeX, and `toSVG()` is synchronous, so it
 * cannot import it for you: a static import would make it mandatory
 * for everyone, and a dynamic one is async. Hence injection.
 *
 * Pass `undefined` to clear it — useful between tests.
 */
export function setDefaultMathRenderer(renderer: MathRenderer | undefined): void {
  defaultMathRenderer = renderer
}

/** The renderer {@link setDefaultMathRenderer} installed, if any. */
export function getDefaultMathRenderer(): MathRenderer | undefined {
  return defaultMathRenderer
}

/**
 * Resolve the effective math renderer, most specific first:
 *
 * 1. the one injected into this renderer (per-call or per-picture),
 * 2. the module default from {@link setDefaultMathRenderer}.
 *
 * A global `katex` is never read (it was, with a deprecation warning,
 * before 1.0): inject the renderer you want.
 */
export function resolveMathRenderer(injected?: MathRenderer): MathRenderer | undefined {
  return injected ?? defaultMathRenderer
}
