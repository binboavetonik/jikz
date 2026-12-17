/**
 * The subpaths of the package and the file that lists what each one
 * exports. From here come the entries of the build (vite.config.ts), the
 * API report, and the `jikz` aliases by which the examples, tests and
 * docs site reach the LIVE source. package.json and tsconfig.json spell
 * them out again; test/build/entry-points.test.ts compares.
 */
import { resolve } from 'node:path'

export const SUBPATHS: Record<string, string> = {
  shapes: 'src/shapes.ts',
  layout: 'src/layout/index.ts',
  decorations: 'src/decorations.ts',
  styles: 'src/render/presets.ts',
  panzoom: 'src/panzoom.ts',
  svg: 'src/svg.ts',
  circuits: 'src/ext/circuits/index.ts',
  gates: 'src/ext/gates/index.ts',
  petri: 'src/ext/petri/index.ts',
  angles: 'src/ext/angles/index.ts',
  automata: 'src/ext/automata/index.ts',
  er: 'src/ext/er/index.ts',
  turtle: 'src/ext/turtle/index.ts',
  spy: 'src/ext/spy/index.ts',
  projection: 'src/ext/projection/index.ts',
  mindmap: 'src/ext/mindmap/index.ts',
}

/** Where the build puts an entry, without the extension: `src/shapes.ts` → `shapes`. */
export const outputOf = (file: string): string => file.replace(/^src\//, '').replace(/\.ts$/, '')

/**
 * Packages of their own that live in this repository: name → entry. Each
 * imports jikz by its published name, `@ozan.e/jikz`, which in this
 * repository is the live source too.
 */
export const PACKAGES: Record<string, string> = {
  '@ozan.e/jikz-dataviz': 'packages/dataviz/src/index.ts',
}

/**
 * Every name the live source answers to here, → its file: `jikz`,
 * `jikz/<subpath>` and `jikz-dataviz` as the examples write them, and
 * the published names, `@ozan.e/jikz` and so on.
 */
export function sourceNames(): Record<string, string> {
  const names: Record<string, string> = { jikz: 'src/index.ts' }
  for (const [sub, file] of Object.entries(SUBPATHS)) names[`jikz/${sub}`] = file
  for (const [name, file] of Object.entries(PACKAGES)) names[name.replace(/^@ozan\.e\//, '')] = file
  for (const [name, file] of Object.entries({ ...names })) names[`@ozan.e/${name}`] = file
  return names
}

/** Vite/Vitest `resolve.alias` entries, one exact match per name. */
export function jikzAliases(root: string): { find: RegExp; replacement: string }[] {
  return Object.entries(sourceNames()).map(([name, file]) => ({
    find: new RegExp(`^${name.replace(/[.]/g, '\\.')}$`),
    replacement: resolve(root, file),
  }))
}
