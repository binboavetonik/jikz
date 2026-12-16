/**
 * The build for a `<script>` tag: the root entry as the global `Jikz`,
 * and what moved out of it under the name of its subpath —
 * `Jikz.shapes.allShapes`, `Jikz.layout.tree()`. Not an entry of the
 * package: with a bundler or in Node import the subpaths.
 */
export * from './index'
export * as shapes from './shapes'
export * as layout from './layout'
export * as decorations from './decorations'
export * as panzoom from './panzoom'
export * as svg from './svg'
