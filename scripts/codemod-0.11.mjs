#!/usr/bin/env node
/**
 * Rewrites a program written for jikz 0.10 to 0.11, as far as that can be
 * done without looking at the drawing.
 *
 *   node codemod-0.11.mjs [--dry] [--project tsconfig.json] [file…]
 *
 * Run it once, on a clean working tree: a second run would turn every
 * `in` again. Run it BEFORE installing 0.11, where `@ozan.e/jikz` 0.10 and
 * `typescript` are installed: it reads the types of 0.10 to tell a
 * circle's `pointAt` from a line's. Without files it takes those of the
 * project. JavaScript is read too, as far as types can be inferred.
 *
 * It writes what keeps its meaning (`in: 45` becomes `in: 225`), and
 * prints the places where a person has to look. What TypeScript reports
 * after the upgrade is not repeated here; the tables in CHANGELOG.md,
 * "Upgrading to 0.11", have the rest.
 */
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

const ts = createRequire(join(process.cwd(), 'noop.js'))('typescript')

const args = process.argv.slice(2)
const dry = args.includes('--dry')
const at = args.indexOf('--project')
const project = resolve(at < 0 ? 'tsconfig.json' : args[at + 1])
const named = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1)).map((f) => resolve(f))

// ── What has a new home or a new name ────────────────────────────────

