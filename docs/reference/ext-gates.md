# Reference: ext/gates

<!-- snippets assume: const p: Point -->

The logic-gate extension — jikz's
`\usetikzlibrary{shapes.gates.logic.US}` and `.IEC`. Eight gate shapes
with named input/output ports and any number of inputs, drawn in either
the distinctive US shape or the rectangular IEC body. Ships in the package; nothing to
register. Full API: <a href="../api/index.html" target="_blank">generated reference</a>
(`npm run docs:api`).

## Setup

Gates are a shape set, like every other shape family — hand it to the
picture, alone or merged with others:

```ts
import { picture, point } from '@ozan.e/jikz'
import { gateShapes, gates } from '@ozan.e/jikz/gates'

const pic = picture({ shapes: gateShapes })
```

## Two ways to place a gate

`gates.*` are typed option builders: they carry the shape kind, so
they need no set at all and a typo is a compile error.

```ts
pic.node('X', gates.xor({ at: point(110, 70) }))
pic.node('M', gates.or({ at: point(220, 70), inputs: 3 }))
```

String specs are the data-driven route, and resolve against the set
the picture holds:

```ts
pic.node('A', { shape: 'and' })
pic.node('B', { shape: 'nor', shapeOptions: { inputs: 4 } })
```

| name | ports | negated |
|---|---|---|
| `and`, `or`, `xor` | `in1`, `in2`, …, `out` | no |
| `nand`, `nor`, `xnor` | `in1`, `in2`, …, `out` | yes — drawn with the bubble |
| `not`, `buffer` | `in`, `out` | `not` only |

## Ports

A port is an anchor name, so it resolves anywhere an anchor does:

```ts
pic.edge('A.out', 'N.in')
pic.edge('X.in1', 'A.out')
```

## Inputs

`inputs` says how many a gate has, two unless given; they are `in1`,
`in2`, … from the top. From four on the gate is drawn larger, 16px an
input, so that they keep apart; `width` and `height` outrank that.

`inverted` lists those with a bubble, TikZ's `logic gate inputs={inverted,
normal}`:

```ts
gates.and({ at: p, inputs: 3, inverted: [1] })   // ¬in1 ∧ in2 ∧ in3
```

The arity split is in the TYPE, not just at runtime: `gates.not()`
builds a `UnaryGate`, which has `in`/`out` and no `in1`, so reaching
for the wrong arity's port fails at the call site rather than as an
`AnchorError` when the picture renders. The others are `NaryGate`s:
`in1` and `in2`, and `gate.input(3)` for any. The port names are types
too, for annotating your own values:

```ts
import { andGate, type NaryGatePort } from '@ozan.e/jikz/gates'

const feed: NaryGatePort = 'in1'          // 'in' would not compile
pic.edge(`A.${feed}`, 'N.in')
andGate({ inputs: 3 }).portNames          // ['in1', 'in2', 'in3', 'out']
```

## ANSI and IEC, and sizing

`gates` and `gateShapes` draw the distinctive ANSI/IEEE shapes,
`iecGates` and `iecGateShapes` the boxes of IEC 60617 with their sign
(`&`, `≥1`, `=1`, `1`) at the top, which stays upright when the gate is
turned. Names and ports are the same, so a drawing can change from one
to the other; `standard: 'iec'` does it for one gate. A `text` goes in
the middle in both.

Gates have an intrinsic size, 70×50px, and opt out of text auto-sizing, so a long label never
stretches the body — set `width`/`height` to resize one.

## Wiring them up

Gate ports are anchors, so `edge()` connects them; for schematics,
`ext/circuits`' `wire()` draws the orthogonal runs with the arrowheads
off, and `junctionDot()` marks a tap. See the
[half-adder](../../examples/logic-gates.ts) and the
[three-input majority vote](../../examples/logic-majority.ts).

```ts
import { junctionDot, wire } from '@ozan.e/jikz/circuits'

wire(pic, ['a', point(40, 57.5), 'X.in1'])
pic.fill(junctionDot(point(40, 57.5)))
```

See also: [ext/circuits](./ext-circuits.md) for the analogue symbol
library these share their port machinery with.
