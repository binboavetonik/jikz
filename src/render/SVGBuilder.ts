/**
 * SVGBuilder — a minimal structured AST for SVG emission.
 *
 * Two exits:
 *   - `toSVG(viewBox?)` returns an SVG string (runs in any environment,
 *     including Node with zero DOM dependency).
 *   - `mount(domContainer)` creates real DOM elements via
 *     `document.createElementNS` (browser only, ~50 LOC).
 *
 * SVGBuilder also satisfies the subset of the SVG.js API that SVGRenderer
 * uses (`circle`, `line`, `rect`, `ellipse`, `path`, `text`, `group`,
 * `foreignObject`, `defs`, `marker`, `.attr`, `.addClass`, `.id`, `.font`,
 * `.move`, `.center`). Existing renderer code continues to call those
 * methods unchanged.
 */

import { JikzError } from '../core/errors'
import type { SVGAnimation } from './Renderer'

export type Attrs = Record<string, unknown>

/**
 * Root viewport for `toSVG`/`mount`: emitted as
 * `viewBox="x y width height"`. `x`/`y` default to 0 — a non-zero
 * origin is how content that lives in negative coordinates (or any
 * auto-fit bounding box) maps into the viewport.
 */
export interface ViewBoxSpec {
  x?: number
  y?: number
  width: number
  height: number
}

/** A child of an {@link SVGNode}: a nested element or a raw, unescaped markup fragment. */
export type SVGChild = SVGNode | { readonly raw: string }

/** Plain-data SVG element: tag, attributes, and children. The DOM-free tree the builder assembles. */
export interface SVGNode {
  tag: string
  attrs: Attrs
  children: SVGChild[]
  /** When set, serializes as `<tag attrs>text</tag>` with text-content escaping. */
  text?: string
}

/**
 * Wrapper over an {@link SVGNode} with the chainable element API
 * (`attr`, `add`, `text`, …). Base class of {@link SVGBuilder}.
 */
export class SVGElement {
  constructor(public node: SVGNode) {}

  attr(a: Attrs): this {
    for (const [k, v] of Object.entries(a)) {
      this.node.attrs[k] = v
    }
    return this
  }

  addClass(className: string): this {
    const existing = this.node.attrs.class as string | undefined
    this.node.attrs.class = existing ? `${existing} ${className}` : className
    return this
  }

  id(value: string): this {
    this.node.attrs.id = value
    return this
  }

  /**
   * Append a SMIL `<animate>`/`<animateTransform>` child. Plain data —
   * serializes via toSVG() and mounts via createDOM like any child.
   */
  animate(spec: SVGAnimation): this {
    const attrs: Attrs = { attributeName: spec.attributeName, dur: spec.dur }
    if (spec.values !== undefined) attrs.values = spec.values
    if (spec.from !== undefined) attrs.from = spec.from
    if (spec.to !== undefined) attrs.to = spec.to
    if (spec.repeatCount !== undefined) attrs.repeatCount = spec.repeatCount
    if (spec.begin !== undefined) attrs.begin = spec.begin
    if (spec.keyTimes !== undefined) attrs.keyTimes = spec.keyTimes
    if (spec.calcMode !== undefined) attrs.calcMode = spec.calcMode
    if (spec.keySplines !== undefined) attrs.keySplines = spec.keySplines
    if (spec.fill !== undefined) attrs.fill = spec.fill
    if (spec.type !== undefined) attrs.type = spec.type
    this.node.children.push({ tag: spec.kind ?? 'animate', attrs, children: [] })
    return this
  }

  /**
   * SVG.js-style font options. Maps the SVG.js key aliases (family/size/
   * weight/anchor/style) onto the actual SVG attribute names.
   */
  font(opts: Attrs): this {
    const keyMap: Record<string, string> = {
      family: 'font-family',
      size: 'font-size',
      weight: 'font-weight',
      style: 'font-style',
      anchor: 'text-anchor',
      leading: 'data-leading',
      fill: 'fill',
    }
    for (const [k, v] of Object.entries(opts)) {
      const mapped = keyMap[k] ?? k
      this.node.attrs[mapped] = v
    }
    return this
  }

  move(x: number, y: number): this {
    this.node.attrs.x = x
    this.node.attrs.y = y
    return this
  }

