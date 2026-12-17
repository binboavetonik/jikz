/**
 * Type-checks the TypeScript in the docs, so that what a reader copies
 * compiles: `npm run docs:check`.
 *
 * Each ```ts block of docs/, README.md and the dataviz README is
 * compiled on its own against the live source, by the published names
 * (`@ozan.e/jikz`, `@ozan.e/jikz/layout`, `@ozan.e/jikz-dataviz`); a bare
 * `jikz` does not resolve, as it would not for a reader. A block may
 * lean on what the page has shown before it:
 *
 * - the imports of the blocks above it, unless it declares the name;
 * - any other name a jikz entry exports, imported from that entry;
 * - `pic`, a picture, as the docs call the one they draw on.
 *
 * A page whose blocks use data they do not build, as a chart's do, says
 * what it is in a comment the reader does not see:
 * `<!-- snippets assume: const series: [number, number][] -->`.
 * A block that is not meant to compile (a sketch with `…`) says so on
 * the line above its fence: `<!-- not type-checked: why -->`. Errors
 * name the Markdown line.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { PACKAGES, SUBPATHS } from './aliases'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SKIP = /<!--\s*not type-checked\b/

/** The Markdown files whose code a reader copies. */
function pages(): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name)
      if (['.vitepress', 'public', 'cookbook', 'node_modules'].includes(name)) continue
      if (statSync(path).isDirectory()) walk(path)
      else if (name.endsWith('.md')) out.push(path)
    }
  }
  walk(join(ROOT, 'docs'))
  return [...out.sort(), join(ROOT, 'README.md'), join(ROOT, 'packages/dataviz/README.md')]
}

interface Block {
  page: string
  /** What the page says its snippets assume, as declarations. */
  assumed: string[]
  /** Line of the block's first line of code in the page, 1-based. */
  line: number
  code: string
}

/** `const a: number; const b: { x: 1; y: 2 }` as declarations, split at the `;`s outside braces. */
function declarations(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i <= text.length; i++) {
    const c = text[i]
    if (c === '{' || c === '(' || c === '[') depth++
    else if (c === '}' || c === ')' || c === ']') depth--
    else if ((c === ';' && depth === 0) || i === text.length) {
      const d = text.slice(from, i).trim()
      if (d) out.push(`declare ${d}`)
      from = i + 1
    }
  }
  return out
}

function blocks(page: string): Block[] {
  const text = readFileSync(page, 'utf8')
  const lines = text.split('\n')
  const assumed = [...text.matchAll(/<!--\s*snippets assume:([\s\S]*?)-->/g)].flatMap((m) => declarations(m[1]!))
  const out: Block[] = []
  for (let i = 0; i < lines.length; i++) {
    const open = /^(\s*)```(ts|typescript)\b/.exec(lines[i]!)
    if (!open) continue
    const end = lines.findIndex((l, j) => j > i && l.trim() === '```')
    const skipped = i > 0 && SKIP.test(lines[i - 1]!)
    if (!skipped) out.push({ page, assumed, line: i + 2, code: lines.slice(i + 1, end).map((l) => l.slice(open[1]!.length)).join('\n') })
    i = end
  }
  return out
}

/** Every name each entry exports, by its published specifier. */
function exportsByEntry(options: ts.CompilerOptions): Map<string, string> {
  const entries: Record<string, string> = { '@ozan.e/jikz': 'src/index.ts' }
  for (const [sub, file] of Object.entries(SUBPATHS)) entries[`@ozan.e/jikz/${sub}`] = file
  Object.assign(entries, PACKAGES)
  const program = ts.createProgram(Object.values(entries).map((f) => join(ROOT, f)), options)
  const checker = program.getTypeChecker()
  const owner = new Map<string, string>()
  // The main entry first: a name it exports is imported from there.
  for (const [specifier, file] of Object.entries(entries)) {
    const symbol = checker.getSymbolAtLocation(program.getSourceFile(join(ROOT, file))!)!
    for (const e of checker.getExportsOfModule(symbol)) if (!owner.has(e.name)) owner.set(e.name, specifier)
  }
  return owner
}

/** One name an import brings in, as a line of its own. */
interface Binding {
  name: string
  line: string
}

/** The names its imports bring in, and the names it declares at the top, with the statement that does. */
function outline(code: string) {
  const sf = ts.createSourceFile('x.ts', code, ts.ScriptTarget.Latest, true)
  const imports: Binding[] = []
  const declared = new Set<string>()
  const statements: Binding[] = []
  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s)) {
      const from = s.moduleSpecifier.getText(sf)
      const clause = s.importClause
      const type = clause?.isTypeOnly ? 'type ' : ''
      if (clause?.name) imports.push({ name: clause.name.text, line: `import ${type}${clause.name.text} from ${from}` })
      const bindings = clause?.namedBindings
      if (bindings && ts.isNamedImports(bindings)) {
        for (const e of bindings.elements) imports.push({ name: e.name.text, line: `import ${type}{ ${e.getText(sf)} } from ${from}` })
      }
      if (bindings && ts.isNamespaceImport(bindings)) imports.push({ name: bindings.name.text, line: `import ${type}* as ${bindings.name.text} from ${from}` })
    } else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        const collect = (n: ts.BindingName): void => {
          if (ts.isIdentifier(n)) {
            declared.add(n.text)
            statements.push({ name: n.text, line: s.getText(sf) })
          } else for (const e of n.elements) if (!ts.isOmittedExpression(e)) collect(e.name)
        }
        collect(d.name)
      }
    } else if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s) || ts.isEnumDeclaration(s)) && s.name) {
      declared.add(s.name.text)
      statements.push({ name: s.name.text, line: s.getText(sf) })
    }
  }
  return { imports, declared, statements }
}