const list = (s) => s.trim().split(/\s+/)
const HOMES = {
  shapes: list(`ArrowBox ArrowBoxOptions Callout CalloutOptions ChamferedRectangle ChamferedRectangleOptions CircleSplit
    CircleSplitOptions CircularSector CircularSectorOptions Cloud CloudCallout CloudCalloutOptions CloudOptions CrossOut
    CrossOutOptions Cylinder CylinderOptions Dart DartOptions DoubleArrow DoubleArrowOptions EllipseCallout
    EllipseCalloutOptions ForbiddenSign ForbiddenSignOptions IsoscelesTriangle IsoscelesTriangleOptions Kite KiteOptions
    MagneticTape MagneticTapeOptions MagnifyingGlass MagnifyingGlassOptions Parallelogram ParallelogramOptions
    RectangleSplit RectangleSplitOptions RegularPolygon RegularPolygonOptions RoundedRectangle RoundedRectangleOptions
    Semicircle SemicircleOptions Signal SignalDirection SignalOptions SingleArrow SingleArrowOptions Star StarOptions
    Starburst StarburstOptions StrikeOut StrikeOutOptions Tape TapeOptions Trapezium TrapeziumOptions allShapes arrowBox
    callout chamferedRectangle circleSplit circularSector cloud cloudCallout complexShapes crossOut cylinder dart
    doubleArrow ellipseCallout forbiddenSign kite magneticTape magnifyingGlass parallelogram rectangleSplit
    roundedRectangle semicircle signal singleArrow star starburst strikeOut tape trapezium`),
  layout: list(`ChainBuilder ChainDirection ChainOptions ChainResult CircularOptions ForceOptions GraphBuilder GraphResult
    LayeredBuilder LayeredOptions LayeredResult LayoutGrowth MatrixBuilder MatrixOptions MatrixResult TreeBuilder
    TreeNodeBuilder TreeNodeSpec TreeOptions TreeResult chain chainFrom graph layered matrix matrixFromData tree
    treeFromSpec`),
  decorations: list(`BraceOptions CoilOptions CustomMarkArtwork DecorationOptions FootKind FootprintsOptions MarkSpec
    MarkedPath MarkingSpec PathDecorationType RandomStepsOptions ResolvedPathMark ShapesAlongPathOptions TextPath
    TextPathOptions bracePath bracketPath bumpsPath coilPath decoratePath footprints hasDecoration markPath
    randomStepsPath registerDecoration registeredDecorations sawPath shapesAlongPath snakePath textAlongPath zigzagPath`),
  svg: list(`DefsManager LayerName LayerStack SVGAttributes SVGBuilder SVGRenderer SVGRendererOptions styleToCSSString
    styleToSVGAttributes`),
  panzoom: list(`IDENTITY_TRANSFORM PANZOOM_VIEWPORT_CLASS PanZoomController PanZoomOptions ViewBoxRect ViewTransform
    ViewportSize attachPanZoom clampScale meetFit panByScreenDelta sceneToScreen screenToScene zoomAtScreenPoint`),
  '': list('BuiltNode point RenderStyle SymbolStandard'),
}
/** New names of exports; `from/name` for those of one entry. */
const NAMES = {
  defineColor: 'registerColor',
  registeredStyleNames: 'registeredStyles',
  equilateral: 'equilateralTriangle',
  randomPath: 'randomStepsPath',
  RandomOptions: 'RandomStepsOptions',
  BumpsOptions: 'DecorationOptions',
  TreeGrowth: 'LayoutGrowth',
  Renderer: 'PictureRenderer',
  'circuits/createSwitch': 'switchSymbol',
  'circuits/ResistorVariant': 'SymbolStandard',
  'gates/GateVariant': 'SymbolStandard',
  'gates/BinaryGate': 'NaryGate',
  'gates/BinaryGateKind': 'NaryGateKind',
  'gates/BinaryGatePort': 'NaryGatePort',
  'angles/AngleOptions': 'AngleMarkOptions',
}
const each = (types, names) => Object.fromEntries(list(types).flatMap((t) => Object.entries(names).map(([a, b]) => [`${t}.${a}`, b])))
/** New names of members, by the class they are read from. */
const MEMBERS = {
  ...each('Circle Ellipse', { pointAt: 'pointAtAngle', containsPoint: 'passesThrough', containsPointInside: 'contains' }),
  ...each('Arc Parabola Hyperbola', { containsPoint: 'passesThrough' }),
  ...each('Parabola Hyperbola', { getBounds: 'boundsBetween' }),
  ...each('Line', { at: 'pointAt', containsPoint: 'passesThrough', containsPointSegment: 'contains' }),
  ...each('Rectangle', { pointAt: 'pointAtFraction', containsPoint: 'contains', containsPointOnBoundary: 'passesThrough' }),
  ...each('Polygon Triangle', { containsOnBoundary: 'passesThrough' }),
  ...each('Ellipse', { a: 'rx', b: 'ry' }),
  ...each('Plot', { length: 'points.length', scaleXY: 'scale' }),
  ...each('Point', { horAt: 'withYOf', verAt: 'withXOf' }),
  ...each('Edge', { bendAngle: 'bend', routePath: 'path' }),
  ...each('TreeBuilder', { levelDistance: 'levelSep', siblingDistance: 'siblingSep' }),
  ...each('ChainBuilder', { withSpacing: 'sep' }),
  ...each('PanZoomController', {}),
}
/** New names of options, by the type they belong to. */
const OPTIONS = {
  'EdgeOptions.bendAngle': 'bend',
  'TreeOptions.levelDistance': 'levelSep',
  'TreeOptions.siblingDistance': 'siblingSep',
  'LayeredOptions.rankSep': 'levelSep',
  'LayeredOptions.nodeSep': 'siblingSep',
  'ResistorOptions.variant': 'standard',
  'LogicGateOptions.variant': 'standard',
  'ChainOptions.direction': 'grow',
  'ChainOptions.spacing': 'sep',
  'ChainOptions.connectNodes': 'drawEdges',
  'SemicircleOptions.rotation': 'borderRotate',
  'StarOptions.rotation': 'borderRotate',
  'RegularPolygonOptions.rotation': 'borderRotate',
  ...Object.fromEntries(list('PathDecorationOptions DecorationOptions CoilOptions BumpsOptions').map((t) => [`${t}.wavelength`, 'segmentLength'])),
}
const SHAPES = {
  'regular polygon': 'RegularPolygonOptions',
  star: 'StarOptions',
  starburst: 'StarburstOptions',
  semicircle: 'SemicircleOptions',
  'isosceles triangle': 'IsoscelesTriangleOptions',
  'single arrow': 'SingleArrowOptions',
  'double arrow': 'DoubleArrowOptions',
  'rectangle split': 'RectangleSplitOptions',
}
const LAYOUT = (name) => `no longer names its nodes after their text, but, given a \`name\`, after their place: '${name}'. \`{ name: 'CEO' }\` for 'CEO' keeps a name`
/** Calls to look at: their result changes, and TypeScript has nothing to say. */
const LOOK = {
  chain: LAYOUT('c-1'),
  tree: LAYOUT('org-1-2'),
  matrix: LAYOUT('m-1-2'),
  layered: '`at` is the top left corner of the layout, not its left end',
  graph: '`at` is the top left corner of the layout',
  voltageSource: 'has its + at `out`: turn it by 180°, or swap `in` and `out`',
  currentSource: 'points to `out`: turn it by 180°, or swap `in` and `out`',
  mindmap: 'names its concepts after their place (map-1-2), not their text',
  footprints: 'no longer draws the path as well',
  shapesAlongPath: 'no longer draws the path as well',
}

// ── The program ──────────────────────────────────────────────────────

const config = existsSync(project)
  ? ts.parseJsonConfigFileContent(ts.readConfigFile(project, ts.sys.readFile).config, ts.sys, dirname(project))
  : { options: { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext }, fileNames: [] }
const program = ts.createProgram(named.length ? named : config.fileNames, { ...config.options, allowJs: true, noEmit: true })
const checker = program.getTypeChecker()
const files = program.getSourceFiles().filter((f) => !f.isDeclarationFile && !f.fileName.includes(`${sep}node_modules${sep}`))

