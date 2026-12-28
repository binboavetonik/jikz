<script setup lang="ts">
/**
 * An editor beside what its code draws. The code runs in a sandboxed
 * frame (playground/runtime.ts), because a link can carry anybody's:
 * `#code=…` is a shared drawing, `#example=…` one of the gallery's.
 * Editor and frame are loaded here only, when the page is opened.
 */
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { EditorView } from 'codemirror'
import { demos, CATEGORY_INFO } from '../../../examples/manifest'
import { STARTER } from '../playground/starter'
import { decode, encode } from '../playground/share'
import type { FromFrame, ToFrame } from '../playground/protocol'

const DRAFT = 'jikz-playground'
const groups = CATEGORY_INFO.map(([key, title]) => ({ title, demos: demos.filter((d) => d.category === key) }))

const editorEl = ref<HTMLElement>()
const frameEl = ref<HTMLIFrameElement>()
const view = shallowRef<EditorView>()
const frameDoc = ref<string>()
let frameHtml = ''
const picked = ref('')
const error = ref('')
const logs = ref<string[]>([])
const svg = ref<string | null>(null)
const note = ref('')

// ── the frame ───────────────────────────────────────────────────────────
let ready = false
let runId = 0
let loads = 0
let runTimer: ReturnType<typeof setTimeout> | undefined
let noteTimer: ReturnType<typeof setTimeout> | undefined

function openFrame() {
  ready = false
  loads = 0
  frameDoc.value = frameHtml
}

function run() {
  // Closed by onFrameLoad: a new one says when it is ready, and then this runs.
  if (frameHtml && !frameDoc.value) return openFrame()
  if (!ready || !view.value) return
  logs.value = []
  const message: ToFrame = { type: 'run', id: ++runId, source: view.value.state.doc.toString() }
  frameEl.value?.contentWindow?.postMessage(message, '*')
}

function onMessage(e: MessageEvent<FromFrame>) {
  if (!frameEl.value || e.source !== frameEl.value.contentWindow) return
  const m = e.data
  if (m.type === 'ready') {
    ready = true
    run()
  } else if (m.type === 'log') {
    logs.value = [...logs.value.slice(-49), m.text]
  } else if (m.type === 'error') {
    if (m.id === undefined || m.id === runId) error.value = m.message
  } else if (m.type === 'drawn' && m.id === runId) {
    error.value = ''
    svg.value = m.svg
  }
}

/** The frame loads once; a second time, the code has sent it somewhere else. */
function onFrameLoad() {
  if (!frameDoc.value || ++loads === 1) return
  ready = false
  frameDoc.value = undefined
  error.value = 'Stopped: the code tried to open another page. Change it to go on.'
}

// ── the code ────────────────────────────────────────────────────────────
let setting = false
function setCode(source: string) {
  const v = view.value
  if (!v) return
  setting = true
  // A change like any other, so that undo brings back what was there.
  v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: source }, selection: { anchor: 0 }, scrollIntoView: true })
  setting = false
  svg.value = null
  run()
}

const store = {
  get: () => { try { return localStorage.getItem(DRAFT) } catch { return null } },
  set: (s: string) => { try { localStorage.setItem(DRAFT, s) } catch { /* private window */ } },
}

// Safari throws at more than 100 of these in 10 seconds; the drawing goes on without.
const setHash = (hash: string) => {
  try { history.replaceState(history.state, '', location.pathname + location.search + hash) } catch { /* the old address stays */ }
}

function onEdit(source: string) {
  if (setting) return
  store.set(source)
  picked.value = ''
  // The link no longer says what is here: a reload is to find the draft.
  if (location.hash) setHash('')
  clearTimeout(runTimer)
  runTimer = setTimeout(run, 250)
}

/** The code the address names, if it names any. */
async function fromHash(): Promise<string | undefined> {
  const [, key, value] = /^#(code|example)=(.+)$/.exec(location.hash) ?? []
  picked.value = ''
  if (key === 'example') {
    const demo = demos.find((d) => d.id === value)
    if (demo) picked.value = demo.id
    else say('There is no example of that name')
    return demo && demo.source + '\n'
  }
  if (key === 'code') {
    try {
      return await decode(value!)
    } catch {
      say('This link is damaged: its code cannot be read')
    }
  }
}

async function onHash() {
  const source = await fromHash()
  if (source !== undefined) setCode(source)
}

function pick() {
  const demo = demos.find((d) => d.id === picked.value)
  if (!demo) return
  setHash(`#example=${demo.id}`)
  setCode(demo.source + '\n')
}

// ── taking it away ──────────────────────────────────────────────────────
function say(text: string) {
  note.value = text
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => (note.value = ''), 4000)
}

async function share() {
  if (!view.value) return
  const hash = `#code=${await encode(view.value.state.doc.toString())}`
  setHash(hash)
  try {
    await navigator.clipboard.writeText(location.origin + location.pathname + location.search + hash)
    say('Link copied')
  } catch {
    say('The link is in the address bar')
  }
}

function download() {
  if (!svg.value) return
  const url = URL.createObjectURL(new Blob([svg.value], { type: 'image/svg+xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${picked.value || 'drawing'}.svg`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ── coming and going ────────────────────────────────────────────────────
let gone = false
onMounted(async () => {
  addEventListener('message', onMessage)
  addEventListener('hashchange', onHash)
  const first = (await fromHash()) ?? store.get() ?? STARTER
  try {
    const [{ createEditor }, frame] = await Promise.all([import('../playground/editor'), import('virtual:playground-frame')])
    if (gone) return
    view.value = createEditor(editorEl.value!, first, onEdit)
    frameHtml = frame.default
    openFrame()
  } catch {
    error.value = 'The playground could not be loaded. Reload to try again.'
  }
})
onBeforeUnmount(() => {
  gone = true
  removeEventListener('message', onMessage)
  removeEventListener('hashchange', onHash)
  clearTimeout(runTimer)
  clearTimeout(noteTimer)
  view.value?.destroy()
})
</script>

<template>
  <div class="jz-play">
    <header class="jz-playbar">
      <h1>Playground</h1>
      <select v-model="picked" aria-label="Open an example" @change="pick">
        <option value="" disabled>Open an example…</option>
        <optgroup v-for="g in groups" :key="g.title" :label="g.title">
          <option v-for="d in g.demos" :key="d.id" :value="d.id">{{ d.title }}</option>
        </optgroup>
      </select>
      <button type="button" @click="setHash(''); picked = ''; setCode(STARTER)">Start over</button>
      <span class="jz-note" role="status">{{ note }}</span>
      <button type="button" :disabled="!svg" @click="download">Download SVG</button>
      <button type="button" class="jz-primary" @click="share">Share</button>
    </header>
    <div class="jz-panes">
      <div ref="editorEl" class="jz-editor"></div>
      <div class="jz-result">
        <iframe
          v-if="frameDoc"
          ref="frameEl"
          sandbox="allow-scripts"
          :srcdoc="frameDoc"
          title="The drawing"
          @load="onFrameLoad"
        ></iframe>
        <p v-else-if="!error" class="jz-wait">Loading…</p>
        <pre v-if="logs.length" class="jz-log">{{ logs.join('\n') }}</pre>
        <pre v-if="error" class="jz-problem" role="alert">{{ error }}</pre>
      </div>
    </div>
  </div>
</template>