  /**
   * SVG.js semantics: positions the element's center at (x, y). For text
   * we record middle alignment attributes; the rasterizer (or mount()
   * target) interprets them the same way SVG natively would.
   */
  center(x: number, y: number): this {
    this.node.attrs['text-anchor'] = 'middle'
    this.node.attrs['dominant-baseline'] = 'middle'
    this.node.attrs.x = x
    this.node.attrs.y = y
    return this
  }

  /**
   * Lay a `<text>` element's content out as lines. SVG collapses a
   * newline inside `<text>` to a space, so a two-line label measured
   * (and sized) as two lines used to render as one. Each line becomes
   * a `<tspan x=… dy=…>`; single-line content stays plain text so the
   * common case emits exactly what it did before.
   *
   * Call after `move`/`center`, since the lines take their `x` from the
   * element. With `dominant-baseline: middle` (the `center` case) the
   * block is centred on `y`, matching how {@link measureText} sizes it;
   * otherwise the first line sits on `y` and the rest hang below.
   *
   * @param lineHeight line advance in px — `fontSize × LINE_HEIGHT`
   */
  lines(content: string, lineHeight: number): this {
    const lines = content.split('\n')
    if (lines.length === 1) {
      this.node.text = content
      return this
    }
    const x = this.node.attrs.x ?? 0
    const y = Number(this.node.attrs.y ?? 0)
    if (this.node.attrs['dominant-baseline'] === 'middle') {
      this.node.attrs.y = y - ((lines.length - 1) / 2) * lineHeight
    }
    delete this.node.text
    this.node.children.push(
      ...lines.map((line, i) => ({
        tag: 'tspan',
        attrs: i === 0 ? { x } : { x, dy: lineHeight },
        children: [],
        text: line,
      }))
    )
    return this
  }
}

/**
 * The string-first SVG assembler at the bottom of the stack: a
 * DOM-free element tree that serializes to markup via `toSVG()`
 * (Node/SSR) or attaches live via `mount()` (browser). `picture()`
 * and `SVGRenderer` both compile through this class.
 */
export class SVGBuilder extends SVGElement {
  constructor(node?: SVGNode) {
    super(node ?? { tag: 'svg', attrs: {}, children: [] })
  }

  // ───────────────────────────────────────────────────────────────
  // Generic element construction
  // ───────────────────────────────────────────────────────────────

  /**
   * Append a child element with the given tag and attrs. Returns a
   * builder anchored at the new element so further calls chain.
   */
  el(tag: string, attrs: Attrs = {}): SVGBuilder {
    const child: SVGNode = { tag, attrs, children: [] }
    this.node.children.push(child)
    return new SVGBuilder(child)
  }

  /**
   * Append a verbatim XML string. Used for content whose structure is
   * controlled elsewhere (e.g. pattern definitions assembled as strings
   * in FillPattern/Gradient). The string is emitted as-is by `toSVG()`
   * and parsed into DOM by `mount()`.
   *
   * The caller is responsible for ensuring the string is well-formed
   * XML and is safe to embed (escape user input before calling).
   */
  raw(xml: string): this {
    this.node.children.push({ raw: xml })
    return this
  }

  /**
   * Append a child that has already been constructed as an SVGNode. Used
   * when one subsystem builds a pattern/gradient/filter tree and wants
   * to graft it into a parent (typically `<defs>`).
   */
  appendNode(child: SVGNode): void {
    this.node.children.push(child)
  }

  // ───────────────────────────────────────────────────────────────
  // SVG.js-compatible container API
  // ───────────────────────────────────────────────────────────────

  circle(diameter: number): SVGElement {
    return new SVGElement(this.pushChild({
      tag: 'circle',
      attrs: { r: diameter / 2 },
      children: [],
    }))
  }

  line(x1: number, y1: number, x2: number, y2: number): SVGElement {
    return new SVGElement(
      this.pushChild({ tag: 'line', attrs: { x1, y1, x2, y2 }, children: [] })
    )
  }

  rect(width: number, height: number): SVGElement {
    return new SVGElement(
      this.pushChild({ tag: 'rect', attrs: { width, height }, children: [] })
    )
  }

  ellipse(width: number, height: number): SVGElement {
    return new SVGElement(
      this.pushChild({
        tag: 'ellipse',
        attrs: { rx: width / 2, ry: height / 2 },
        children: [],
      })
    )
  }

  path(d: string): SVGElement {
    return new SVGElement(
      this.pushChild({ tag: 'path', attrs: { d }, children: [] })
    )
  }

