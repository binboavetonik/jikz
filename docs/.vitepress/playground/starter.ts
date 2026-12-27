/** What the playground opens with: the README's quick start. */
export const STARTER = `import { picture, point, basicShapes } from '@ozan.e/jikz'

// Change something: the drawing follows.
export default picture({
  shapes: basicShapes,
  every: { node: { fill: '#dbeafe', stroke: '#2563eb' } },
})
  .node('idle', { at: point(60, 60), shape: 'circle', text: 'idle' })
  .node('busy', { rightOf: 'idle', distance: 110, shape: 'circle', text: 'busy' })
  .edge('idle', 'busy', { bend: 25, arrowEnd: 'stealth', label: 'start' })
  .edge('busy', 'idle', { bend: 25, arrowEnd: 'stealth', label: 'done' })
`
