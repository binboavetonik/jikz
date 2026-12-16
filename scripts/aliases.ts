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
  dataviz: 'src/ext/dataviz/index.ts',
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

/** Vite/Vitest `resolve.alias` entries, most specific first. */
export function jikzAliases(root: string): { find: RegExp; replacement: string }[] {
  return [
    ...Object.entries(SUBPATHS).map(([sub, file]) => ({
      find: new RegExp(`^jikz/${sub}$`),
      replacement: resolve(root, file),
    })),
    { find: /^jikz$/, replacement: resolve(root, 'src/index.ts') },
  ]
}
