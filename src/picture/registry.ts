/**
 * What the containers of one picture share: the names of its nodes and
 * coordinates, its shapes and its styles. The picture makes one and its
 * scopes borrow it, so a name is global to the picture, as in TikZ.
 */
import { JikzError } from '../core/errors'
import type { Point } from '../core/Point'
import type { Transform } from '../core/Transform'
import type { ShapeSet } from '../geometry/ShapeKind'
import type { Node } from '../node/Node'
import type { MathRenderer } from '../render/MathRenderer'
import { layStyles, styleList, type RenderStyle, type StyleSpec } from '../render/StyleMapper'
import type { EveryOptions, StyleLevel } from './cascade'
import type { Frame } from './Frame'

/** The options of a picture that its scopes ask for. */
interface RegistryOptions {
  shapes?: ShapeSet
  mathRenderer?: MathRenderer
  styles?: Readonly<Record<string, StyleSpec>>
}

export class Registry {
  /** With the transform from the picture to the container that declared it. */
  readonly nodes = new Map<string, { node: Node; transform: Transform | undefined }>()
  readonly coordinates = new Map<string, { at: Point; transform: Transform | undefined }>()

  /** The picture itself, which sets it. */
  root!: unknown

  constructor(readonly options: RegistryOptions) {}

  has(name: string): boolean {
    return this.nodes.has(name) || this.coordinates.has(name)
  }

  /** Every name, for an error message. */
  known(): string {
    const names = [...this.nodes.keys(), ...this.coordinates.keys()]
    return names.length === 0 ? '<none>' : names.map((n) => `"${n}"`).join(', ')
  }

  /**
   * Flatten a style spec, resolving names against the picture's own
   * `styles` first, then the registry and the built-in presets. A local
   * recipe may itself name other styles (local or global). A `clip`
   * in it is written in `frame`, the one in force where it is used.
   */
  resolveStyles(spec: StyleSpec | undefined, frame: Frame): Partial<RenderStyle>[] {
    const styles = this.flatten(spec)
    if (frame.identity) return styles
    return styles.map((s) => (s.clip ? { ...s, clip: frame.clip(s.clip) } : s))
  }

  /** Resolve the names inside an `every` block. */
  resolveEvery(every: EveryOptions, frame: Frame): StyleLevel['every'] {
    return {
      node: this.resolveStyles(every.node, frame),
      edge: this.resolveStyles(every.edge, frame),
      path: this.resolveStyles(every.path, frame),
      text: every.text,
    }
  }

  private flatten(spec: StyleSpec | undefined): Partial<RenderStyle>[] {
    const local = this.options.styles
    if (!local) return styleList(spec)
    const lookup = (name: string, depth = 0): Partial<RenderStyle> | undefined => {
      const recipe = local[name]
      if (recipe === undefined) return undefined
      if (depth > 32) {
        throw new JikzError('invalid-argument', `Picture: style "${name}" refers to itself.`)
      }
      return layStyles({}, styleList(recipe, (inner) => lookup(inner, depth + 1)))
    }
    return styleList(spec, (name) => lookup(name))
  }
}
