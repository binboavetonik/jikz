import { picture, point, rect, basicShapes } from '@ozan.e/jikz'

// Scaled dot-product attention on three words, with the numbers worked
// out here: change X or a weight matrix and every shade follows. A
// matrix is drawn as its cells, inside an empty node that gives the
// edges a border to stop at.

type Matrix = number[][]
const times = (a: Matrix, b: Matrix): Matrix => a.map((row) => b[0]!.map((_, j) => row.reduce((s, v, k) => s + v * b[k]![j]!, 0)))
const transpose = (a: Matrix): Matrix => a[0]!.map((_, j) => a.map((row) => row[j]!))
const softmax = (row: number[]) => {
  const e = row.map(Math.exp)
  const sum = e.reduce((a, b) => a + b)
  return e.map((v) => v / sum)
}

const WORDS = ['the', 'cat', 'sat']
const X: Matrix = [[1, 0, 0.2, 0.1], [0.1, 1, 0.8, 0], [0, 0.7, 0.2, 1]]
const Wq: Matrix = [[1, 0, 0.3], [0, 1.6, 0.2], [0.2, 1, 0], [0, 1.2, 1]]
const Wk: Matrix = [[1.2, 0, 0], [0, 1.8, 0.2], [0.3, 1, 0.1], [0, 0.2, 1.4]]
const Wv: Matrix = [[0.2, 0.9, 0.1], [0.9, 0.1, 0.4], [0.3, 0.2, 0.8], [0.1, 0.7, 0.6]]

const Q = times(X, Wq)
const K = times(X, Wk)
const V = times(X, Wv)
const A = times(Q, transpose(K)).map((row) => softmax(row.map((v) => v / Math.sqrt(3))))
const Z = times(A, V)

export default function render(container: HTMLElement) {
  const pic = picture({ shapes: basicShapes, every: { edge: { stroke: '#64748b', strokeWidth: 1.3 } } })

  const draw = (name: string, m: Matrix, cx: number, cy: number, cell: number, color: string, numbers = false) => {
    const width = m[0]!.length * cell
    const height = m.length * cell
    const max = Math.max(...m.flat())
    m.forEach((row, i) => row.forEach((v, j) => {
      const x = cx - width / 2 + j * cell
      const y = cy - height / 2 + i * cell
      pic.filldraw(rect(x, y, cell, cell), { style: { fill: color, fillOpacity: 0.08 + 0.8 * (v / max), stroke: '#ffffff', strokeWidth: 1 } })
      if (numbers) pic.text(point(x + cell / 2, y + cell / 2), v.toFixed(2), { style: { fontSize: 11, fill: v / max > 0.6 ? '#ffffff' : '#0f172a' } })
    }))
    pic.node(name, { at: point(cx, cy), shape: 'rectangle', width, height, outerSep: 3, style: { stroke: color, strokeWidth: 1.4 } })
  }

  draw('X', X, 80, 150, 17, '#475569')
  draw('Q', Q, 215, 50, 17, '#7c3aed')
  draw('K', K, 215, 150, 17, '#d97706')
  draw('V', V, 215, 250, 17, '#0891b2')
  draw('A', A, 365, 100, 34, '#dc2626', true)
  draw('Z', Z, 500, 250, 17, '#0891b2')

  // What the rows are, and in the weights the columns too
  WORDS.forEach((word, i) => {
    pic.text(point(46, 133 + 17 * i), word, { at: 'west', distance: 6, style: { fontSize: 11 } })
    pic.text(point(416, 66 + 34 * i), word, { at: 'east', distance: 7, style: { fontSize: 11 } })
    pic.text(point(331 + 34 * i, 49), word, { at: 'north', distance: 5, style: { fontSize: 11 } })
  })
  for (const name of ['X', 'Q', 'K', 'V', 'Z']) {
    pic.text(pic.getNode(name)!.anchor('north'), `$${name}$`, { at: 'north', distance: 3, style: { fontSize: 14 } })
  }

  pic.edge('X', 'Q', { arrowEnd: 'stealth', label: '$W^Q$' })
  pic.edge('X', 'K', { arrowEnd: 'stealth', label: '$W^K$' })
  pic.edge('X', 'V', { arrowEnd: 'stealth', label: { text: '$W^V$', swap: true } })
  pic.edge('Q.east', 'A.west', { arrowEnd: 'stealth', out: 0, in: 180 })
  pic.edge('K.east', 'A.west', { arrowEnd: 'stealth', out: 0, in: 180 })

  // The weights times the values
  pic.node('mul', { at: point(365, 250), shape: 'circle', width: 22, height: 22, text: '×', style: { stroke: '#64748b', fill: '#ffffff' } })
  pic.edge('A', 'mul', { arrowEnd: 'stealth', label: { text: '$\\mathrm{softmax}\\!\\left(\\frac{QK^{\\mathsf T}}{\\sqrt{d_k}}\\right)$', at: 'east', distance: 18 } })
  pic.edge('V', 'mul', { arrowEnd: 'stealth' })
  pic.edge('mul', 'Z', { arrowEnd: 'stealth' })

  pic.mount(container, { fit: true, padding: 12 })
}