/** Free names a block may use as the docs do, and what they are. */
const AMBIENT: Record<string, string> = {
  // The docs draw on a picture that knows every shape.
  pic: `declare const pic: import('@ozan.e/jikz').Picture<typeof import('@ozan.e/jikz/shapes').allShapes>`,
  container: `declare const container: HTMLElement`,
}

interface Unit {
  block: Block
  file: string
  /** Imports, then the docs' usual variables, then what is lifted from the blocks above, in page order. */
  imports: string[]
  ambient: string[]
  lifted: string[]
  /** What the blocks above declared, by name: the last one before this block. */
  above: Map<string, string>
  /** Their statements in page order, so what is lifted keeps it. */
  order: string[]
  body: string
}

const headerOf = (u: Unit) => [...u.imports, ...u.ambient, ...u.order.filter((t) => u.lifted.includes(t))].join('\n')

function main(): number {
  const config = ts.getParsedCommandLineOfConfigFile(join(ROOT, 'tsconfig.json'), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} })!
  // Only the published names: a reader has no `jikz` to import.
  const paths = Object.fromEntries(Object.entries(config.options.paths ?? {}).filter(([k]) => k.startsWith('@ozan.e/')))
  const options: ts.CompilerOptions = { ...config.options, paths, noEmit: true, noUnusedLocals: false, noUnusedParameters: false, allowUnreachableCode: true }
  const owner = exportsByEntry(options)

  const units: Unit[] = []
  for (const page of pages()) {
    // What the blocks above have imported, by name, the first time; and
    // what they declared, the last time.
    const seen = new Map<string, string>()
    const above = new Map<string, string>()
    const order: string[] = []
    blocks(page).forEach((block, n) => {
      const { imports, declared, statements } = outline(block.code)
      // Its own imports stay where they are; the page's earlier ones come
      // first, less any name this block declares or imports itself.
      const own = new Set(imports.map((i) => i.name))
      const lift = [...seen].filter(([name]) => !declared.has(name) && !own.has(name)).map(([, line]) => line)
      const mine = new Set([...declared, ...own])
      units.push({
        block,
        file: join(ROOT, `${relative(ROOT, page)}.${n}.ts`),
        imports: lift,
        ambient: [...block.assumed],
        lifted: [],
        above: new Map([...above].filter(([name]) => !mine.has(name))),
        order: [...order],
        body: block.code,
      })
      for (const i of imports) if (!seen.has(i.name)) seen.set(i.name, i.line)
      for (const st of statements) {
        above.set(st.name, st.line)
        if (!order.includes(st.line)) order.push(st.line)
      }
    })
  }

  const compile = () => {
    const files = new Map(units.map((u) => [u.file, [headerOf(u), 'export {}', u.body].join('\n')]))
    const host = ts.createCompilerHost(options)
    const { fileExists, readFile, getSourceFile } = host
    host.fileExists = (f) => files.has(f) || fileExists(f)
    host.readFile = (f) => files.get(f) ?? readFile(f)
    host.getSourceFile = (f, v, ...rest) => (files.has(f) ? ts.createSourceFile(f, files.get(f)!, v) : getSourceFile(f, v, ...rest))
    const program = ts.createProgram([...files.keys()], options, host)
    return [...files.keys()].flatMap((f) => [...program.getSyntacticDiagnostics(program.getSourceFile(f)), ...program.getSemanticDiagnostics(program.getSourceFile(f))])
  }

  // A name the block uses and the page has not given it: declared in a
  // block above, exported by an entry, or one of the docs' usual
  // variables. What is lifted may need more, so again until nothing is.
  let diagnostics = compile()
  for (let round = 0; round < 8; round++) {
    let more = false
    for (const d of diagnostics) {
      const unit = units.find((u) => u.file === d.file?.fileName)
      const name = /^Cannot find name '(\w+)'/.exec(ts.flattenDiagnosticMessageText(d.messageText, '\n'))?.[1]
      if (!unit || !name) continue
      const statement = unit.above.get(name)
      if (statement !== undefined) {
        if (!unit.lifted.includes(statement)) (unit.lifted.push(statement), (more = true))
        continue
      }
      const line = owner.has(name) ? `import { ${name} } from '${owner.get(name)}'` : AMBIENT[name]
      const into = owner.has(name) ? unit.imports : unit.ambient
      if (line && !into.includes(line)) (into.push(line), (more = true))
    }
    if (!more) break
    diagnostics = compile()
  }

  let errors = 0
  for (const d of diagnostics) {
    const unit = units.find((u) => u.file === d.file?.fileName)
    if (!unit || d.start === undefined) continue
    const { line } = d.file!.getLineAndCharacterOfPosition(d.start)
    const at = line - headerOf(unit).split('\n').length - 1
    const where = at >= 0 ? `${relative(ROOT, unit.block.page)}:${unit.block.line + at}` : `${relative(ROOT, unit.block.page)}:${unit.block.line} (in what is lifted from above)`
    console.log(`${where}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')} (TS${d.code})`)
    errors++
  }
  const checked = units.length
  console.log(errors ? `\n${errors} errors in ${checked} blocks.` : `${checked} blocks of TypeScript in the docs compile.`)
  return errors ? 1 : 0
}

process.exit(main())
