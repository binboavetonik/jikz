/**
 * The public API, as deterministic text files: `api-report/jikz.api.md`
 * for jikz, and one for each package of its own that lives here
 * (`packages/dataviz/api-report/jikz-dataviz.api.md`).
 *
 * Every export of the root entry and of each subpath is listed with
 * its kind and its declaration text (signatures for functions and
 * methods, members for classes and interfaces, the alias for types).
 * CI runs `--check`, which regenerates the report and fails when it
 * differs from the committed one — so an accidental export, removal or
 * signature change fails the build the way a snapshot does for output.
 * `--update` accepts a change on purpose.
 *
 * Either way it fails on a name that two entries export, and on a type
 * that an exported signature mentions and no entry exports: whoever
 * calls the function could not write down what it takes. What is marked
 * `@internal` is left out of the report, as it is of the published
 * declarations (`stripInternal`), and what is marked `@deprecated` says
 * so.
 *
 * What is marked `@experimental` is listed apart, under a heading of its
 * own: it may change in any minor release. The tag goes on an export, a
 * member, or, for everything in it, on the comment an entry's file
 * begins with. Nothing stable may mention it, or it could not change:
 * the report fails on a function, class or type that does.
 *
 *   npx vite-node scripts/api-report.ts            # print
 *   npx vite-node scripts/api-report.ts --check    # CI gate
 *   npx vite-node scripts/api-report.ts --update   # rewrite the file
 */
import ts from 'typescript'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PACKAGES, sourceNames, SUBPATHS } from './aliases'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

interface Report {
  title: string
  /** The report file. */
  file: string
  /** Entry name → its source file. */
  entries: Record<string, string>
  /** What its signatures may mention besides its own exports: jikz's. */
  leansOn: Record<string, string>
}

const CORE: Record<string, string> = {
  '@ozan.e/jikz': 'src/index.ts',
  ...Object.fromEntries(Object.entries(SUBPATHS).map(([sub, file]) => [`@ozan.e/jikz/${sub}`, file])),
}
const REPORTS: Report[] = [
  { title: '@ozan.e/jikz', file: 'api-report/jikz.api.md', entries: CORE, leansOn: {} },
  ...Object.entries(PACKAGES).map(([name, file]) => ({
    title: name,
    file: file.replace(/src\/index\.ts$/, `api-report/${name.replace(/^@ozan\.e\//, '')}.api.md`),
    entries: { [name]: file },
    leansOn: CORE,
  })),
]
const ALL_FILES = [...new Set(REPORTS.flatMap((r) => Object.values(r.entries)))]

/** Where the declarations would go; nothing is written. */
const PUBLISHED = resolve(ROOT, '.api-report')
const published = (file: string) => resolve(PUBLISHED, file.replace(/\.ts$/, '.d.ts'))

/** jikz by its published name, as the packages import it: its source, or its declarations. */
const jikzPaths = (to: (file: string) => string) =>
  Object.fromEntries(
    Object.entries(sourceNames())
      .filter(([name]) => name.startsWith('@ozan.e/jikz') && !(name in PACKAGES))
      .map(([name, file]) => [name, [to(file)]])
  )

const OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  strict: true,
  skipLibCheck: true,
  types: [],
}

const program = ts.createProgram(ALL_FILES.map((f) => resolve(ROOT, f)), {
  ...OPTIONS,
  paths: jikzPaths((file) => resolve(ROOT, file)),
  declaration: true,
  emitDeclarationOnly: true,
  stripInternal: true,
  rootDir: ROOT,
  declarationDir: PUBLISHED,
})
const checker = program.getTypeChecker()
const FLAGS = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope

/** One line of declaration text, whitespace collapsed, comments dropped. */
function declText(node: ts.Node): string {
  const printer = ts.createPrinter({ removeComments: true })
  return printer
    .printNode(ts.EmitHint.Unspecified, node, node.getSourceFile())
    .replace(/\s+/g, ' ')
    .trim()
}

