import { picture, point, basicShapes } from '@ozan.e/jikz'

// Dijkstra's algorithm, step by step. The algorithm runs once and
// notes what it knows after each city it settles; the slider picks a
// step, and the drawing is a function of it.

const AT: Record<string, [x: number, y: number]> = {
  A: [40, 120], B: [140, 45], C: [140, 195], D: [260, 45], E: [260, 195], F: [365, 120],
}
const ROADS: [a: string, b: string, length: number][] = [
  ['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 5], ['C', 'D', 8], ['C', 'E', 10], ['D', 'E', 2], ['D', 'F', 6], ['E', 'F', 3],
]

interface Step { settled: string[]; distance: Record<string, number>; before: Record<string, string> }

function dijkstra(start: string): Step[] {
  const distance: Record<string, number> = { [start]: 0 }
  const before: Record<string, string> = {}
  const settled: string[] = []
  const steps: Step[] = [{ settled: [], distance: { ...distance }, before: {} }]
  while (settled.length < Object.keys(AT).length) {
    const next = Object.keys(distance).filter((n) => !settled.includes(n)).sort((a, b) => distance[a]! - distance[b]!)[0]
    if (next === undefined) break // the rest cannot be reached
    settled.push(next)
    for (const [a, b, length] of ROADS) {
      const other = a === next ? b : b === next ? a : undefined
      if (other === undefined || settled.includes(other)) continue
      const through = distance[next]! + length
      if (through < (distance[other] ?? Infinity)) {
        distance[other] = through
        before[other] = next
      }
    }
    steps.push({ settled: [...settled], distance: { ...distance }, before: { ...before } })
  }
  return steps
}

export default function render(container: HTMLElement) {
  const steps = dijkstra('A')
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = '0'
  slider.max = String(steps.length - 1)
  slider.value = slider.max
  slider.style.width = '100%'
  slider.setAttribute('aria-label', 'Step of the algorithm')
  const out = document.createElement('div')
  container.append(slider, out)

  const draw = (n: number) => {
    out.innerHTML = ''
    const { settled, distance, before } = steps[n]!
    const pic = picture({ shapes: basicShapes })

    // The way back from F, once F is settled
    const route = new Set<string>()
    if (settled.includes('F')) for (let c = 'F'; before[c]; c = before[c]!) route.add(c + before[c]!)

    for (const [name, [x, y]] of Object.entries(AT)) {
      const done = settled.includes(name)
      const current = done && settled[settled.length - 1] === name
      const seen = distance[name] !== undefined
      pic.node(name, {
        at: point(x, y), text: name, shape: 'circle', width: 34, height: 34,
        style: { fill: done ? '#bbf7d0' : seen ? '#fef08a' : '#ffffff', stroke: current ? '#dc2626' : '#334155', strokeWidth: current ? 2.6 : 1.4 },
        textStyle: { fill: '#0f172a' },
        labels: [{ text: String(distance[name] ?? '∞'), at: y > 150 ? 'south' : 'north', style: { fontSize: 13, fontWeight: 'bold', fill: '#b45309' } }],
      })
    }
    for (const [a, b, length] of ROADS) {
      const used = route.has(a + b) || route.has(b + a)
      // Green: the best way known so far to one of its ends
      const best = before[a] === b || before[b] === a
      pic.edge(a, b, {
        label: { text: String(length), style: { fontSize: 11, fill: '#475569' } },
        style: used ? { stroke: '#dc2626', strokeWidth: 3.2 } : best ? { stroke: '#16a34a', strokeWidth: 2.2 } : { stroke: '#94a3b8', strokeWidth: 1.4 },
      })
    }

    const last = settled[settled.length - 1]
    const caption = last === undefined ? 'A is 0 away; nothing else is known'
      : last === 'F' ? `The shortest way from A to F is ${distance.F}`
      : `Settle ${last}, at ${distance[last]}, and look at its neighbours`
    pic.text(point(202, 252), caption, { style: { fontSize: 12, fill: '#334155' } })
    pic.mount(out, { width: 405, height: 268 })
  }

  slider.addEventListener('input', () => draw(Number(slider.value)))
  draw(Number(slider.value))
}
