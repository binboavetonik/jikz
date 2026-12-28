import { picture, point, basicShapes } from '@ozan.e/jikz'

// The snake lemma, the best known commutative diagram: what tikz-cd is
// for. The objects are a grid of nodes without a border, the arrows
// edges between them. The connecting map is a pen statement that winds
// between the rows, with a white line under it where it crosses one.

const COL = 95
const ROW = 72
const GRID = [
  [null, '\\ker a', '\\ker b', '\\ker c', null],
  [null, 'A', 'B', 'C', '0'],
  ['0', "A'", "B'", "C'", null],
  [null, '\\operatorname{coker} a', '\\operatorname{coker} b', '\\operatorname{coker} c', null],
]

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: basicShapes, every: { edge: { stroke: '#0f172a', strokeWidth: 1.1 } } })

  // m-<row>-<column>, counted from 1 as TikZ's matrix does
  GRID.forEach((row, i) => row.forEach((math, j) => {
    if (math !== null) {
      pic.node(`m-${i + 1}-${j + 1}`, {
        at: point(40 + j * COL, 30 + i * ROW + (i > 1 ? 14 : 0)), text: math, math: true, shape: 'rectangle',
        width: math.length > 9 ? 64 : math.length > 2 ? 50 : 26, height: 26,
        style: { stroke: 'none' }, textStyle: { fontSize: 15 },
      })
    }
  }))

  const map = (from: string, to: string, label?: string) =>
    pic.edge(`m-${from}`, `m-${to}`, { arrowEnd: 'to', ...(label ? { label: { text: `$${label}$`, style: { fontSize: 12 } } } : {}) })

  // The rows
  map('1-2', '1-3'); map('1-3', '1-4')
  map('2-2', '2-3', 'f'); map('2-3', '2-4', 'g'); map('2-4', '2-5')
  map('3-1', '3-2'); map('3-2', '3-3', "f'"); map('3-3', '3-4', "g'")
  map('4-2', '4-3'); map('4-3', '4-4')

  // The columns
  for (const [j, name] of [[2, 'a'], [3, 'b'], [4, 'c']] as const) {
    map(`1-${j}`, `2-${j}`)
    pic.edge(`m-2-${j}`, `m-3-${j}`, { arrowEnd: 'to', label: { text: `$${name}$`, pos: 0.24, at: 'east', style: { fontSize: 12 } } })
    map(`3-${j}`, `4-${j}`)
  }

  // The snake
  const from = pic.getNode('m-1-4')!.anchor('east')
  const to = pic.getNode('m-4-2')!.anchor('west')
  const right = 40 + 4 * COL + 26
  const left = 14
  const middle = 30 + 1.5 * ROW + 11
  pic.pen({
    style: { stroke: '#dc2626', strokeWidth: 1.6, roundedCorners: 14, arrowEnd: 'to' },
    preactions: [{ stroke: '#ffffff', strokeWidth: 7 }],
  })
    .moveTo(from).lineTo(right, from.y).lineTo(right, middle).lineTo(left, middle).lineTo(left, to.y).lineTo(to)
  pic.text(point(right, (from.y + middle) / 2), '$\\delta$', { at: 'east', distance: 5, style: { fontSize: 15, fill: '#dc2626' } })

  pic.mount(container, { fit: true, padding: 12 })
}
