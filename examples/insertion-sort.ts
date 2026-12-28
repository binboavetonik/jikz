import { picture, point, rect, line } from '@ozan.e/jikz'

// Insertion sort, one swap at a time. The sort runs once and writes
// down every state; the slider picks one, and the drawing shows it.

const VALUES = [5, 2, 7, 1, 8, 3, 6, 4]

interface State { values: number[]; sorted: number; moving?: number; swapped?: boolean }

function insertionSort(input: readonly number[]): State[] {
  const values = [...input]
  const states: State[] = [{ values: [...values], sorted: 1 }]
  for (let i = 1; i < values.length; i++) {
    states.push({ values: [...values], sorted: i, moving: i })
    for (let j = i; j > 0 && values[j - 1]! > values[j]!; j--) {
      ;[values[j - 1], values[j]] = [values[j]!, values[j - 1]!]
      states.push({ values: [...values], sorted: i + 1, moving: j - 1, swapped: true })
    }
  }
  states.push({ values, sorted: values.length })
  return states
}

const BAR = 38
const GAP = 8
const UNIT = 17
const BASE = 176

export default function render(container: HTMLElement) {
  const states = insertionSort(VALUES)
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = '0'
  slider.max = String(states.length - 1)
  slider.value = '10'
  slider.style.width = '100%'
  slider.setAttribute('aria-label', 'Step of the sort')
  const out = document.createElement('div')
  container.append(slider, out)

  const draw = (step: number) => {
    out.innerHTML = ''
    const { values, sorted, moving, swapped } = states[step]!
    const pic = picture()
    const x = (i: number) => 26 + i * (BAR + GAP)

    values.forEach((v, i) => {
      const [fill, stroke] = i === moving ? ['#fdba74', '#ea580c'] : i < sorted ? ['#bbf7d0', '#16a34a'] : ['#e2e8f0', '#94a3b8']
      pic.filldraw(rect(x(i), BASE - v * UNIT, BAR, v * UNIT), { style: { fill, stroke, strokeWidth: 1.4 } })
      pic.text(point(x(i) + BAR / 2, BASE - v * UNIT), String(v), { at: 'north', distance: 3, style: { fontSize: 13, fill: '#0f172a' } })
    })
    pic.draw(line(point(16, BASE), point(x(values.length) + 2, BASE)), { style: { stroke: '#334155', strokeWidth: 1.4 } })

    // Under the bars: the two that have just changed places
    if (moving !== undefined && swapped) {
      const from = point(x(moving + 1) + BAR / 2, BASE + 5)
      pic.edge(from, point(x(moving) + BAR / 2, BASE + 5), { bend: 50, arrowEnd: 'stealth', style: { stroke: '#ea580c', strokeWidth: 1.8 } })
    }

    const text = moving === undefined ? (step === 0 ? 'one value is always in order' : 'sorted')
      : swapped ? `${values[moving]} is smaller than ${values[moving + 1]}: they change places`
      : `next: ${values[moving]}`
    pic.text(point(206, 212), text, { style: { fontSize: 13, fill: '#334155' } })
    pic.mount(out, { width: 412, height: 226 })
  }

  slider.addEventListener('input', () => draw(Number(slider.value)))
  draw(Number(slider.value))
}
