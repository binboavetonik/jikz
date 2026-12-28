/**
 * `virtual:playground-frame`: the document of the playground's frame, as
 * a string. The frame's origin is nobody's, so it can load nothing from
 * the site; its script, styles and fonts are all in it.
 */
import { join } from 'node:path'
import { build } from 'esbuild'
import type { Plugin } from 'vitepress'

const ID = 'virtual:playground-frame'

const CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:"

const CSS = `
html, body { height: 100%; margin: 0; }
body { background: #fff; color: #1f2937; font: 14px system-ui, sans-serif; }
.drawing { box-sizing: border-box; min-height: 100%; padding: 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.drawing > svg { max-width: 100%; height: auto; }
.pending { position: absolute; inset: 0; visibility: hidden; }
`

export function playgroundFrame(root: string): Plugin {
  return {
    name: 'jikz-playground-frame',
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    async load(id) {
      if (id !== `\0${ID}`) return
      // tsconfig.json's `paths` take the published names to the live source.
      const { outputFiles, metafile } = await build({
        absWorkingDir: root,
        entryPoints: [join(root, 'docs/.vitepress/playground/runtime.ts')],
        outdir: 'out',
        bundle: true,
        write: false,
        metafile: true,
        minify: true,
        format: 'iife',
        target: 'es2022',
        // Every browser that has CompressionStream reads woff2.
        loader: { '.woff2': 'dataurl', '.woff': 'empty', '.ttf': 'empty' },
        logLevel: 'warning',
      })
      for (const file of Object.keys(metafile.inputs)) if (!file.includes('node_modules')) this.addWatchFile(join(root, file))
      // The formats left empty would each be asked for, and refused, in Safari
      const css = () => text('.css').replace(/,url\([^)]*\)\s*format\("?(?:woff|truetype)"?\)/g, '')
      const text = (ext: string) => outputFiles.find((f) => f.path.endsWith(ext))!.text
      const html =
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">` +
        `<title>Drawing</title><style>${css()}${CSS}</style></head>` +
        `<body><script>${text('.js').replace(/<\/script/gi, '<\\/script')}</script></body></html>`
      return `export default ${JSON.stringify(html)}`
    },
  }
}
