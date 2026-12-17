import { defineConfig } from 'vite'
import { resolve } from 'path'

// @ozan.e/jikz-dataviz: ES modules, one file per source module, with
// jikz left as an import of the package the user installs (a peer), so
// a chart draws with the same classes and registries as their picture.
// The declarations come from tsconfig.build.json, against jikz's own.
export default defineConfig({
  root: __dirname,
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      formats: ['es'],
    },
    rollupOptions: {
      external: (id) => /^@ozan\.e\/jikz(\/|$)/.test(id),
      output: {
        preserveModules: true,
        preserveModulesRoot: resolve(__dirname, 'src'),
        entryFileNames: '[name].js',
        sourcemapExcludeSources: true,
      },
    },
  },
})
