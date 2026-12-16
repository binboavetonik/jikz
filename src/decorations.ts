/**
 * `@ozan.e/jikz/decorations` — what TikZ has in its `decorations.*`
 * libraries: a path that becomes another (`snakePath`, `bracePath`, …),
 * marks on it, shapes and footprints along it, text along it.
 *
 * ```ts
 * import { line, picture, point } from '@ozan.e/jikz'
 * import { markPath, snakePath } from '@ozan.e/jikz/decorations'
 *
 * const wave = snakePath(line(point(0, 20), point(120, 20)))
 * picture().draw(markPath(wave, { mark: 'stealth', at: 1 }))
 * ```
 *
 * @module @ozan.e/jikz/decorations
 */

// Paths from paths — `.pathmorphing` and `.pathreplacing`
export {
  snakePath, zigzagPath, sawPath, bumpsPath, coilPath, randomStepsPath, bracePath, bracketPath,
} from './path/PathDecorations'
export type {
  DecorationOptions, CoilOptions, RandomStepsOptions, BraceOptions,
} from './path/PathDecorations'

// The same by name, and names of your own
export { decoratePath, registerDecoration, unregisterDecoration, hasDecoration, registeredDecorations } from './path/PathDecorations'
export type { DecorationFn, PathDecorationType } from './path/PathDecorations'

// Marks at places along a path — `.markings`
export { MarkedPath, markPath } from './path/MarkedPath'
export type { MarkingSpec, MarkSpec, CustomMarkArtwork, ResolvedPathMark, ArrowMark } from './path/MarkedPath'

// Shapes and feet in place of a path — `.shapes` and `.footprints`
export { shapesAlongPath, footprints } from './path/PathShapes'
export type { ShapesAlongPathOptions, FootprintsOptions, FootKind } from './path/PathShapes'

// Text along a path — `.text`
export { TextPath, textAlongPath } from './path/TextPath'
export type { TextPathOptions } from './path/TextPath'
