/**
 * `@ozan.e/jikz/svg` — the layer under `picture()`: the renderer that
 * turns figures, nodes and edges into SVG, and the builder that holds
 * the elements and writes them as a string or as live DOM.
 *
 * ```ts
 * import { circle, point } from '@ozan.e/jikz'
 * import { SVGRenderer } from '@ozan.e/jikz/svg'
 *
 * const r = new SVGRenderer()
 * r.render(circle(point(50, 50), 40), { style: { fill: 'none' } })
 * r.builder.toSVG({ width: 100, height: 100 })
 * ```
 *
 * A picture does more with less; come here for what it has no word for.
 *
 * @module @ozan.e/jikz/svg
 */
export { SVGRenderer } from './render/SVGRenderer'
export type { SVGRendererOptions } from './render/SVGRenderer'
export type { Renderer, GroupOptions } from './render/Renderer'

export { SVGBuilder } from './render/SVGBuilder'
export type { Attrs, SVGChild, SVGHandle, SVGNode, ViewBoxSpec } from './render/SVGBuilder'

// What the renderer keeps its definitions and layers in
export { DefsManager } from './render/DefsManager'
export { LayerStack } from './render/LayerStack'
export { DEFAULT_LAYERS } from './render/Layer'
export type { LayerName } from './render/Layer'

// A style as attributes, or as CSS
export { styleToSVGAttributes, styleToCSSString } from './render/StyleMapper'
export type { SVGAttributes } from './render/StyleMapper'