const JIKZ = /^(?:@ozan\.e\/)?jikz(?:\/([\w-]+))?$/
/** The folder 0.10 is in, found from what an import of it resolves to. */
const home = (() => {
  for (const file of files) {
    for (const st of file.statements) {
      if (!ts.isImportDeclaration(st) || !JIKZ.test(st.moduleSpecifier.text)) continue
      const found = checker.getSymbolAtLocation(st.moduleSpecifier)?.declarations?.[0]?.getSourceFile().fileName
      for (let dir = found && dirname(found); dir && dir !== dirname(dir); dir = dirname(dir)) {
        if (existsSync(join(dir, 'package.json'))) return dir + sep
      }
    }
  }
})()
if (!home) {
  console.error('codemod-0.11: no file imports @ozan.e/jikz, or 0.10 is not installed here.')
  process.exit(1)
}
const version = JSON.parse(readFileSync(join(home, 'package.json'), 'utf8')).version
if (version && !version.startsWith('0.10.')) {
  console.error(`codemod-0.11: reads the types of 0.10, and ${version} is installed. Run it before the upgrade.`)
  process.exit(1)
}
if (files.some((f) => f.statements.some((st) => ts.isImportDeclaration(st) && /jikz(\/(shapes|decorations|svg|panzoom)|-dataviz)$/.test(st.moduleSpecifier.text)))) {
  console.error('codemod-0.11: has been run here already: there are imports from entries that are new in 0.11.')
  process.exit(1)
}
const isOurs = (decl) => !!decl && decl.getSourceFile().fileName.startsWith(home)

const through = (symbol) => (symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol)
/** The name of what an expression calls, if it is an export of jikz. */
function exported(expr) {
  const symbol = through(checker.getSymbolAtLocation(expr))
  return symbol?.declarations?.some(isOurs) ? symbol.name : undefined
}
/** The names of the jikz types an expression can be. */
function typesOf(expr) {
  const type = checker.getNonNullableType(checker.getTypeAtLocation(expr))
  return (type.isUnion() ? type.types : [type]).flatMap((t) => {
    const symbol = t.aliasSymbol ?? t.getSymbol()
    return symbol?.declarations?.some(isOurs) ? [symbol.name] : []
  })
}
/** The jikz types that an option written in an object literal can be of. */
function ownersOf(prop) {
  const context = checker.getContextualType(prop.parent)
  const name = prop.name && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) ? prop.name.text : undefined
  if (!name) return undefined
  // `shapeOptions` are typed by the shape only where the picture knows its name.
  const around = prop.parent.parent
  if (ts.isPropertyAssignment(around) && around.name.getText() === 'shapeOptions') {
    const shape = around.parent.properties.find((p) => p.name?.getText() === 'shape')
    const type = shape && ts.isPropertyAssignment(shape) && SHAPES[string(shape.initializer)]
    if (type) return { name, types: [type] }
  }
  const decls = (context ? (context.isUnion() ? context.types : [context]) : []).flatMap((t) => t.getProperty(name)?.declarations?.filter(isOurs) ?? [])
  return decls.length ? { name, types: [...new Set(decls.map((d) => d.parent.name?.text ?? ''))] } : undefined
}

const number = (e) =>
  e && ts.isNumericLiteral(e) ? Number(e.text)
    : e && ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand) ? -Number(e.operand.text)
      : undefined
const truth = (e) => (e?.kind === ts.SyntaxKind.TrueKeyword ? true : e?.kind === ts.SyntaxKind.FalseKeyword ? false : undefined)
const string = (e) => (e && ts.isStringLiteralLike(e) ? e.text : undefined)

let changed = 0
let notes = 0
let charts = false
/** What to look at in the file at hand: lines by message. */
const places = new Map()

