/**
 * Mind maps — jikz's analogue of TikZ's `mindmap` library.
 *
 * TikZ's mindmap is a style pack over trees: `concept` nodes are
 * filled circles whose size, text width, font and distance from the
 * parent come from the level (`root concept` 4cm, `level 1 concept`
 * 2.25cm at 5cm, …), children fan out at a `sibling angle`, and the
 * connection between two concepts is the `circle connection bar` — a
 * bar as wide as the circles allow, filled with a gradient from the
 * parent's `concept color` to the child's.
 *
 * ```ts
 * import { mindmap } from '@ozan.e/jikz/mindmap'
 *
 * mindmap(pic, {
 *   text: 'Computational\nComplexity', color: '#dc2626',
 *   children: [
 *     { text: 'Computational\nProblems', color: '#2563eb', children: [{ text: 'Problem\nMeasures' }, { text: 'Problem\nAspects' }] },
 *     { text: 'Computational\nModels', color: '#16a34a' },
 *   ],
 * }, { at: point(300, 260), scale: 0.5, name: 'map' })
 * pic.edge('map-1-2', 'map-2')   // from "Problem Aspects" to "Computational Models"
 * ```
 *
 * @module @ozan.e/jikz/mindmap
 */
import { Point, point, polar } from '../../core/Point'
import type { PointLike } from '../../core/types'
import { freeze } from '../../core/freeze'
import { cm } from '../../core/units'
import { Circle } from '../../geometry/Circle'
import { fitCircle } from '../../geometry/figures'
import type { ShapeOptions } from '../../geometry/Shape'
import { defineShape, type ShapeSet } from '../../geometry/ShapeKind'
import type { ItemContainer, PictureItem } from '../../picture/Container'
import { Node } from '../../node/Node'
import { Path, path } from '../../path/Path'
import type { LinearGradientSpec } from '../../render/Gradient'
import { mix } from '../../core/color'

const ORIGIN = { x: 0, y: 0 }

/** How the concepts of one level look, px and degrees. */
export interface ConceptLevel {
  /** The circle's diameter (TikZ `minimum size`). */
  size: number
  /** From the parent's middle to the concept's (TikZ `level distance`). */
  distance: number
  /** Between two children of one concept (TikZ `sibling angle`). Those of the root spread evenly. */
  siblingAngle: number
  textWidth: number
  fontSize: number
}

/** TikZ's per-level concept styles, from the root down; what is deeper looks like the last. */
export const CONCEPT_LEVELS: readonly Readonly<ConceptLevel>[] = /* @__PURE__ */ freeze([
  { size: cm(4), distance: 0, siblingAngle: 360, textWidth: cm(3.5), fontSize: 16 },
  { size: cm(2.25), distance: cm(5), siblingAngle: 60, textWidth: cm(2), fontSize: 12 },
  { size: cm(1.75), distance: cm(2.9), siblingAngle: 60, textWidth: cm(1.5), fontSize: 11 },
  { size: cm(1.15), distance: cm(2.4), siblingAngle: 30, textWidth: cm(1), fontSize: 7 },
  { size: cm(0.9), distance: cm(1.85), siblingAngle: 30, textWidth: cm(0.7), fontSize: 7 },
])

/** The `concept` shape: a circle (fill and draw take the concept colour). */
export const conceptShapes = /* @__PURE__ */ freeze({
  concept: defineShape('concept', (o: ShapeOptions) => new Circle(o.center ?? ORIGIN, Math.max(o.width ?? 0, o.height ?? 0) / 2), {
    fit: fitCircle(),
  }),
} as const satisfies ShapeSet)

export interface ConceptSpec {
  text: string
  /** TikZ `concept color`; children inherit it unless they set their own. */
  color?: string
  children?: readonly ConceptSpec[]
  /** The node's name, in place of one from its place — see {@link MindmapOptions.name}. */
  name?: string
}

export interface MindmapOptions {
  /** Where the root sits, in the picture's frame. */
  at: PointLike
  /**
   * Names the root, unless it has a name of its own. The children of a
   * concept with a name are called after it and their place, as in a
   * tree: those of `map` are `map-1`, `map-2`, …, and the first child of
   * the second `map-2-1`. Texts are never names. Without this, concepts
   * are drawn and have no name.
   */
  name?: string
  /** Direction of the first child of the root, degrees (screen convention). Default 90 (down on screen). */
  grow?: number
  /** Scale every TikZ length (sizes, distances) by this. Default 1. */
  scale?: number
  /** The levels, in place of {@link CONCEPT_LEVELS}. */
  levels?: readonly ConceptLevel[]
  /** Default concept colour (TikZ `concept color`). Default black. */
  color?: string
  /** Text colour on the concepts. Default white. */
  textColor?: string
}

/**
 * The `circle connection bar` between two concept circles: a bar whose
 * ends are chords of the circles and whose sides curve inward, as a
 * Path plus the gradient that paints it from `from` to `to`.
 */