/** The same declaration with its body dropped — the signature is what the report records. */
function withoutBody(node: ts.Node): ts.Node {
  const f = ts.factory
  if (ts.isFunctionDeclaration(node)) {
    return f.updateFunctionDeclaration(node, node.modifiers, node.asteriskToken, node.name, node.typeParameters, node.parameters, node.type, undefined)
  }
  if (ts.isMethodDeclaration(node)) {
    return f.updateMethodDeclaration(node, node.modifiers, node.asteriskToken, node.name, node.questionToken, node.typeParameters, node.parameters, node.type, undefined)
  }
  if (ts.isConstructorDeclaration(node)) {
    return f.updateConstructorDeclaration(node, node.modifiers, node.parameters, undefined)
  }
  if (ts.isGetAccessorDeclaration(node)) {
    return f.updateGetAccessorDeclaration(node, node.modifiers, node.name, node.parameters, node.type, undefined)
  }
  if (ts.isSetAccessorDeclaration(node)) {
    return f.updateSetAccessorDeclaration(node, node.modifiers, node.name, node.parameters, undefined)
  }
  return node
}

/** Whether a declaration has a tag in its doc comment. */
function tagged(node: ts.Node, tag: string): boolean {
  return ts.getJSDocTags(node).some((t) => t.tagName.text === tag)
}

/** Member lines of a class or interface (public, non-private-hash). */
function memberLines(decl: ts.ClassDeclaration | ts.InterfaceDeclaration): string[] {
  const out: string[] = []
  for (const m of decl.members) {
    if (ts.isClassElement(m) && ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Private) continue
    if (tagged(m, 'internal')) continue
    // Overload signatures are listed; the implementation signature of an
    // overloaded member is not (it is not callable as written).
    if ((ts.isMethodDeclaration(m) || ts.isConstructorDeclaration(m)) && m.body) {
      const name = ts.isConstructorDeclaration(m) ? 'constructor' : m.name.getText()
      const overloads = decl.members.filter(
        (o) => (ts.isMethodDeclaration(o) || ts.isConstructorDeclaration(o)) && !o.body &&
          (ts.isConstructorDeclaration(o) ? 'constructor' : o.name.getText()) === name
      )
      if (overloads.length > 0) continue
    }
    const text = declText(withoutBody(m)).replace(/;$/, '')
    if (text) out.push(`  ${stage(m)}${text}`)
  }
  return out
}

/** The declarations a symbol stands for, through any re-export. */
function declarationsOf(symbol: ts.Symbol): ts.Declaration[] {
  return (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol).declarations ?? []
}

/** Whether the comment a file begins with has a tag. */
function fileTagged(file: ts.SourceFile, tag: string): boolean {
  const [first] = ts.getLeadingCommentRanges(file.text, 0) ?? []
  return !!first && new RegExp(`^ \\* @${tag}\\b`, 'm').test(file.text.slice(first.pos, first.end))
}

/** `@experimental ` or `@deprecated ` in front of what is marked so. */
function stage(node: ts.Node): string {
  return ['experimental', 'deprecated'].filter((t) => tagged(node, t)).map((t) => `@${t} `).join('')
}

function describe(symbol: ts.Symbol): string[] {
  const resolved = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  const decls = resolved.declarations ?? []
  const lines: string[] = []
  const seen = new Set<string>()
  for (const d of decls) {
    if (ts.isFunctionDeclaration(d)) {
      // Overloaded: the implementation signature is skipped, as in a .d.ts.
      if (d.body && decls.some((o) => ts.isFunctionDeclaration(o) && !o.body)) continue
      const sig = declText(withoutBody(d)).replace(/^export\s+(declare\s+)?function\s+\w+/, '')
      lines.push(`function ${symbol.name}${sig}`)
    } else if (ts.isClassDeclaration(d)) {
      const heritage = d.heritageClauses ? ' ' + d.heritageClauses.map((h) => declText(h)).join(' ') : ''
      lines.push(`class ${symbol.name}${d.typeParameters ? `<${d.typeParameters.map((t) => declText(t)).join(', ')}>` : ''}${heritage}`)
      lines.push(...memberLines(d))
    } else if (ts.isInterfaceDeclaration(d)) {
      const heritage = d.heritageClauses ? ' ' + d.heritageClauses.map((h) => declText(h)).join(' ') : ''
      lines.push(`interface ${symbol.name}${d.typeParameters ? `<${d.typeParameters.map((t) => declText(t)).join(', ')}>` : ''}${heritage}`)
      lines.push(...memberLines(d))
    } else if (ts.isTypeAliasDeclaration(d)) {
      lines.push(`type ${symbol.name}${d.typeParameters ? `<${d.typeParameters.map((t) => declText(t)).join(', ')}>` : ''} = ${declText(d.type)}`)
    } else if (ts.isVariableDeclaration(d)) {
      const type = checker.typeToString(checker.getTypeAtLocation(d), d, FLAGS)
      lines.push(`const ${symbol.name}: ${type}`)
    } else if (ts.isEnumDeclaration(d)) {
      lines.push(`enum ${symbol.name} { ${d.members.map((m) => declText(m)).join(', ')} }`)
    } else {
      const type = checker.typeToString(checker.getTypeOfSymbolAtLocation(resolved, d), d, FLAGS)
      lines.push(`${symbol.name}: ${type}`)
    }
  }
  if (lines[0] && decls[0]) lines[0] = stage(decls[0]) + lines[0]
  return lines.filter((l) => (seen.has(l) ? false : (seen.add(l), true)))
}

