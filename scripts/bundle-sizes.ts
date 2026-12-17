/**
 * `npm run size`: how large the programs in scripts/bundles.ts are, next
 * to the recorded sizes. `npm run size:update` records the new ones.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { RECORD, TOLERANCE, change, measureAll, type Size } from './bundles'

const update = process.argv.includes('--update')
const recorded: Record<string, Size> = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : {}
const sizes = await measureAll()

const kb = (n: number): string => (n / 1000).toFixed(1).padStart(7)
const pct = (r: number): string => (Number.isFinite(r) ? `${r >= 0 ? '+' : ''}${(r * 100).toFixed(1)}%` : 'new')
console.log(`${'bundle'.padEnd(24)} ${'min kB'.padStart(7)} ${'gzip kB'.padStart(7)}  change (gzip)`)
let outside = 0
for (const [name, now] of Object.entries(sizes)) {
  const was = recorded[name]
  const r = was ? change(was.gzip, now.gzip) : Infinity
  const off = !was || Math.abs(change(was.minified, now.minified)) > TOLERANCE || Math.abs(r) > TOLERANCE
  if (off) outside++
  console.log(`${name.padEnd(24)} ${kb(now.minified)} ${kb(now.gzip)}  ${pct(r)}${off ? '  ← not recorded' : ''}`)
}

if (update) {
  writeFileSync(RECORD, JSON.stringify(sizes, null, 2) + '\n')
  console.log(`\nRecorded in ${RECORD}.`)
} else if (outside) {
  console.log(`\n${outside} changed by more than ${TOLERANCE * 100}%. Look for savings; if the change is worth it, run npm run size:update.`)
}
