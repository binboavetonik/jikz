/**
 * SVGBuilder — a small tree of SVG elements, and two ways out of it:
 * `toSVG(viewBox?)` gives a string and needs no DOM, `mount(container)`
 * makes the elements in a browser's.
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
 * One element, an {@link SVGNode}, to set attributes on in a chain:
 * what drawing with an {@link SVGBuilder} returns.
 */
export class SVGHandle {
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
}

/**
 * The string-first SVG assembler at the bottom of the stack: a
 * DOM-free element tree that serializes to markup via `toSVG()`
 * (Node/SSR) or attaches live via `mount()` (browser). `picture()`
 * and `SVGRenderer` both compile through this class.
 */
export class SVGBuilder extends SVGHandle {
  constructor(node?: SVGNode) {
    super(node ?? { tag: 'svg', attrs: {}, children: [] })
  }

  /**
   * Append an element, with text in it if given (which is escaped).
   * Returns a builder for the new element, so that calls chain.
   */
  el(tag: string, attrs: Attrs = {}, text?: string): SVGBuilder {
    const child: SVGNode = { tag, attrs, children: [], ...(text === undefined ? {} : { text }) }
    this.node.children.push(child)
    return new SVGBuilder(child)
  }

  /** Append a `<g>`. */
  group(): SVGBuilder {
    return this.el('g')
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
  ): SVGElement {
    if (typeof document === 'undefined') {
      throw new JikzError('unsupported', 
        'SVGBuilder.mount requires a DOM (document) — use toSVG() in Node.'
      )
    }
    const root = createDOM(this.root(viewBox)) as SVGElement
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
const SVG_NS = 'http://www.w3.org/2000/svg'

const COORDINATES = /^(d|points|viewBox|stroke-dasharray|(gradientT|patternT|t)ransform|values|from|to|by)$/

/** Attributes that are a colour. */
const PAINTS = /^(fill|stroke|color|stop-color|flood-color)$/

/**
 * What the XML names of elements and attributes look like, so that
 * nobody's data ends up as markup. An attribute may be in the namespace
 * every document has, as `xml:space` is; no other prefix is declared.
 */
const XML_NAME = /^[A-Za-z_][\w.-]*$/
const ATTRIBUTE_NAME = /^(xml:)?[A-Za-z_][\w.-]*$/

/** What XML cannot have in it, not even escaped: control characters and halves of a pair. */
const NOT_XML = /[\0-\x08\v\f\x0e-\x1f￾￿\p{Cs}]/gu

function roundAttrNumber(n: number): string {
  // Number() drops the padding `toFixed` adds, so 60.000000 emits as `60`
  // and the rounding costs no bytes on values that did not need it.
  return String(Number(n.toFixed(ATTR_DECIMALS)))
}

/** Throws on a name that is not one. */
function checkName(name: string, pattern = XML_NAME): void {
  if (!pattern.test(name)) {
    const prefix = /^(\w+):/.exec(name)?.[1]
    throw new JikzError('invalid-argument', prefix && pattern === ATTRIBUTE_NAME
      ? `${JSON.stringify(name)}: an SVG attribute has no "${prefix}:" prefix${prefix === 'xlink' ? ' now; write href' : ''}.`
      : `${JSON.stringify(name)} is not a name for an SVG element or attribute.`)
  }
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
      checkName(name, ATTRIBUTE_NAME)
      // A namespace of its own would take the element out of SVG.
      if (name === 'xmlns' && v !== SVG_NS) throw new JikzError('invalid-argument', `<${el.tag}> would have xmlns="${String(v)}": an element in a picture is SVG.`)
      const numeric = typeof v === 'number' ? !/^(data|aria)-/.test(name) : COORDINATES.test(name)
      const text = String(v).replace(NOT_XML, '')
      if (text.includes('!') && PAINTS.test(name)) {
        throw new JikzError('invalid-argument', `<${el.tag}> would have ${name}="${text}", no colour to SVG: write color('${text}').`)
      }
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
    escapeText(el.text ?? '') + el.children.map((c) => ('raw' in c ? c.raw.replace(NOT_XML, '') : serialize(c))).join('')
  const open = el.tag + attrs
  return inner || el.text !== undefined ? `<${open}>${inner}</${el.tag}>` : `<${open}/>`
}

/**
 * Text made safe to stand between tags: what XML cannot hold dropped,
 * markup escaped, and a carriage return written out, which XML would
 * read as a line break.
 */
function escapeText(s: string): string {
  return s
    .replace(NOT_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r/g, '&#13;')
}

/**
 * Text made safe to stand in markup, between tags or in an attribute,
 * where XML would read a tab or a line break as a space.
 */
export function escape(s: string): string {
  return escapeText(s).replace(/\t/g, '&#9;').replace(/\n/g, '&#10;')
}

// ─────────────────────────────────────────────────────────────────
// DOM construction (browser-only)
// ─────────────────────────────────────────────────────────────────

const XHTML_NS = 'http://www.w3.org/1999/xhtml'
const XML_NS = 'http://www.w3.org/XML/1998/namespace'

function createDOM(node: SVGNode): globalThis.Element {
  const el = document.createElementNS(SVG_NS, node.tag)
  for (const [name, value] of attributes(node)) {
    if (name.startsWith('xml:')) el.setAttributeNS(XML_NS, name, value)
    else el.setAttribute(name, value)
  }
  // Text first (a text node — assigning textContent would wipe children),
  // then children such as <animate>.
  const text = node.text?.replace(NOT_XML, '')
  if (text) el.appendChild(document.createTextNode(text))
  for (const child of node.children) {
    if ('raw' in child) {
      // Parse the markup in an element of the namespace it is written
      // for — foreignObject holds XHTML — and move what comes out.
      const tmp =
        node.tag === 'foreignObject'
          ? document.createElementNS(XHTML_NS, 'div')
          : document.createElementNS(SVG_NS, 'g')
      tmp.innerHTML = child.raw.replace(NOT_XML, '')
      while (tmp.firstChild) el.appendChild(tmp.firstChild)
    } else {
      el.appendChild(createDOM(child))
    }
  }
  return el
}