/**
 * Types of the library that the published declarations of the entries
 * mention and that no entry exports. The declarations are read, not the
 * source, as they have the inferred types written out.
 */
function forgottenTypes(r: Report): string[] {
  const files = new Map<string, string>()
  program.emit(undefined, (file, text) => files.set(file, text), undefined, true)
  // jikz as a package sees it: its published declarations.
  const options = { ...OPTIONS, paths: jikzPaths(published) }
  const host = ts.createCompilerHost(options)
  const { fileExists, readFile, directoryExists } = host
  host.fileExists = (f) => files.has(f) || fileExists(f)
  host.readFile = (f) => files.get(f) ?? readFile(f)
  host.directoryExists = (d) => [...files.keys()].some((f) => f.startsWith(`${d}/`)) || !!directoryExists?.(d)
  const reachable = { ...r.leansOn, ...r.entries }
  const dts = ts.createProgram(Object.values(reachable).map(published), options, host)
  const types = dts.getTypeChecker()
  const own = (s: ts.Symbol) => (s.flags & ts.SymbolFlags.Alias ? types.getAliasedSymbol(s) : s)
  const exported = new Set<ts.Symbol>()
  const mine = new Set<ts.Symbol>()
  for (const [name, file] of Object.entries(reachable)) {
    const module = types.getSymbolAtLocation(dts.getSourceFile(published(file))!)!
    for (const s of types.getExportsOfModule(module)) {
      exported.add(own(s))
      if (name in r.entries) mine.add(own(s))
    }
  }
  const forgotten = new Map<ts.Symbol, Set<string>>()
  const visit = (node: ts.Node, by: string): void => {
    const name = ts.isTypeReferenceNode(node)
      ? node.typeName
      : ts.isExpressionWithTypeArguments(node)
        ? node.expression
        : ts.isTypeQueryNode(node)
          ? node.exprName
          : ts.isImportTypeNode(node)
            ? node.qualifier
            : undefined
    const found = name && types.getSymbolAtLocation(name)
    if (found) {
      const symbol = own(found)
      const ours = symbol.declarations?.some((d) => d.getSourceFile().fileName.startsWith(PUBLISHED))
      if (ours && !(symbol.flags & ts.SymbolFlags.TypeParameter) && !exported.has(symbol)) {
        forgotten.set(symbol, (forgotten.get(symbol) ?? new Set()).add(by))
      }
    }
    ts.forEachChild(node, (child) => visit(child, by))
  }
  for (const s of mine) for (const d of s.declarations ?? []) visit(d, s.name)
  return [...forgotten].map(
    ([s, by]) => `${s.name} (${s.declarations![0]!.getSourceFile().fileName.slice(PUBLISHED.length + 1)}), in ${[...by].slice(0, 6).join(', ')}`
  )
}

/**
 * A name is imported from one place: no symbol, type or value, is
 * exported by two entries. Returns those that are.
 */
function sharedSymbols(entries: Map<string, ts.Symbol[]>): string[] {
  const homes = new Map<ts.Symbol, string[]>()
  for (const [entry, exports] of entries) {
    for (const s of exports) {
      const own = s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s
      homes.set(own, [...(homes.get(own) ?? []), `${entry}: ${s.name}`])
    }
  }
  return [...homes.values()].filter((l) => l.length > 1).map((l) => l.join(', '))
}

