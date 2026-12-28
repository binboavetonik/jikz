import { picture, point, line, rect } from '@ozan.e/jikz'

// A timing diagram from strings, one letter for each clock cycle: 0 and
// 1 are levels, any other letter is a value on a bus, and a dot is a
// value nobody may read. Data moves at the end of a cycle in which both
// `valid` and `ready` are high; those cycles are found, not marked by hand.

const CLOCK = 'clk'
const SIGNALS: Record<string, string> = {
  valid: '01111100',
  ready: '00110110',
  data: '.AABCC..',
}
const CYCLES = SIGNALS.valid!.length
const WIDTH = 46 // of a cycle
const HIGH = 22 // a level's height
const ROW = 46
const SLOPE = 5 // how long a change takes
const LEFT = 64

export default function render(container: HTMLElement) {
  const pic = picture()
  const x = (cycle: number) => LEFT + cycle * WIDTH
  const rows = [CLOCK, ...Object.keys(SIGNALS)]
  const low = (row: number) => 52 + row * ROW
  const bottom = low(rows.length - 1) + 12
  const ink = { stroke: '#1e3a8a', strokeWidth: 1.7 }

  for (let c = 0; c < CYCLES; c++) {
    if (SIGNALS.valid![c] === '1' && SIGNALS.ready![c] === '1') {
      pic.fill(rect(x(c), 18, WIDTH, bottom - 18), { style: { fill: '#bbf7d0', fillOpacity: 0.6 } })
    }
    pic.draw(line(point(x(c), 18), point(x(c), bottom)), { style: { stroke: '#cbd5e1', dash: 'dashed' } })
    pic.text(point(x(c) + WIDTH / 2, 10), String(c), { style: { fontSize: 10, fill: '#64748b' } })
  }
  rows.forEach((name, row) => {
    pic.text(point(LEFT - 10, low(row) - HIGH / 2), name, { anchor: 'east', style: { fontSize: 13, fontFamily: 'monospace', fill: '#0f172a' } })
  })

  // The clock is up for the first half of every cycle
  const clock = pic.pen({ style: ink }).moveTo(x(0), low(0))
  for (let c = 0; c < CYCLES; c++) {
    clock.lineTo(x(c), low(0) - HIGH).lineTo(x(c) + WIDTH / 2, low(0) - HIGH).lineTo(x(c) + WIDTH / 2, low(0)).lineTo(x(c + 1), low(0))
  }

  Object.values(SIGNALS).forEach((signal, i) => {
    const base = low(i + 1)
    // The stretches in which nothing changes: "0111" is 0 once and 1 for three cycles
    let from = 0
    let level: ReturnType<typeof pic.pen> | undefined
    for (const { 0: { length }, 1: value } of signal.matchAll(/(.)\1*/g)) {
      const [start, end] = [x(from), x(from + length)]
      from += length
      if (value === '0' || value === '1') {
        const y = base - Number(value) * HIGH
        level = level ? level.lineTo(start + SLOPE, y).lineTo(end, y) : pic.pen({ style: ink }).moveTo(start, y).lineTo(end, y)
        continue
      }
      // A value on a bus: a box that opens and closes to a point
      const middle = base - HIGH / 2
      const known = value !== '.'
      pic.pen({ style: { ...ink, fill: known ? '#dbeafe' : '#e2e8f0' } })
        .moveTo(start, middle).lineTo(start + SLOPE, base - HIGH).lineTo(end - SLOPE, base - HIGH)
        .lineTo(end, middle).lineTo(end - SLOPE, base).lineTo(start + SLOPE, base).close()
      if (known) pic.text(point((start + end) / 2, middle), value!, { style: { fontSize: 13, fill: '#1e3a8a' } })
    }
  })

  pic.text(point(x(CYCLES / 2), bottom + 14), 'green: valid and ready, a value moves', { style: { fontSize: 11, fill: '#166534' } })
  pic.mount(container, { fit: true, padding: 10 })
}