function migrate(sf) {
  const src = sf.text
  /** Names the rewritten code needs, by entry. */
  const wanted = new Map()
  const want = (entry, name) => wanted.set(entry, (wanted.get(entry) ?? new Set()).add(name))
  const look = (node, what) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    places.set(what, (places.get(what) ?? new Set()).add(line))
  }

  /** A node as it is to be written: what `rewrite` says, else its own text with its children rewritten. */
  function text(node) {
    return rewrite(node) ?? plain(node)
  }
  function plain(node) {
    let out = ''
    let pos = node.getStart(sf)
    node.forEachChild((child) => {
      const start = child.getStart(sf)
      if (start < pos) return
      out += src.slice(pos, start) + text(child)
      pos = child.getEnd()
    })
    return out + src.slice(pos, node.getEnd())
  }
  let chains = 0
  const half = (e) => (number(e) === undefined ? `${tight(e)} / 2` : String(number(e) / 2))
  /** `a`, or `(a)` where more than a name or a number follows an operator. */
  const tight = (e) => (/^[\w.]+$/.test(text(e)) ? text(e) : `(${text(e)})`)
  const opposite = (e) => (truth(e) === undefined ? `!${tight(e)}` : String(!truth(e)))
  /** An object literal of `key: value`s, without those that say what is so anyway. */
  const bag = (entries) =>
    `{ ${entries.filter(([, v, unless]) => v !== undefined && v !== unless).map(([k, v]) => (k === v ? k : `${k}: ${v}`)).join(', ')} }`
  const call = (node, name, ...rest) => `${text(node.expression.expression)}${src.slice(node.expression.expression.getEnd(), node.expression.name.getStart(sf))}${name}(${rest.join(', ')})`

  function rewrite(node) {
    if (ts.isImportDeclaration(node)) return imports(node)
    if (ts.isCallExpression(node)) return calls(node)
    if (ts.isNewExpression(node) && exported(node.expression) === 'Plot' && node.arguments?.length > 1) {
      return `new ${text(node.expression)}(${text(node.arguments[0])}, ${plotOptions(node.arguments)})`
    }
    if (ts.isObjectLiteralExpression(node)) return literal(node)
    if (ts.isPropertyAccessExpression(node)) {
      const name = node.name.text
      const owners = typesOf(node.expression)
      const to = owners.map((t) => MEMBERS[`${t}.${name}`]).find(Boolean) ?? (name === 'type' && isShapeType(node) ? 'kind' : undefined)
      if (to) return text(node.expression) + src.slice(node.expression.getEnd(), node.name.getStart(sf)) + to
      if (owners.includes('Rectangle') && name === 'containsPointStrict') look(node, 'write `r.contains(p) && !r.passesThrough(p)`')
    }
    if (ts.isPropertyDeclaration(node) && node.name.getText(sf) === 'type' && ts.isClassLike(node.parent) && extendsShape(node.parent)) {
      return plain(node).replace(/\btype\b/, 'kind')
    }
    if (ts.isIdentifier(node) && !ts.isPropertyAccessExpression(node.parent)) return renamed(node)
    if (ts.isIdentifier(node) && node.parent.expression === node) return renamed(node)
  }

  // Shapes say what they are with `kind`; gradients and the like keep `type`.
  function isShapeType(node) {
    const decl = checker.getSymbolAtLocation(node.name)?.declarations?.find(isOurs)
    return !!decl && (ts.isClassLike(decl.parent) || decl.parent.name?.text === 'Shape')
  }
  function extendsShape(cls) {
    const base = cls.heritageClauses?.flatMap((h) => [...h.types]).map((t) => exported(t.expression))
    return base?.some((b) => ['Shape', 'AnchoredPolygon', 'PortedShape', 'Polygon', 'Circle', 'Rectangle', 'Ellipse'].includes(b))
  }

  /** The new name of an import, where the import itself is renamed. */
  function renamed(id) {
    if (ts.isImportSpecifier(id.parent)) return undefined
    const decl = checker.getSymbolAtLocation(id)?.declarations?.[0]
    if (!decl || !ts.isImportSpecifier(decl) || decl.propertyName) return undefined
    const entry = JIKZ.exec(decl.parent.parent.parent.moduleSpecifier.text)
    const to = entry && (NAMES[`${entry[1]}/${id.text}`] ?? NAMES[id.text])
    return to && ts.isShorthandPropertyAssignment(id.parent) ? `${id.text}: ${to}` : to
  }

  function plotOptions([, closed, marks]) {
    return closed && ts.isObjectLiteralExpression(closed) ? text(closed) : bag([['closed', text(closed), 'false'], ['marks', marks && text(marks)]])
  }

  function calls(node) {
    const { expression: callee, arguments: a } = node
    const args = () => a.map(text)
    if (ts.isPropertyAccessExpression(callee)) {
      const name = callee.name.text
      const on = typesOf(callee.expression)
      const isPath = on.includes('Path') || on.includes('Pen')
      if (isPath && name === 'circularArcTo' && a.length === 4) {
        return call(node, 'arcTo', text(a[3]), bag([['radius', text(a[0])], ['largeArc', text(a[1]), 'false'], ['clockwise', text(a[2]), 'true']]))
      }
      if (isPath && name === 'arcTo' && a.length === 6) {
        const [rx, ry, rotation, largeArc, clockwise, end] = args()
        const radii = rx === ry ? [['radius', rx]] : [['xRadius', rx], ['yRadius', ry]]
        return call(node, 'arcTo', end, bag([...radii, ['rotation', rotation, '0'], ['largeArc', largeArc, 'false'], ['clockwise', clockwise, 'true']]))
      }
      if (isPath && name === 'bendTo' && a.length === 2) return call(node, 'to', text(a[0]), bag([['bend', text(a[1])]]))
      if ((on.includes('Circle') || on.includes('Rectangle')) && name === 'scaleAround') return call(node, 'scale', ...args().slice(1), text(a[0]))
      if (on.includes('Pen') && a.length && string(a[0]) && !string(a[0]).includes('.')) look(node, "a pen goes from border to border of nodes: `'A.center'` is the middle")
      if (['text', 'label'].includes(name) && typesOf(callee.expression).length) {
        const i = name === 'text' ? 1 : 0
        const t = string(a[i])
        if (t && /\\[a-zA-Z]/.test(t) && !t.includes('$')) {
          const raw = text(a[i])
          return call(node, name, ...args().map((x, k) => (k === i ? `${raw[0]}$${raw.slice(1, -1)}$${raw.at(-1)}` : x)))
        }
      }
      if (on.includes('Hyperbola') && name === 'scaleAxes') look(node, 'scaleAxes() is gone: hyperbola(h.center, h.a * 2, h.b * 3, h.rotation)')
      return undefined
    }
    const name = ts.isIdentifier(callee) ? exported(callee) : undefined
    if (!name) return undefined
    if (LOOK[name]) look(node, `${name}() ${LOOK[name]}`)
    const self = () => text(callee)
    switch (name) {
      case 'arc': {
        const [from, to, flag] = [number(a[2]), number(a[3]), a[4] ? truth(a[4]) : false]
        if (from === undefined || to === undefined || flag === undefined) {
          look(node, 'arc() takes its angles as written: from 90 to 0 turns back, and 300 to 420 goes on past 360')
          return undefined
        }
        // The old arc went up to the end, round if need be, and down to it with the flag.
        const span = ((((flag ? from - to : to - from) % 360) + 360) % 360) || (from === to ? 0 : 360)
        const end = flag ? from - span : from + span
        return end === to && !a[4] ? undefined : `${self()}(${text(a[0])}, ${text(a[1])}, ${text(a[2])}, ${end})`
      }
      case 'arcFromRadius':
        // Both flags meant the opposite of what they said.
        return `${self()}(${args().slice(0, 3).join(', ')}, ${bag([['largeArc', a[3] ? opposite(a[3]) : 'true', 'false'], ['clockwise', a[4] ? opposite(a[4]) : 'true', 'true']])})`
      case 'smoothPath':
        return a.length === 2 ? `${self()}(${text(a[0])}, ${bag([['tension', text(a[1])]])})` : undefined
      case 'joinPaths':
        return a.length === 2 ? `${self()}(${text(a[0])}, ${bag([['close', text(a[1])]])})` : undefined
      case 'plotFromPoints':
      case 'plotFromCoords':
        return a.length > 1 ? `${self()}(${text(a[0])}, ${plotOptions(a)})` : undefined
      case 'bracePath':
      case 'bracketPath': {
        const side = a[3] ? string(a[3]) : 'left'
        if (a.length < 2 || side === undefined) return void look(node, `${name}() takes a path, { amplitude, mirror }: the old 'left' is mirror: true`)
        want('', 'line')
        // The old 'left' was the right as seen.
        return `${self()}(line(${text(a[0])}, ${text(a[1])}), ${bag([['amplitude', a[2] ? text(a[2]) : '10'], ['mirror', String(side === 'left'), 'false']])})`
      }
      case 'nodeRight':
      case 'nodeLeft':
      case 'nodeAbove':
      case 'nodeBelow': {
        const verb = { nodeRight: 'rightOf', nodeLeft: 'leftOf', nodeAbove: 'above', nodeBelow: 'below' }[name]
        return `${text(a[0])}.${verb}(${args().slice(1).join(', ')})`
      }
      case 'doublePath':
        if (!ts.isIdentifier(a[0])) return undefined
        want('', 'offsetPath')
        return `[offsetPath(${text(a[0])}, ${half(a[1])}), offsetPath(${text(a[0])}, -${half(a[1])})]`
      case 'star': {
        if (a.length < 4) return undefined
        want('shapes', 'star')
        const [outer, inner, turn] = [number(a[1]), number(a[2]), a[4] ? number(a[4]) : -90]
        return `star(${bag([
          ['center', text(a[0])],
          ['width', outer === undefined ? `${tight(a[1])} * 2` : String(outer * 2)],
          ['pointRatio', outer === undefined || inner === undefined ? `${tight(a[1])} / ${tight(a[2])}` : String(round(outer / inner)), '1.5'],
          ['points', text(a[3]), '5'],
          ['borderRotate', turn === undefined ? `${tight(a[4])} + 90` : String(turn + 90), '0'],
        ])})`
      }
      case 'chain': {
        if (a.length === 0 || (a[1] && !ts.isObjectLiteralExpression(a[1]))) return undefined
        // It began with the middle of its first node there, and begins with its corner now.
        const first = node.parent.parent
        const content = ts.isCallExpression(first) && calleeName(first) === 'node' ? first.arguments[0] : undefined
        const own = content && ts.isObjectLiteralExpression(content) ? content.properties.find((p) => p.name?.getText(sf) === 'name') : undefined
        const start = own && string(own.initializer)
        const name = `chain${++chains === 1 ? '' : chains}`
        const place = start ? `at: ${text(a[0])}, anchor: '${start}'` : `at: ${text(a[0])}, name: '${name}', anchor: '${name}-1'`
        const rest = a[1] ? text(a[1]).replace(/^\{\s*/, '').replace(/\s*\}$/, '') : ''
        return `${self()}({ ${place}${rest && `, ${rest}`} })`
      }
      case 'regularSquare':
        want('', 'regularPolygon')
        return `regularPolygon(${args().join(', ')}, 4, -45)`
      case 'createSVGRenderer':
      case 'createSVGBuilder': {
        const cls = name.slice('create'.length)
        want('svg', cls)
        return `new ${cls}(${args().join(', ')})`
      }
    }
  }

  const OFFSET = 'the `offset` of a label was to its middle, `distance` is to its box: see whether the new one fits'
  const round = (x) => Math.round(x * 100) / 100
  const calleeName = (node) => (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : undefined)
  const TEXTS = new Set(['text', 'label'])
  const TURNS = {
    IsoscelesTriangleOptions: { up: 0, right: 90, down: 180, left: 270 },
    SingleArrowOptions: { right: 0, down: 90, left: 180, up: 270, east: 0, south: 90, west: 180, north: 270 },
    DoubleArrowOptions: { horizontal: 0, vertical: 90 },
    RectangleSplitOptions: { horizontal: null, vertical: 'horizontal: true' },
  }
  const ANCHORS = { start: 'west', middle: '', end: 'east' }
  const LEVELS = { middle: '', hanging: 'north', auto: 'base', alphabetic: 'base' }

  function literal(node) {
    const props = new Map()
    for (const p of node.properties) {
      const owner = ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p) ? ownersOf(p) : undefined
      if (owner) props.set(owner.name, { p, types: owner.types, value: ts.isPropertyAssignment(p) ? p.initializer : p.name })
    }
    /** New text of a property; `null` takes it out. */
    const to = new Map()
    for (const [name, { p, types, value }] of props) {
      const is = (...names) => types.some((t) => names.includes(t))
      const options = new Set(types.map((t) => OPTIONS[`${t}.${name}`]))
      const [option] = options
      const n = number(value)
      if (options.size === 1 && option) to.set(p, `${option}: ${text(value)}`)
      else if (name === 'in' && is('EdgeOptions', 'BezierRouteOptions', 'ToOptions')) {
        to.set(p, `in: ${n === undefined ? `${tight(value)} + 180` : (n + 180) % 360}`)
      } else if (name === 'samplesPerWave') to.set(p, null)
      else if (name === 'shape' && string(value) === 'callout') to.set(p, "shape: 'rectangle callout'")
      else if (name === 'variant' && ['iec', 'ansi'].includes(string(value))) to.set(p, `standard: ${text(value)}`)
      else if (name === 'innerRatio' && n) to.set(p, `pointRatio: ${round(1 / n)}`)
      else if (name === 'innerRadiusRatio' && n) to.set(p, `pointRatio: ${round(1 / n)}`)
      else if (name === 'direction' && string(value) in (TURNS[types[0]] ?? {})) {
        const turn = TURNS[types[0]][string(value)]
        to.set(p, typeof turn === 'string' ? turn : turn ? `borderRotate: ${turn}` : null)
      } else if (name === 'offset' && is('Label', 'PathLabelOptions', 'Pin')) {
        // It was from the line to the middle of the text, 12px as a rule; now it is to its box.
        if (n === 0) to.set(p, "at: 'center'")
        else if (n === undefined) look(p, OFFSET)
        else {
          to.set(p, `distance: ${Math.max(0, Math.abs(n) - 7)}${n < 0 ? ', swap: true' : ''}`)
          look(p, OFFSET)
        }
      } else if (name === 'spacing' && is('DoubleLineSpec')) {
        const around = node.parent.parent
        const width = ts.isObjectLiteralExpression(around) ? around.properties.find((q) => q.name?.getText(sf) === 'strokeWidth') : undefined
        const w = width ? number(width.initializer) : 1
        to.set(p, `gap: ${n === undefined || w === undefined ? `${tight(value)} - ${width ? tight(width.initializer) : 1}` : Math.max(0, n - w)}`)
      } else if (TEXTS.has(name) && /\\[a-zA-Z]/.test(string(value) ?? '') && !string(value).includes('$')) {
        to.set(p, `${name}: ${src.slice(value.getStart(sf), value.getEnd()).replace(/^(.)([^]*)(.)$/, '$1$$$2$$$3')}`)
      } else if (name === 'fill' && is('RenderStyle') && ts.isPropertyAssignment(node.parent) && node.parent.name.getText(sf) === 'style' && calleeName(node.parent.parent.parent) === 'scope') {
        look(p, "a scope's `fill` colours what is filled anyway, and fills nothing itself")
      }
    }

    // An even number of sides used to stand on a corner, and now lies on a side.
    const sides = props.get('sides')
    if (sides?.types.includes('RegularPolygonOptions')) {
      const [n, turn] = [number(sides.value), props.get('rotation')]
      const r = turn ? number(turn.value) : 0
      if (n === undefined || r === undefined) look(node, 'a regular polygon with an even number of sides lies on one; `borderRotate: 180 / sides` stands it on a corner')
      else if (n % 2 === 0) to.set((turn ?? sides).p, `${turn ? '' : `${text(sides.p)}, `}borderRotate: ${round(r + 180 / n)}`)
    }

    const [side, level] = [props.get('textAnchor'), props.get('dominantBaseline')]
    if (side || level) {
      const [h, v] = [side ? ANCHORS[string(side.value)] : '', level ? LEVELS[string(level.value)] : '']
      if (h === undefined || v === undefined) look(node, "`textAnchor` and `dominantBaseline` are one `anchor`: 'west', 'north', 'base west'")
      else {
        const anchor = `${v} ${h}`.trim()
        to.set((side ?? level).p, anchor ? `anchor: '${anchor}'` : null)
        if (side && level) to.set(level.p, null)
      }
    }

    const frame = props.get('frame')
    if (frame && string(frame.value) === 'math' && frame.types.some((t) => ['FrameOptions', 'PictureOptions'].includes(t)) && !props.has('unit')) {
      to.set(frame.p, `${text(frame.p)}, unit: 1`)
    }

    const [transform, scale] = [props.get('transform'), props.get('scale')]
    const canvas = [transform, scale].filter((o) => o?.types.some((t) => ['PictureOptions', 'ScopeOptions'].includes(t)))
    if (canvas.length === 2) look(node, '`transform` and `scale` move coordinates only; `canvas` is what they did: strokes, text and nodes too')
    else if (canvas[0] === transform && transform) to.set(transform.p, `canvas: ${text(transform.value)}`)
    else if (canvas[0]) {
      want('', 'Transform')
      to.set(scale.p, `canvas: Transform.scaling(${text(scale.value)})`)
    }

    const place = props.get('at')
    if (place?.types.includes('TreeOptions')) to.set(place.p, `${text(place.p)}, anchor: 'root'`)
    if (to.size === 0) return undefined

    let out = ''
    let pos = node.getStart(sf)
    for (const p of node.properties) {
      const next = to.has(p) ? to.get(p) : text(p)
      if (next === null) {
        // With the comma after it, or, for the last one, the one before.
        const after = /^\s*,[^\S\n]*/.exec(src.slice(p.getEnd()))
        if (after) out += src.slice(pos, p.getStart(sf))
        else out = (out + src.slice(pos, p.getStart(sf))).replace(/,\s*$/, '')
        pos = p.getEnd() + (after?.[0].length ?? 0)
        if (after && /\n\s*$/.test(out) && src[pos] === '\n') out = out.replace(/\n\s*$/, '')
      } else {
        out += src.slice(pos, p.getStart(sf)) + next
        pos = p.getEnd()
      }
    }
    return (out + src.slice(pos, node.getEnd())).replace(/^\{\s*\}$/, '{}')
  }

  // ── Imports: every name to its home ────────────────────────────────

  function imports(node) {
    const from = JIKZ.exec(node.moduleSpecifier.text)
    const bindings = node.importClause?.namedBindings
    if (!from || !bindings || !ts.isNamedImports(bindings)) return undefined
    const homes = new Map()
    for (const el of bindings.elements) {
      const name = (el.propertyName ?? el.name).text
      const entry = from[1] ?? ''
      const next = NAMES[`${entry}/${name}`] ?? NAMES[name] ?? name
      const to = Object.keys(HOMES).find((k) => HOMES[k].includes(next) && !(k === '' && entry === '')) ?? entry
      const local = el.name.text === name ? next : el.name.text
      const names = homes.get(to) ?? new Map()
      homes.set(to, names.set(local, `${el.isTypeOnly ? 'type ' : ''}${next === local ? next : `${next} as ${local}`}`))
    }
    return { from: from[0].replace(/(jikz).*$/, '$1'), entry: from[1] ?? '', homes }
  }

  // Imports last: what they have to bring in is known only then.
  const parts = []
  let pos = 0
  for (const st of sf.statements) {
    parts.push(src.slice(pos, st.getStart(sf)), { st, body: rewrite(st) ?? plain(st) })
    pos = st.getEnd()
  }
  const used = new Set()
  const count = (node) => {
    if (ts.isIdentifier(node)) used.add(node.text)
    node.forEachChild(count)
  }
  const bodies = parts.map((p) => (typeof p === 'string' || typeof p.body !== 'string' ? '' : p.body)).join('\n')
  count(ts.createSourceFile('x.tsx', bodies, ts.ScriptTarget.Latest, true))
  const reExported = new Set(sf.statements.filter(ts.isExportDeclaration).flatMap((e) => (e.exportClause && ts.isNamedExports(e.exportClause) ? e.exportClause.elements.map((x) => (x.propertyName ?? x.name).text) : [])))

  const ours = parts.filter((p) => typeof p !== 'string' && p.body.homes)
  const have = new Set(ours.flatMap((p) => [...p.body.homes.values()].flatMap((names) => [...names.keys()])))
  for (const [entry, names] of wanted) {
    for (const name of names) {
      if (have.has(name) || !ours.length) continue
      const home = ours.find((p) => p.body.homes.has(entry) && !p.st.importClause.isTypeOnly) ?? ours[0]
      home.body.homes.set(entry, (home.body.homes.get(entry) ?? new Map()).set(name, name))
    }
  }
  const out = parts.map((p) => {
    if (typeof p === 'string') return p
    if (!p.body.homes) return p.body
    const { from, entry, homes } = p.body
    // Names the rewriting has left without a use go: `nodeRight` by now is a method.
    for (const names of homes.values()) for (const local of names.keys()) if (!used.has(local) && !reExported.has(local) && wasUsed(local)) names.delete(local)
    const quote = p.st.moduleSpecifier.getText(sf)[0]
    const semi = src[p.st.getEnd() - 1] === ';' ? ';' : ''
    const kw = p.st.importClause.isTypeOnly ? 'import type' : 'import'
    const same = entry !== 'dataviz' && homes.size === 1 && homes.has(entry) && [...homes.get(entry).values()].join() === p.st.importClause.namedBindings.elements.map((e) => e.getText(sf)).join()
    // Charts are a package of their own: @ozan.e/jikz-dataviz.
    const spec = (to) => (to === 'dataviz' ? `${from}-dataviz` : `${from}${to && `/${to}`}`)
    if (entry === 'dataviz') charts = true
    if (same) return src.slice(p.st.getStart(sf), p.st.getEnd())
    return [...homes]
      .filter(([, names]) => names.size)
      .sort(([x], [y]) => (x === entry ? -1 : y === entry ? 1 : x < y ? -1 : 1))
      .map(([to, names]) => {
        const all = [...names.values()]
        const line = `${kw} { ${all.join(', ')} } from ${quote}${spec(to)}${quote}${semi}`
        return line.length <= 100 ? line : `${kw} {\n${wrap(all)}\n} from ${quote}${spec(to)}${quote}${semi}`
      })
      .join('\n')
  })
  function wasUsed(local) {
    let seen = false
    const visit = (node) => {
      if (ts.isIdentifier(node) && node.text === local && !ts.isImportSpecifier(node.parent)) seen = true
      if (!seen) node.forEachChild(visit)
    }
    visit(sf)
    return seen
  }
  return out.join('') + src.slice(pos)
}

function wrap(names) {
  const lines = ['  ']
  for (const name of names) {
    if (lines[lines.length - 1].length + name.length > 96) lines.push('  ')
    lines[lines.length - 1] += `${name}, `
  }
  return lines.map((l) => l.trimEnd()).join('\n')
}

for (const sf of files) {
  if (sf.fileName.startsWith(home)) continue
  if (!sf.statements.some((st) => ts.isImportDeclaration(st) && JIKZ.test(st.moduleSpecifier.text))) continue
  places.clear()
  const next = migrate(sf)
  const name = relative(process.cwd(), sf.fileName)
  if (next !== sf.text) {
    changed++
    console.log(`${dry ? 'would change' : 'changed'}  ${name}`)
    if (!dry) writeFileSync(sf.fileName, next)
  }
  for (const [what, lines] of places) {
    console.log(`  look  ${name}:${[...lines].join(',')}  ${what}`)
    notes += lines.size
  }
}
console.log(`codemod-0.11: ${changed} files${dry ? ' would be' : ''} changed, ${notes} places to look at (line numbers as before the change).`)
if (charts) console.log('Charts are a package of their own now: npm i @ozan.e/jikz-dataviz')
