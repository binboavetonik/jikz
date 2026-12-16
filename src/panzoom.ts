/**
 * `@ozan.e/jikz/panzoom` — pan and zoom for a mounted picture.
 *
 * ```ts
 * import { attachPanZoom } from '@ozan.e/jikz/panzoom'
 *
 * pic.mount(container, { fit: true, panZoom: attachPanZoom })
 * ```
 *
 * The functions below it are the arithmetic, without a DOM: screen to
 * drawing and back, and the transform after a step of zoom or pan.
 *
 * @module @ozan.e/jikz/panzoom
 */
export { attachPanZoom, PANZOOM_VIEWPORT_CLASS } from './render/PanZoom'
export type { PanZoomOptions, PanZoomController } from './render/PanZoom'

export {
  IDENTITY_TRANSFORM, meetFit, screenToScene, sceneToScreen, clampScale, zoomAtScreenPoint,
  panByScreenDelta,
} from './render/PanZoom'
export type { ViewTransform, ViewBoxRect, ViewportSize } from './render/PanZoom'
