import { point } from '../core/Point'
import type { Node } from '../node/Node'
import {
  layoutNode,
  layoutResult,
  place,
  type LayoutNode,
  type LayoutOptions,
  type LayoutResult,
  type Seat,
} from './shared'

/** Options for {@link matrix}. */
export interface MatrixOptions extends Omit<LayoutOptions, 'edgeOptions'> {
  /**
   * Names the nodes that have no name of their own
   * `<name>-<row>-<column>`, counted from 1, as TikZ's `\matrix (m)`:
   * `m-1-1` is the first.
   */
  name?: string

  /** Gap between columns, px (default: 20). */
  columnSep?: number

  /** Gap between rows, px (default: 20). */
  rowSep?: number

  /**
   * Options for every cell; a cell's own win.
   *
   * `anchor` is the point of the nodes that a row and a column line up
   * on, TikZ's `nodes={anchor=…}`. Default `'center'`; `'base'` puts the
   * text of a row on one line, and `'west'` makes columns flush left.
   */
  nodeOptions?: LayoutOptions['nodeOptions']
}

/** A cell: its text, node options, or `null` to leave it empty. */
export type MatrixCell = LayoutNode | null

/** A built matrix. Rows and columns are counted from 0 here, as in any array. */
export interface MatrixResult extends LayoutResult {
  /** The nodes, row by row (`undefined` for empty cells). */
  cells: (Node | undefined)[][]
  rowCount: number
  columnCount: number
  /** The node in a cell. */
  cell(row: number, column: number): Node | undefined
  /** The nodes of a row. */
  row(index: number): Node[]
  /** The nodes of a column. */
  column(index: number): Node[]
}

/** Builder for {@link matrix}. Rows and columns are counted from 0. */
export interface MatrixBuilder {
  /** Set a cell. */
  cell(row: number, column: number, content: MatrixCell): MatrixBuilder
  /** Set a row. */
  row(index: number, cells: readonly MatrixCell[]): MatrixBuilder
  /** Set every row. */
  rows(data: readonly (readonly MatrixCell[])[]): MatrixBuilder
  build(): MatrixResult
}

const DEFAULT_MATRIX_SEP = 20

class MatrixBuilderImpl implements MatrixBuilder {
  private readonly cells: LayoutNode[][] = []

  constructor(private readonly options: MatrixOptions) {}

  cell(row: number, column: number, content: MatrixCell): MatrixBuilder {
    const cells = (this.cells[row] ??= [])
    if (content === null) delete cells[column]
    else cells[column] = content
    return this
  }

  row(index: number, cells: readonly MatrixCell[]): MatrixBuilder {
    cells.forEach((content, column) => this.cell(index, column, content))
    return this
  }

  rows(data: readonly (readonly MatrixCell[])[]): MatrixBuilder {
    data.forEach((cells, row) => this.row(row, cells))
    return this
  }

  build(): MatrixResult {
    const { name, nodeOptions, columnSep = DEFAULT_MATRIX_SEP, rowSep = DEFAULT_MATRIX_SEP } = this.options

    // Each node by its anchor, and what it takes up to either side of it.
    const found: { row: number; column: number; node: Node; x: Reach; y: Reach }[] = []
    this.cells.forEach((cells, row) =>
      cells.forEach((content, column) => {
        const node = layoutNode(content, nodeOptions, name && `${name}-${row + 1}-${column + 1}`)
        const anchor = (typeof content === 'object' ? content.anchor : undefined) ?? nodeOptions?.anchor ?? 'center'
        const off = node.center.sub(node.anchor(anchor))
        const { width, height } = node.extent
        found.push({
          row,
          column,
          node,
          x: { before: width / 2 - off.x, after: width / 2 + off.x },
          y: { before: height / 2 - off.y, after: height / 2 + off.y },
        })
      })
    )
    const rowCount = Math.max(0, ...found.map((f) => f.row + 1))
    const columnCount = Math.max(0, ...found.map((f) => f.column + 1))

    const columns = tracks(columnCount, columnSep, found.map((f) => [f.column, f.x]))
    const rows = tracks(rowCount, rowSep, found.map((f) => [f.row, f.y]))
    const seats = found.map(({ row, column, node, x, y }): Seat => ({
      node,
      at: point(
        columns.at[column]! + (x.after - x.before) / 2,
        rows.at[row]! + (y.after - y.before) / 2
      ),
    }))
    const { nodes, bounds } = place(seats, this.options, rowCount ? [[0, 0, columns.length, rows.length]] : [])

    const cells = Array.from({ length: rowCount }, () => new Array<Node | undefined>(columnCount).fill(undefined))
    found.forEach(({ row, column }, i) => (cells[row]![column] = nodes[i]))
    const filled = (list: (Node | undefined)[]) => list.filter((n): n is Node => n !== undefined)
    return {
      ...layoutResult(nodes, [], bounds, this.options.at ?? { x: 0, y: 0 }),
      cells,
      rowCount,
      columnCount,
      cell: (row, column) => cells[row]?.[column],
      row: (index) => filled(cells[index] ?? []),
      column: (index) => filled(cells.map((row) => row[index])),
    }
  }
}

/** How far a node reaches to either side of its anchor. */
interface Reach {
  before: number
  after: number
}

/** Where the anchors of each row, or column, are, and how long they all come to. */
function tracks(count: number, sep: number, cells: [index: number, reach: Reach][]): { at: number[]; length: number } {
  const widest = Array.from({ length: count }, (): Reach => ({ before: 0, after: 0 }))
  for (const [i, { before, after }] of cells) {
    const track = widest[i]!
    track.before = Math.max(track.before, before)
    track.after = Math.max(track.after, after)
  }
  let end = -sep
  const at = widest.map(({ before, after }) => {
    const here = end + sep + before
    end = here + after
    return here
  })
  return { at, length: Math.max(0, end) }
}

/**
 * Nodes in rows and columns — TikZ's `\matrix of nodes`.
 *
 * @example
 * ```typescript
 * const m = matrix({ name: 'm', at: point(50, 50), columnSep: 30, rowSep: 25 })
 *   .row(0, ['A', 'B', 'C'])
 *   .row(1, ['D', null, 'F'])
 *   .build()
 * // pic.add(m).edge('m-1-1', 'm-2-3')
 * ```
 */
export function matrix(options: MatrixOptions = {}): MatrixBuilder {
  return new MatrixBuilderImpl(options)
}

/**
 * A matrix straight from its rows.
 *
 * @example
 * ```typescript
 * const m = matrixFromData([
 *   ['1', '2', '3'],
 *   ['4', '5', '6'],
 * ], { at: point(50, 50) })
 * ```
 */
export function matrixFromData(data: readonly (readonly MatrixCell[])[], options?: MatrixOptions): MatrixResult {
  return matrix(options).rows(data).build()
}
