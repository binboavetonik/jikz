/** What the page and the frame that runs the code say to each other. */
export type ToFrame = { type: 'run'; id: number; source: string }
export type FromFrame =
  | { type: 'ready' }
  /** `svg` is the first drawing, as a document of its own. */
  | { type: 'drawn'; id: number; svg: string | null }
  /** `id` is absent for what goes wrong later, in a handler. */
  | { type: 'error'; id?: number; message: string }
  | { type: 'log'; text: string }
