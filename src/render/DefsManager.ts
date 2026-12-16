import { serialize, SVGBuilder, type Attrs } from './SVGBuilder'

/** A hash of 53 bits (cyrb53), base 36: the same text has the same one on every page. */
function hash(text: string): string {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/**
 * The `<defs>` of a drawing: markers, gradients, patterns, filters,
 * masks and clips, each written once.
 *
 * An id counts for the whole page, and `url(#…)` finds the first
 * element that has it. So a definition is named by everything that is
 * in it: equal ones share a name, in one picture or several, and
 * different ones never do. `prefix` keeps a picture's definitions to
 * itself.
 */
export class DefsManager {
  private readonly defined = new Set<string>()

  constructor(
    private readonly root: SVGBuilder,
    private readonly prefix = ''
  ) {}

  /**
   * The id of a definition, which is added unless it is there. `kind`
   * starts the id; `fill` puts in what is inside.
   *
   * ```ts
   * defs.define('my-clip', 'clipPath', {}, (clip) => clip.path('M 0 0 H 9 V 9 Z'))
   * ```
   */
  define(kind: string, tag: string, attrs: Attrs, fill?: (def: SVGBuilder) => void): string {
    const def = new SVGBuilder({ tag, attrs, children: [] })
    fill?.(def)
    const id = `${this.prefix}${kind}-${hash(serialize(def.node))}`.replace(/\W+/g, '-')
    if (!this.defined.has(id)) {
      this.defined.add(id)
      this.root.defs().appendNode(def.id(id).node)
    }
    return id
  }

  /** Whether a definition with this id has been added. */
  has(id: string): boolean {
    return this.defined.has(id)
  }

  /** Forget all of them, without taking them out of the drawing — see {@link SVGBuilder.clear}. */
  clear(): void {
    this.defined.clear()
  }
}
