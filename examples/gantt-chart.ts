import { picture, point, line, rect, basicShapes } from '@ozan.e/jikz'

// A Gantt chart from a list of tasks. A task says how long it takes and
// what it waits for; when it starts follows from that, so one that takes
// longer pushes everything behind it to the right.

interface Task { name: string; days: number; after?: string[]; team: keyof typeof TEAMS }

const TEAMS = { design: ['#e9d5ff', '#7c3aed'], build: ['#bfdbfe', '#2563eb'], test: ['#fed7aa', '#ea580c'] } as const
const TASKS: Task[] = [
  { name: 'Research', days: 4, team: 'design' },
  { name: 'Design', days: 6, after: ['Research'], team: 'design' },
  { name: 'Server', days: 8, after: ['Research'], team: 'build' },
  { name: 'App', days: 7, after: ['Design'], team: 'build' },
  { name: 'Test', days: 5, after: ['Server', 'App'], team: 'test' },
  { name: 'Release', days: 0, after: ['Test'], team: 'test' },
]
const WEEK = 5 // days
const DAY = 14
const ROW = 32
const BAR = 18
const LEFT = 78
const TOP = 34

export default function render(container: HTMLElement) {
  const ends = new Map<string, number>()
  const plan = TASKS.map((task) => {
    const start = Math.max(0, ...(task.after ?? []).map((name) => ends.get(name)!))
    ends.set(task.name, start + task.days)
    return { ...task, start, end: start + task.days }
  })
  const weeks = Math.ceil((Math.max(...ends.values()) + 1) / WEEK)
  const x = (day: number) => LEFT + day * DAY
  const y = (row: number) => TOP + (row + 0.5) * ROW
  const bottom = TOP + plan.length * ROW

  const pic = picture({ shapes: basicShapes })
  for (let w = 0; w < weeks; w++) {
    if (w % 2 === 0) pic.fill(rect(x(w * WEEK), TOP, WEEK * DAY, bottom - TOP), { style: { fill: '#f1f5f9' } })
    pic.text(point(x((w + 0.5) * WEEK), TOP - 12), `week ${w + 1}`, { style: { fontSize: 11, fill: '#64748b' } })
  }
  pic.draw(line(point(LEFT, TOP), point(x(weeks * WEEK), TOP)), { style: { stroke: '#94a3b8' } })

  // From the end of one task down to the start of the next, behind the bars
  plan.forEach(({ start, days, after = [] }, row) => {
    for (const name of after) {
      const before = plan.findIndex((task) => task.name === name)
      const from = x(plan[before]!.end)
      const down = Math.max(from, x(start)) + (days === 0 ? 0 : 7)
      pic.pen({ style: { stroke: '#64748b', strokeWidth: 1.2, roundedCorners: 3, arrowEnd: 'stealth' } })
        .moveTo(from, y(before)).lineTo(down, y(before)).lineTo(down, y(row) - BAR / 2)
    }
  })

  plan.forEach(({ name, start, end, days, team }, row) => {
    const [fill, stroke] = TEAMS[team]
    pic.text(point(LEFT - 10, y(row)), name, { anchor: 'east', style: { fontSize: 12, fill: '#0f172a' } })
    // A task of no days is a milestone
    pic.node(name, days === 0
      ? { at: point(x(end), y(row)), shape: 'diamond', width: BAR, height: BAR, style: { fill: stroke, stroke } }
      : {
          at: point(x((start + end) / 2), y(row)), shape: 'rectangle', width: days * DAY, height: BAR, text: `${days} days`,
          style: { fill, stroke, strokeWidth: 1.3, roundedCorners: 3 }, textStyle: { fontSize: 10, fill: '#0f172a' },
        })
  })

  pic.mount(container, { fit: true, padding: 10 })
}