export function connectionBar(
  a: { center: PointLike; radius: number },
  b: { center: PointLike; radius: number },
  colors: { from: string; to: string }
): { path: Path; gradient: LinearGradientSpec } {
  const A = point(a.center.x, a.center.y)
  const B = point(b.center.x, b.center.y)
  const theta = A.angleTo(B)
  const spread = 22 // half-angle of the chord at each end
  const a1 = A.add(polar(theta - spread, a.radius))
  const a2 = A.add(polar(theta + spread, a.radius))
  const b1 = B.add(polar(theta + 180 - spread, b.radius))
  const b2 = B.add(polar(theta + 180 + spread, b.radius))
  // Sides bow towards the centreline: control points a third of the way
  // along each side, pulled halfway to the A–B axis.
  const axis = (p: Point) => p.toward(p.project(A, B), 0.5)
  const c1 = axis(a2.toward(b1, 1 / 3))
  const c2 = axis(a2.toward(b1, 2 / 3))
  const c3 = axis(b2.toward(a1, 1 / 3))
  const c4 = axis(b2.toward(a1, 2 / 3))
  const bar = path().moveTo(a1).lineTo(a2).curveTo(c1, c2, b1).lineTo(b2).curveTo(c3, c4, a1).close()
  // Gradient along the bar: angle in gradient terms (0 = right, 90 = up).
  const angle = -theta
  return {
    path: bar,
    gradient: { type: 'linear', angle, stops: [{ offset: 0, color: colors.from }, { offset: 1, color: colors.to }] },
  }
}

/** A concept in its place, in px from the root. */
interface Placed {
  spec: ConceptSpec
  level: ConceptLevel
  at: Point
  color: string
  name?: string
  parent?: Placed
}

/**
 * Lay out and draw a mind map: concepts as circles sized by level,
 * children fanned out at the level's sibling angle, and under the
 * concepts a connection bar from each parent to each child.
 *
 * Its lengths are px and its directions those of the page, as a
 * layout's; `at` and the scopes around say where it goes. Returns the
 * names of the concepts, each followed by those of what is under it, so
 * you can address them afterwards.
 */
export function mindmap<S extends ShapeSet>(
  pic: ItemContainer<S>,
  root: ConceptSpec,
  options: MindmapOptions
): string[] {
  const { levels = CONCEPT_LEVELS, scale = 1, grow = 90, textColor = '#ffffff' } = options
  const concepts: Placed[] = []

  const place = (concept: Placed, depth: number, direction: number) => {
    concepts.push(concept)
    const { spec, at, color, name } = concept
    const children = spec.children ?? []
    const level = levels[Math.min(depth + 1, levels.length - 1)]!
    // Root: all around, evenly; deeper: fanned about the way it came.
    const step = depth === 0 ? 360 / children.length : level.siblingAngle
    const first = depth === 0 ? grow : direction - (step * (children.length - 1)) / 2
    children.forEach((child, i) => {
      const heading = first + i * step
      place(
        {
          spec: child,
          level,
          at: at.add(polar(heading, level.distance * scale)),
          color: child.color ?? (depth === 0 ? color : mix(color, '#ffffff', 0.7)),
          name: child.name ?? (name && `${name}-${i + 1}`),
          parent: concept,
        },
        depth + 1,
        heading
      )
    })
  }
  place(
    {
      spec: root,
      level: levels[0]!,
      at: point(options.at.x, options.at.y),
      color: root.color ?? options.color ?? '#000000',
      name: root.name ?? options.name,
    },
    0,
    grow
  )

  // As a layout goes into a picture: built in px about `at`, then put there.
  const frame = pic.frame.layout(options.at)
  const circleOf = ({ at, level }: Placed) => ({ center: frame.point(at), radius: (level.size * scale) / 2 })
  pic.include(
    concepts.flatMap((concept): PictureItem[] => {
      const { parent, color } = concept
      if (!parent) return []
      const bar = connectionBar(circleOf(parent), circleOf(concept), { from: parent.color, to: color })
      return [{ kind: 'bare', obj: bar.path, mode: 'fill', options: { style: { gradient: bar.gradient } } }]
    })
  )
  for (const { spec, level, at, color, name } of concepts) {
    const size = level.size * scale
    const style = { fontSize: Math.max(6, level.fontSize * scale), fill: textColor }
    const node = new Node({
      name,
      at,
      shape: conceptShapes.concept,
      width: size,
      height: size,
      text: spec.text,
      textWidth: level.textWidth * scale,
      textStyle: pic.labelStyle({ text: spec.text, style }).style,
    })
    pic.add({ nodes: [node], at: options.at }, { nodes: { style: { fill: color, stroke: color } } })
  }
  return concepts.flatMap(({ name }) => name ?? [])
}