  text(content: string): SVGElement {
    return new SVGElement(
      this.pushChild({ tag: 'text', attrs: {}, children: [], text: content })
    )
  }

  group(): SVGBuilder {
    const g: SVGNode = { tag: 'g', attrs: {}, children: [] }
    this.node.children.push(g)
    return new SVGBuilder(g)
  }

  foreignObject(width: number, height: number): SVGBuilder {
    // Returns a full builder (not just SVGElement) so callers can append
    // children — e.g. KaTeX HTML via .raw() — without touching the DOM.
    return new SVGBuilder(
      this.pushChild({
        tag: 'foreignObject',
        attrs: { width, height },
        children: [],
      })
    )
  }

  clear(): void {
    this.node.children.length = 0
  }

  /**
   * Returns a builder over the <defs> child of this element, creating it
   * on first access. <defs> is unshifted to the front so output order is
   * stable (defs first, then content).
   */
  defs(): SVGBuilder {
    const existing = this.node.children.find(
      (c): c is SVGNode => !('raw' in c) && c.tag === 'defs'
    )
    if (existing) {
      return new SVGBuilder(existing)
    }
    const defs: SVGNode = { tag: 'defs', attrs: {}, children: [] }
    this.node.children.unshift(defs)
    return new SVGBuilder(defs)
  }

  /**
   * SVG.js-compatible marker creator. `callback` receives a builder over
   * the new <marker> so the caller can populate its contents (`add.path(d)`
   * etc.). Sets viewBox="0 0 w h" like SVG.js does — without it the
   * artwork is NOT scaled into the markerWidth x markerHeight viewport,
   * and strict renderers clip the overflow (bottom-clipped arrowheads).
   */
  marker(
    width: number,
    height: number,
    callback: (add: SVGBuilder) => void
  ): SVGElement {
    const m: SVGNode = {
      tag: 'marker',
      attrs: {
        markerWidth: width,
        markerHeight: height,
        viewBox: `0 0 ${width} ${height}`,
      },
      children: [],
    }
    this.node.children.push(m)
    callback(new SVGBuilder(m))
    return new SVGElement(m)
  }

  // ───────────────────────────────────────────────────────────────
  // Exits
  // ───────────────────────────────────────────────────────────────

  /**
   * Serialize the tree to an SVG string. When this builder is the SVG
   * root, pass `viewBox` to emit `width`, `height`, and `viewBox`
   * attributes; any that are set already stay.
   */
  toSVG(viewBox?: ViewBoxSpec): string {
    return serialize(this.root(viewBox))
  }

  /**
   * Mount this tree into a DOM container, creating real SVG elements
   * with `document.createElementNS`. Browser-only. The elements and
   * attributes are those of `toSVG(viewBox)`.
   */
  mount(
    container: Element,
    viewBox?: ViewBoxSpec
  ): globalThis.SVGElement {
    if (typeof document === 'undefined') {
      throw new JikzError('unsupported', 
        'SVGBuilder.mount requires a DOM (document) — use toSVG() in Node.'
      )
    }
    const root = createDOM(this.root(viewBox)) as globalThis.SVGElement
    container.appendChild(root)
    return root
  }

  /** This element as the root of a document. What has been set on it by hand wins. */
  private root(viewBox?: ViewBoxSpec): SVGNode {
    const { x = 0, y = 0, width, height } = viewBox ?? {}
    return {
      ...this.node,
      attrs: {
        xmlns: SVG_NS,
        ...(viewBox && { width, height, viewBox: `${x} ${y} ${width} ${height}` }),
        ...this.node.attrs,
      },
    }
  }

  private pushChild(child: SVGNode): SVGNode {
    this.node.children.push(child)
    return child
  }
}

/**
 * Create a new top-level SVG builder rooted at `<svg>`.
 */
export function createSVGBuilder(): SVGBuilder {
  return new SVGBuilder()
}

// ─────────────────────────────────────────────────────────────────
// Serialization (pure string — runs in any JS environment)
// ─────────────────────────────────────────────────────────────────

/**
 * Decimal places kept when a coordinate reaches the output.
 *
 * Six is far finer than any visible difference - a millionth of a pixel -
 * while being coarse enough to sit above the engine-dependent bits.
 * `Math.sin`/`cos`/`pow`/`acos` are not required by ECMAScript to be
 * correctly rounded, so without this the same picture serializes
 * differently on different JS engines.
 */