/**
 * What is stable and has something experimental in its signature. A set
 * of shapes may hold an experimental one: constants are let off.
 */
function unstable(stable: readonly ts.Symbol[], experimental: ReadonlySet<ts.Declaration>): string[] {
  const out = new Set<string>()
  const visit = (node: ts.Node, by: string): void => {
    if (tagged(node, 'experimental') || ts.isBlock(node)) return
    if (ts.isIdentifier(node)) {
      const symbol = checker.getSymbolAtLocation(node)
      if (symbol && declarationsOf(symbol).some((d) => experimental.has(d))) out.add(`${by} mentions ${node.text}`)
    }
    // A body is nobody's business, and an inferred type is not looked at.
    ts.forEachChild(node, (child) => {
      if (!('initializer' in node && node.initializer === child)) visit(child, by)
    })
  }
  for (const s of stable) for (const d of declarationsOf(s)) if (!ts.isVariableDeclaration(d)) visit(d, s.name)
  return [...out]
}

function report(r: Report): string {
  const entries = new Map<string, ts.Symbol[]>()
  const stable: ts.Symbol[] = []
  const experimental = new Set<ts.Declaration>()
  const out: string[] = [`# API report — ${r.title}`, '', 'Generated by `scripts/api-report.ts`; do not edit. `npm run api:update` after an intended change.', '']
  for (const [name, file] of Object.entries(r.entries)) {
    const sf = program.getSourceFile(resolve(ROOT, file))
    if (!sf) throw new Error(`missing entry ${file}`)
    const moduleSymbol = checker.getSymbolAtLocation(sf)
    if (!moduleSymbol) throw new Error(`no module symbol for ${file}`)
    const exports = checker.getExportsOfModule(moduleSymbol).sort((a, b) => a.name.localeCompare(b.name))
    entries.set(name, exports)
    const whole = fileTagged(sf, 'experimental')
    const isExperimental = (s: ts.Symbol) => whole || declarationsOf(s).some((d) => tagged(d, 'experimental'))
    const tried = exports.filter(isExperimental)
    const kept = exports.filter((s) => !tried.includes(s))
    stable.push(...kept)
    for (const s of tried) for (const d of declarationsOf(s)) experimental.add(d)
    out.push(`## ${name}`, '', `${exports.length} exports${tried.length ? `, ${tried.length} of them experimental` : ''}`, '')
    if (kept.length) out.push('```ts', ...kept.flatMap(describe), '```', '')
    if (tried.length) out.push('### Experimental', '', '```ts', ...tried.flatMap(describe), '```', '')
  }
  const shared = sharedSymbols(entries)
  if (shared.length) throw new Error(`api-report: exported from two entries — pick one:\n  ${shared.join('\n  ')}`)
  const leaning = unstable(stable, experimental)
  if (leaning.length) throw new Error(`api-report: stable, and mentions something @experimental — mark it too:\n  ${leaning.join('\n  ')}`)
  const forgotten = forgottenTypes(r)
  if (forgotten.length) {
    throw new Error(`api-report: mentioned by what is exported and not exported — export it, or mark its user @internal:\n  ${forgotten.sort().join('\n  ')}`)
  }
  return out.join('\n')
}

const mode = process.argv[2]
let changed = 0
for (const r of REPORTS) {
  const text = report(r)
  const file = resolve(ROOT, r.file)
  if (mode === '--update') {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
    console.log(`api-report: wrote ${r.file}`)
  } else if (mode === '--check') {
    const current = existsSync(file) ? readFileSync(file, 'utf8') : ''
    if (current !== text) {
      const a = current.split('\n'), b = text.split('\n')
      const removed = a.filter((l) => !b.includes(l)).slice(0, 20)
      const added = b.filter((l) => !a.includes(l)).slice(0, 20)
      console.error(`api-report: the public API of ${r.title} changed. Review, then \`npm run api:update\`.`)
      for (const l of removed) console.error(`  - ${l}`)
      for (const l of added) console.error(`  + ${l}`)
      changed++
    }
  } else {
    process.stdout.write(text + '\n')
  }
}
if (changed) process.exit(1)
if (mode === '--check') console.log(`api-report: OK, ${REPORTS.length} reports match the committed ones`)
