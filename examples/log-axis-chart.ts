import { picture, point } from '@ozan.e/jikz'
import { chart } from '@ozan.e/jikz-dataviz'

// Logarithmic axes — TikZ's `logarithmic` with `exponential
// steps`: positions are linear in log10, major ticks at the decades
// with 2…9 as minor ticks and a minor grid, and the domain widened to
// whole decades. On a linear axis these three scaling laws would be one
// flat line and one wall; here the power laws n² and 2n are straight
// lines, whose slope is the exponent, and n log n bends between them.

const N = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]
const law = (f: (n: number) => number) => N.map((n) => [n, f(n)] as [number, number])

export default function render(container: HTMLElement) {
  const pic = picture()

  chart(pic, {
    at: point(60, 220),
    width: 340,
    height: 180,
    x: { label: 'n', logarithmic: true },
    y: { label: 'steps', logarithmic: true, grid: 'both' },
    series: [
      { data: law((n) => n * Math.log2(n) + 1), label: 'n log n + 1', marks: 'o' },
      { data: law((n) => n * n), label: 'n²', marks: 'square' },
      { data: law((n) => 2 * n), label: '2n', marks: 'cross' },
    ],
    legend: { place: 'northWestInside' },
  })

  pic.mount(container, { fit: true, padding: 12 })
}