const ATTR_DECIMALS = 6

/** Matches a decimal longer than {@link ATTR_DECIMALS} anywhere in a value, `1.2e-16` too. */
const LONG_DECIMAL = /-?\d+(\.\d{7,}(e[-+]?\d+)?|(\.\d+)?e-\d+)/g

/** Attributes whose text is made of coordinates, or animates them; any other is left as it is written. */
const COORDINATES = /^(d|points|viewBox|stroke-dasharray|(gradientT|patternT|t)ransform|values|from|to|by)$/

/** What the XML names of elements and attributes look like, so that nobody's data ends up as markup. */
const XML_NAME = /^[A-Za-z_][\w:.-]*$/

/** What XML cannot have in it, not even escaped: control characters and halves of a pair. */
const NOT_XML = /[\0-\x08\v\f\x0e-\x1f￾￿\p{Cs}]/gu

function roundAttrNumber(n: number): string {
  // Number() drops the padding `toFixed` adds, so 60.000000 emits as `60`
  // and the rounding costs no bytes on values that did not need it.
  return String(Number(n.toFixed(ATTR_DECIMALS)))
}

/** Throws on a name that is not one. */
function checkName(name: string): void {
  if (!XML_NAME.test(name)) throw new JikzError('invalid-argument', `${JSON.stringify(name)} is not a name for an SVG element or attribute.`)
}

/**
 * The attributes an element is written with, as text. Coordinates are
 * rounded, also inside path data and transforms; ids, labels and
 * `data-*` values are the caller's and stay exact. A coordinate that is
 * not a number would make the element vanish without a word, so it
 * throws.
 */
function attributes(el: SVGNode): [name: string, value: string][] {
  checkName(el.tag)
  return Object.entries(el.attrs)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([name, v]) => {
      checkName(name)
      const numeric = typeof v === 'number' ? !/^(data|aria)-/.test(name) : COORDINATES.test(name)
      const text = String(v).replace(NOT_XML, '')
      if (!numeric) return [name, text]
      if (/NaN|Infinity/.test(text)) {
        throw new JikzError('invalid-argument', `<${el.tag}> would have ${name}="${text}": a coordinate or a size is not a number.`)
      }
      return [name, typeof v === 'number' ? roundAttrNumber(v) : text.replace(LONG_DECIMAL, (m) => roundAttrNumber(Number(m)))]
    })
}

/** An element and what is in it as SVG text, its attributes in alphabetical order. */
export function serialize(el: SVGNode): string {
  const attrs = attributes(el)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, value]) => ` ${name}="${escape(value)}"`)
    .join('')
  // Text content and children (e.g. <animate>) coexist: text first.
  const inner =
    escape(el.text ?? '') + el.children.map((c) => ('raw' in c ? c.raw : serialize(c))).join('')
  const open = el.tag + attrs
  return inner || el.text !== undefined ? `<${open}>${inner}</${el.tag}>` : `<${open}/>`
}

/** Text made safe to stand in markup, between tags or in an attribute. */
export function escape(s: string): string {
  return s
    .replace(NOT_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// ─────────────────────────────────────────────────────────────────
// DOM construction (browser-only)
// ─────────────────────────────────────────────────────────────────

const SVG_NS = 'http://www.w3.org/2000/svg'
const XHTML_NS = 'http://www.w3.org/1999/xhtml'

function createDOM(node: SVGNode): globalThis.Element {
  const el = document.createElementNS(SVG_NS, node.tag)
  for (const [name, value] of attributes(node)) el.setAttribute(name, value)
  // Text first (a text node — assigning textContent would wipe children),
  // then children such as <animate>.
  if (node.text !== undefined) {
    el.appendChild(document.createTextNode(node.text.replace(NOT_XML, '')))
  }
  for (const child of node.children) {
    if ('raw' in child) {
      // Parse the markup in an element of the namespace it is written
      // for — foreignObject holds XHTML — and move what comes out.
      const tmp =
        node.tag === 'foreignObject'
          ? document.createElementNS(XHTML_NS, 'div')
          : document.createElementNS(SVG_NS, 'g')
      tmp.innerHTML = child.raw
      while (tmp.firstChild) el.appendChild(tmp.firstChild)
    } else {
      el.appendChild(createDOM(child))
    }
  }
  return el
}
