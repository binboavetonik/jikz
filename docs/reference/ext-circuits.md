# Reference: ext/circuits

<!-- snippets assume: const p: Point; const u1: ReturnType<typeof opAmp> -->

The circuits extension — jikz's `\usetikzlibrary{circuits.ee}`. Ships
in the package as a shape set you hand to `picture`; nothing registers. Full API: <a href="../api/index.html" target="_blank">generated reference</a> (`npm run docs:api`).

## Setup

```ts
import { picture } from '@ozan.e/jikz'
import { circuitShapes } from '@ozan.e/jikz/circuits'

const pic = picture({ shapes: circuitShapes })  // like \usetikzlibrary{circuits.ee}
```

For the symbols of IEC 60617, TikZ's `circuits.ee.IEC`, hand it
`iecCircuitShapes` instead: they have the same names and ports.

Gives the picture the symbol names. The set itself types them: `shape:
'resistor'` autocompletes, `'resitor'` is a compile error, and
`{ ...allShapes, ...circuitShapes }` is how to keep the geometric
shapes alongside.

## Symbols

| name | typed builder | ports | variants |
|---|---|---|---|
| resistor | `circuit.resistor()` | `in`, `out` | — |
| capacitor | `circuit.capacitor()` | `in`, `out` | normal, `polarized` |
| inductor | `circuit.inductor()` | `in`, `out` | — |
| diode | `circuit.diode()` | `in`, `out` | normal, `zener`, `led` |
| switch | `circuit.switch()` | `in`, `out` | open, `closed` |
| voltage source | `circuit.voltageSource()` | `in` (also `-`), `out` (also `+`) | — |
| current source | `circuit.currentSource()` | `in`, `out` | — |
| ground | `circuit.ground()` | `in` | — |
| op amp | `circuit.opAmp()` | `-`, `+`, `out` | — |

Symbols have an **intrinsic size** and never stretch to fit text:
60×20px with the leads, sources 60×36, the ground 24×18 and the op amp
60×50. `width` and `height` change it. `portNames` of a symbol lists its
ports, and the types `TwoTerminalPort`, `OpAmpPort` and so on name them.
Orientation: `rotate: 90` for a branch that goes down the page,
`rotate: -90` for one that goes up; the signs in a symbol stay upright.
Place by a specific terminal with `anchor` —
`circuit.ground({ at: p, anchor: 'in' })` puts the `in` port at `p`
(TikZ `at + anchor=`).

**Sources drive current from `in` to `out`**: a voltage source has its
`+` at `out`, and the arrow of a current source points there. One with
the `+` on top is therefore `rotate: -90`, and the circuit goes on from
its `out`:

```ts
pic.node('V1', circuit.voltageSource({ at: point(60, 120), rotate: -90 }))
wire(pic, ['V1.out', point(60, 60), 'R1.in'])
```

## ANSI and IEC

Every symbol comes in two standards, with the same name, ports and
leads, so a drawing can change from one to the other:

| | ANSI/IEEE | IEC 60617 |
|---|---|---|
| shape set | `circuitShapes` | `iecCircuitShapes` |
| builders | `circuit` | `iecCircuit` |
| resistor | zigzag | box |
| polarized capacitor | the plate at `out` is curved | straight plates, `+` at `in` |
| diode | plain triangle | the lead runs through it |
| Zener diode | both ends of the bar bend out | one square hook |
| switch | between two dots; `closed` is a straight line | no dots; `closed` is a break contact |
| voltage source | `−` and `+` in the circle | the line goes through it |
| current source | an arrow in the circle | a line across |
| op amp | triangle | box with `▷∞` |

Inductor, plain capacitor and ground are the same in both. For one
symbol of the other standard, there is the option `standard`:
`circuit.resistor({ at: p, standard: 'iec' })`.

## Two ways to reference

```ts
// Strings — TikZ-familiar; the set types the name, ports are checked at runtime:
pic.node('R1', { shape: 'resistor', at: p })
wire(pic, ['R1.out', 'D1.in'])   // typo'd port → AnchorError listing valid names

// Typed builders — compile-checked, autocomplete everything:
pic.node('D1', circuit.diode({ at: p, variant: 'led' }))

// Typed instances — ports as Points:
import { resistor, opAmp } from '@ozan.e/jikz/circuits'
const r1 = resistor({ center: p })
pic.node('R1', { shape: r1 })
wire(pic, [r1.out, u1.minus])    // port typos are compile errors
```

Both styles produce the same objects and mix freely — see
[`examples/circuit-typed-api.ts`](../../examples/circuit-typed-api.ts).

The typed ports read the instance you built, and `rotate` on the node
turns a *copy*: `r1.out` keeps its place from before the rotation, while
`pic.resolve('R1.out')`, or `'R1.out'` as an edge's end, gives the turned
one. On a rotated node, go through the picture.

## Wiring

```ts
import { wire, junctionDot } from '@ozan.e/jikz/circuits'

wire(pic, ['V1.out', point(60, 60), 'R1.in']) // chained endpoints, arrows off
pic.fill(junctionDot(point(220, 60)))         // connection dot
```

`wire()` accepts name.port strings, typed port `Point`s, and raw
points in one chain. Full schematics:
[RC filter](../../examples/circuit-rc-filter.ts),
[inverting amplifier](../../examples/circuit-opamp.ts).

## Under the hood

Symbols are built only on **public seams** — `defineShape`, port
anchors, `rotate` — so the extension doubles as the proof that jikz's
extensibility API is sufficient for a real TikZ-library-sized domain.
`PortedShape` (in `geometry/PortedShape`) is the base class: a box with
a port table; unknown anchor names throw `AnchorError` — naming the
ports the shape does answer to — instead of silently mis-resolving. It
lives in `geometry` rather than here because the logic gates use it too;
`ports.ts` keeps what is circuit-specific (`TwoTerminalSymbol`, the
names of the ports). [Writing an extension](../concepts/extending.md)
shows how to make your own.
