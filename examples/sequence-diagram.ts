import { picture, point, line, rect, basicShapes } from '@ozan.e/jikz'

// A UML sequence diagram from a list of messages: each one is a row,
// so that a new message moves everything below it down. A reply is
// dashed, and a message to oneself is a loop.

const ACTORS = ['Browser', 'API', 'Cache', 'Database']
const MESSAGES: { from: string; to: string; text: string; reply?: boolean }[] = [
  { from: 'Browser', to: 'API', text: 'GET /orders/42' },
  { from: 'API', to: 'Cache', text: 'get order:42' },
  { from: 'Cache', to: 'API', text: 'nothing', reply: true },
  { from: 'API', to: 'Database', text: 'SELECT order 42' },
  { from: 'Database', to: 'API', text: 'one row', reply: true },
  { from: 'API', to: 'API', text: 'to JSON' },
  { from: 'API', to: 'Cache', text: 'set order:42' },
  { from: 'API', to: 'Browser', text: '200 OK', reply: true },
]
/** When each is at work, from message to message. */
const ACTIVE: [actor: string, first: number, last: number][] = [['API', 0, 7], ['Cache', 1, 2], ['Database', 3, 4]]
/** Only if the cache has nothing. */
const OPTIONAL = { first: 3, last: 6, text: 'cache miss' }

const GAP = 130
const ROW = 36
const BAR = 5 // half its width

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: basicShapes, every: { edge: { stroke: '#334155', strokeWidth: 1.3 } } })
  const x = (actor: string) => 60 + ACTORS.indexOf(actor) * GAP
  // Room above the optional part, for its tag
  const y = (row: number) => 78 + row * ROW + (row >= OPTIONAL.first ? 16 : 0)
  const bottom = y(MESSAGES.length - 1) + 26

  // The frame lies under everything
  const frame = rect(x('API') - 26, y(OPTIONAL.first) - 38, 2 * GAP + 48, (OPTIONAL.last - OPTIONAL.first) * ROW + 50)
  pic.filldraw(frame, { style: { fill: '#f8fafc', stroke: '#94a3b8' } })

  for (const actor of ACTORS) {
    pic.draw(line(point(x(actor), 34), point(x(actor), bottom)), { style: { stroke: '#94a3b8', dash: 'dashed' } })
    pic.node(actor, {
      at: point(x(actor), 24), text: actor, shape: 'rectangle', width: 84, height: 28,
      style: { fill: '#dbeafe', stroke: '#2563eb', strokeWidth: 1.4, roundedCorners: 4 }, textStyle: { fontSize: 12, fill: '#1e3a8a' },
    })
  }
  for (const [actor, first, last] of ACTIVE) {
    pic.filldraw(rect(x(actor) - BAR, y(first), 2 * BAR, y(last) - y(first)), { style: { fill: '#bfdbfe', stroke: '#2563eb' } })
  }

  pic.node('opt', {
    at: point(frame.x, frame.y), anchor: 'north west', text: `opt [${OPTIONAL.text}]`, shape: 'rectangle', height: 16,
    style: { fill: '#e2e8f0', stroke: '#94a3b8' }, textStyle: { fontSize: 9, fill: '#334155' },
  })

  // A message runs from bar to bar, or to the bare line of one not at work
  const side = (actor: string, row: number, towards: number) =>
    x(actor) + (ACTIVE.some(([a, first, last]) => a === actor && first <= row && row <= last) ? Math.sign(towards) * BAR : 0)
  MESSAGES.forEach(({ from, to, text, reply }, row) => {
    const textStyle = { fontSize: 11, fill: '#0f172a' }
    if (from === to) {
      const right = x(from) + BAR
      pic.pen({ style: { stroke: '#334155', strokeWidth: 1.3, roundedCorners: 3, arrowEnd: 'stealth' } })
        .moveTo(right, y(row) - 8).lineTo(right + 24, y(row) - 8).lineTo(right + 24, y(row) + 8).lineTo(right, y(row) + 8)
      pic.text(point(right + 24, y(row)), text, { at: 'east', distance: 6, style: textStyle })
      return
    }
    const way = x(to) - x(from)
    pic.edge(point(side(from, row, way), y(row)), point(side(to, row, -way), y(row)), {
      arrowEnd: reply ? 'to' : 'stealth',
      style: reply ? { dash: 'dashed' } : {},
    })
    // Over the first gap, clear of the lifelines a long message crosses
    pic.text(point(x(from) + Math.sign(way) * GAP / 2, y(row)), text, { at: 'north', distance: 3, style: textStyle })
  })

  pic.mount(container, { fit: true, padding: 12 })
}
