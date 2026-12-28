import { picture, point, rect, line } from '@ozan.e/jikz'

// A 2D convolution, one step at a time: the kernel lies on a window of
// the input, and the sum of the nine products is one cell of the output.
// This kernel finds vertical edges, and the input has one.

const INPUT = [
  [2, 2, 2, 0, 0],
  [2, 2, 2, 0, 0],
  [2, 2, 1, 0, 0],
  [2, 2, 1, 0, 0],
  [2, 2, 2, 0, 0],
]
const KERNEL = [[1, 0, -1], [1, 0, -1], [1, 0, -1]]
const SIZE = INPUT.length - KERNEL.length + 1
const CELL = 36

const output = (r: number, c: number) =>
  KERNEL.reduce((sum, row, i) => sum + row.reduce((s, k, j) => s + k * INPUT[r + i]![c + j]!, 0), 0)

export default function render(container: HTMLElement) {
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = '0'
  slider.max = String(SIZE * SIZE - 1)
  slider.value = '4'
  slider.style.width = '100%'
  slider.setAttribute('aria-label', 'Position of the kernel')
  const out = document.createElement('div')
  container.append(slider, out)

  const draw = (step: number) => {
    out.innerHTML = ''
    const pic = picture()
    const r = Math.floor(step / SIZE)
    const c = step % SIZE
    const inputAt = point(20, 34)
    const outputAt = point(316, 70)

    const cell = (at: { x: number; y: number }, i: number, j: number, text: string, fill: string) => {
      const box = rect(at.x + j * CELL, at.y + i * CELL, CELL, CELL)
      pic.filldraw(box, { style: { fill, stroke: '#94a3b8' } })
      pic.text(box.center, text, { style: { fontSize: 13, fill: '#0f172a' } })
    }

    INPUT.forEach((row, i) => row.forEach((v, j) => {
      cell(inputAt, i, j, String(v), ['#ffffff', '#e2e8f0', '#cbd5e1'][v]!)
    }))
    for (let i = 0; i < SIZE * SIZE; i++) {
      const row = Math.floor(i / SIZE)
      const v = output(row, i % SIZE)
      // Not reached yet: empty
      cell(outputAt, row, i % SIZE, i <= step ? String(v) : '', i === step ? '#fdba74' : i < step ? '#ffedd5' : '#ffffff')
    }

    // The window, its weights small in the corners, and where it goes
    const window = rect(inputAt.x + c * CELL, inputAt.y + r * CELL, 3 * CELL, 3 * CELL)
    const target = rect(outputAt.x + c * CELL, outputAt.y + r * CELL, CELL, CELL)
    pic.filldraw(window, { style: { fill: '#f97316', fillOpacity: 0.18, stroke: '#ea580c', strokeWidth: 2.5 } })
    KERNEL.forEach((row, i) => row.forEach((k, j) => {
      pic.text(point(window.x + (j + 1) * CELL - 3, window.y + (i + 1) * CELL - 5), `×${k}`.replace('-', '−'),
        { anchor: 'east', style: { fontSize: 7.5, fill: '#9a3412' } })
    }))
    for (const [from, to] of [
      [point(window.x + window.width, window.y), point(target.x, target.y)],
      [point(window.x + window.width, window.y + window.height), point(target.x, target.y + CELL)],
    ] as const) pic.draw(line(from, to), { style: { stroke: '#ea580c', dash: 'dashed' } })
    pic.draw(target, { style: { stroke: '#ea580c', strokeWidth: 2.5 } })

    const caption = { style: { fontSize: 12, fill: '#475569' } }
    pic.text(point(110, 18), 'input 5 × 5', caption)
    pic.text(point(370, 54), 'output 3 × 3', caption)
    const column = (j: number) => KERNEL.map((_, i) => INPUT[r + i]![c + j]!).join(' + ')
    pic.text(point(220, 236), `(${column(0)}) − (${column(2)}) = ${output(r, c)}`, { style: { fontSize: 13, fill: '#9a3412' } })

    pic.mount(out, { width: 440, height: 252 })
  }

  slider.addEventListener('input', () => draw(Number(slider.value)))
  draw(Number(slider.value))
}
