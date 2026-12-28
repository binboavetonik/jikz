/**
 * The inside of the playground's frame. plugin.ts bundles it, with jikz
 * from the live source, to one script that Playground.vue puts in a
 * sandboxed frame: a shared link is somebody else's code, and there it
 * has an origin of its own and no network.
 */
import katex from 'katex'
import 'katex/dist/katex.min.css'
import * as jikz from '@ozan.e/jikz'
import * as shapes from '@ozan.e/jikz/shapes'
import * as layout from '@ozan.e/jikz/layout'
import * as decorations from '@ozan.e/jikz/decorations'
import * as styles from '@ozan.e/jikz/styles'
import * as panzoom from '@ozan.e/jikz/panzoom'
import * as svg from '@ozan.e/jikz/svg'
import * as circuits from '@ozan.e/jikz/circuits'
import * as gates from '@ozan.e/jikz/gates'
import * as petri from '@ozan.e/jikz/petri'
import * as angles from '@ozan.e/jikz/angles'
import * as automata from '@ozan.e/jikz/automata'
import * as er from '@ozan.e/jikz/er'
import * as turtle from '@ozan.e/jikz/turtle'
import * as spy from '@ozan.e/jikz/spy'
import * as projection from '@ozan.e/jikz/projection'
import * as mindmap from '@ozan.e/jikz/mindmap'
import * as dataviz from '@ozan.e/jikz-dataviz'
import { compile } from './compile'
import type { FromFrame, ToFrame } from './protocol'

const subpaths = { shapes, layout, decorations, styles, panzoom, svg, circuits, gates, petri, angles, automata, er, turtle, spy, projection, mindmap }
const MODULES = new Map<string, unknown>([
  ['@ozan.e/jikz', jikz],
  ...Object.entries(subpaths).map(([name, module]) => [`@ozan.e/jikz/${name}`, module] as [string, unknown]),
  ['@ozan.e/jikz-dataviz', dataviz],
  ['katex', { __esModule: true, default: katex }],
])

const load = (name: string): unknown => {
  const module = MODULES.get(name)
  if (!module) throw new Error(`Cannot import '${name}'. There are: ${[...MODULES.keys()].join(', ')}`)
  return module
}

const send = (message: FromFrame) => parent.postMessage(message, '*')

/** How long loops may go on, in ms, before the page gets a turn again. */
const BUDGET = 2000
let since: number | undefined
function tick(): void {
  if (since === undefined) {
    since = performance.now()
    setTimeout(() => (since = undefined))
  } else if (performance.now() - since > BUDGET) {
    throw new Error(`Stopped: a loop ran for more than ${BUDGET / 1000} seconds`)
  }
}

/**
 * The line in the editor: `new Function` puts two of its own before the
 * code. Safari leaves the file out of the stack, and has the line of code
 * that is in no file on the error.
 */
function lineOf(error: unknown): string {
  if (!(error instanceof Error)) return ''
  const { line, sourceURL } = error as Error & { line?: number; sourceURL?: string }
  const at = Number(/playground\.js:(\d+)/.exec(error.stack ?? '')?.[1] ?? (sourceURL ? 0 : line))
  return at > 2 ? ` (line ${at - 2})` : ''
}
const describe = (error: unknown) => (error instanceof Error ? error.message : String(error)) + lineOf(error)

function draw(source: string, into: HTMLElement): void {
  const exports: { default?: unknown } = {}
  new Function('require', 'exports', '__tick', `${compile(source)}\n//# sourceURL=playground.js`)(load, exports, tick)
  const made = exports.default
  if (typeof made === 'function') made(into)
  else if (typeof made === 'string') into.innerHTML = made
  else if (made instanceof jikz.Picture) made.mount(into, { fit: true, padding: 12 })
  if (!into.hasChildNodes()) {
    throw new Error('Nothing to show: export a picture, an SVG string or a function that draws into its container, as `export default`')
  }
}

let shown: HTMLElement | undefined

function run({ id, source }: ToFrame): void {
  // In the document, so that what measures itself can; out of sight until it is done.
  const next = document.createElement('div')
  next.className = 'drawing pending'
  document.body.append(next)
  try {
    draw(source, next)
  } catch (error) {
    // The last drawing stays while the code is being typed.
    next.remove()
    send({ type: 'error', id, message: describe(error) })
    return
  }
  shown?.remove()
  shown = next
  next.classList.remove('pending')
  const first = next.querySelector('svg')
  send({ type: 'drawn', id, svg: first && new XMLSerializer().serializeToString(first) })
}

jikz.setDefaultMathRenderer(jikz.katexAdapter(katex))

const log = console.log
console.log = (...args: unknown[]) => {
  log(...args)
  send({ type: 'log', text: args.map((a) => (typeof a === 'string' ? a : typeof a === 'object' && a !== null ? JSON.stringify(a) : String(a))).join(' ') })
}
addEventListener('error', (e) => send({ type: 'error', message: describe(e.error ?? e.message) }))
addEventListener('unhandledrejection', (e) => send({ type: 'error', message: describe(e.reason) }))
addEventListener('message', (e: MessageEvent<ToFrame>) => {
  if (e.source === parent && e.data?.type === 'run') run(e.data)
})
send({ type: 'ready' })
