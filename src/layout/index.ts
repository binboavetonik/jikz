/**
 * Layouts: structure in, coordinates out — chains, matrices, trees,
 * layered and free graphs. `pic.add(layout)` draws what `build()`
 * returns.
 *
 * ```ts
 * import { tree } from '@ozan.e/jikz/layout'
 *
 * pic.add(tree({ name: 't' }).root('A').children(['B', 'C']).build())
 * ```
 *
 * @module @ozan.e/jikz/layout
 */
// Shared
export type { LayoutGrowth, LayoutNode, LayoutOptions, LayoutResult } from './shared'

// Chain
export { chain, chainFrom } from './Chain'
export type { ChainDirection, ChainOptions, ChainResult, ChainBuilder } from './Chain'

// Matrix
export { matrix, matrixFromData } from './Matrix'
export type { MatrixCell, MatrixOptions, MatrixResult, MatrixBuilder } from './Matrix'

// Tree
export { tree, treeFromSpec } from './Tree'
export type { TreeOptions, TreeNodeSpec, TreeResult, TreeNodeBuilder, TreeBuilder } from './Tree'

// Layered
export { layered } from './Layered'
export type {
  ClusterOptions,
  LayeredBuilder,
  LayeredCluster,
  LayeredEdgeOptions,
  LayeredOptions,
  LayeredResult,
} from './Layered'

// Graph (force-directed / circular)
export { graph } from './Graph'
export type { GraphBuilder, GraphOptions, GraphResult, ForceOptions, CircularOptions } from './Graph'
