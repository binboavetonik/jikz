import { picture, point, circle, line, rect, basicShapes } from '@ozan.e/jikz'

// A hash table whose buckets are linked lists. The keys are hashed
// here, so the collisions are real: add a word and it finds its bucket.
// A list cell is a node with a second box for the pointer.

const WORDS = ['ant', 'bee', 'cat', 'dog', 'elk', 'fox', 'hen', 'owl']
const BUCKETS = 6
const hash = (word: string) => [...word].reduce((sum, c) => sum + c.charCodeAt(0), 0) % BUCKETS

const ROW = 36
const CELL = 26 // height
const KEY = 46 // width of the key
const POINTER = 22 // width of the pointer

export default function render(container: HTMLElement) {
  const pic = picture({
    shapes: basicShapes,
    every: { edge: { stroke: '#475569', strokeWidth: 1.4, arrowEnd: 'stealth' }, node: { strokeWidth: 1.4 } },
  })
  const mono = { fontSize: 13, fontFamily: 'monospace', fill: '#0f172a' }

  /** A box whose content is an arrow to the next cell, or a stroke through it for none. */
  const pointer = (name: string, x: number, y: number, next: string | undefined) => {
    const box = rect(x - POINTER / 2, y - CELL / 2, POINTER, CELL)
    pic.filldraw(box, { style: { fill: '#f8fafc', stroke: '#475569', strokeWidth: 1.4 } })
    if (next === undefined) {
      pic.draw(line(point(box.x, box.y + CELL), point(box.x + POINTER, box.y)), { style: { stroke: '#94a3b8', strokeWidth: 1.4 } })
    }
    pic.coordinate(name, point(x, y))
  }

  const chains = Array.from({ length: BUCKETS }, (_, i) => WORDS.filter((w) => hash(w) === i))
  chains.forEach((chain, i) => {
    const y = 40 + i * ROW
    pic.text(point(44, y), String(i), { anchor: 'east', style: { ...mono, fill: '#64748b' } })
    pointer(`bucket-${i}`, 64, y, chain[0])
    chain.forEach((word, j) => {
      const x = 140 + j * (KEY + POINTER + 36)
      pic.node(word, {
        at: point(x, y), text: word, shape: 'rectangle', width: KEY, height: CELL,
        style: { fill: '#dbeafe', stroke: '#475569' }, textStyle: mono,
      })
      pointer(`${word}-next`, x + (KEY + POINTER) / 2, y, chain[j + 1])
    })

    const from = [`bucket-${i}`, ...chain.map((w) => `${w}-next`)]
    chain.forEach((word, j) => {
      pic.fill(circle(pic.resolve(from[j]!), 2.8), { style: { fill: '#475569' } })
      pic.edge(from[j]!, `${word}.west`)
    })
  })

  pic.text(point(64, 14), 'buckets', { style: { fontSize: 11, fill: '#64748b' } })
  pic.text(point(151, 14), 'key, next', { style: { fontSize: 11, fill: '#64748b' } })
  pic.mount(container, { fit: true, padding: 12 })
}
