import { picture, point, rect, basicShapes } from '@ozan.e/jikz'

// The Transformer: the encoder on the left, the decoder on the right.
// Each stack is a list of blocks, bottom to top. The residual
// connections, which go round every sublayer to its "Add & Norm", are
// one helper, called five times.

const ENC = 120
const DEC = 325
const COLORS = { embed: '#fce7f3', attention: '#ffedd5', norm: '#fef9c3', feed: '#dbeafe', linear: '#ede9fe', softmax: '#dcfce7' }

export default function render(container: HTMLElement) {
  const pic = picture({
    shapes: basicShapes,
    every: {
      node: { stroke: '#475569', strokeWidth: 1.2, roundedCorners: 4 },
      edge: { stroke: '#475569', strokeWidth: 1.2 },
      path: { stroke: '#475569', strokeWidth: 1.2 },
    },
  })

  // The layers that are repeated N times
  for (const [x, top] of [[ENC, 318], [DEC, 206]] as const) {
    pic.filldraw(rect(x - 82, top, 164, 512 - top), { style: { fill: '#f8fafc', stroke: '#94a3b8', roundedCorners: 10 } })
  }
  pic.text(point(ENC - 82, 415), 'N ×', { at: 'west', distance: 6, style: { fontSize: 13 } })
  pic.text(point(DEC + 82, 359), 'N ×', { at: 'east', distance: 6, style: { fontSize: 13 } })

  const block = (name: string, x: number, y: number, text: string, kind: keyof typeof COLORS) =>
    pic.node(name, {
      at: point(x, y), text, shape: 'rectangle', width: 112, height: kind === 'norm' ? 20 : 34,
      style: { fill: COLORS[kind] }, textStyle: { fontSize: 11, fill: '#0f172a' },
    })

  for (const [s, x, input] of [['enc', ENC, 'Inputs'], ['dec', DEC, 'Outputs (shifted right)']] as const) {
    pic.text(point(x, 632), input, { style: { fontSize: 11 } })
    block(`${s}-embed`, x, 591, 'Embedding', 'embed')
    pic.node(`${s}-plus`, { at: point(x, 541), text: '+', shape: 'circle', width: 20, height: 20, style: { fill: '#ffffff' } })
    pic.edge(point(x, 624), `${s}-embed`, { arrowEnd: 'stealth' })
    pic.edge(`${s}-embed`, `${s}-plus`, { arrowEnd: 'stealth' })
  }
  pic.text(point((ENC + DEC) / 2, 541), 'Positional\nencoding', { style: { fontSize: 11 } })
  pic.edge(point(ENC + 66, 541), 'enc-plus', { arrowEnd: 'stealth' })
  pic.edge(point(DEC - 66, 541), 'dec-plus', { arrowEnd: 'stealth' })

  block('enc-att', ENC, 463, 'Multi-head\nattention', 'attention')
  block('enc-norm1', ENC, 430, 'Add & Norm', 'norm')
  block('enc-ff', ENC, 373, 'Feed forward', 'feed')
  block('enc-norm2', ENC, 340, 'Add & Norm', 'norm')

  block('dec-self', DEC, 463, 'Masked multi-\nhead attention', 'attention')
  block('dec-norm1', DEC, 430, 'Add & Norm', 'norm')
  block('dec-cross', DEC, 351, 'Multi-head\nattention', 'attention')
  block('dec-norm2', DEC, 318, 'Add & Norm', 'norm')
  block('dec-ff', DEC, 261, 'Feed forward', 'feed')
  block('dec-norm3', DEC, 228, 'Add & Norm', 'norm')
  block('linear', DEC, 176, 'Linear', 'linear')
  block('softmax', DEC, 124, 'Softmax', 'softmax')
  pic.text(point(DEC, 78), 'Output probabilities', { style: { fontSize: 11 } })

  for (const [from, to] of [
    ['enc-plus', 'enc-att'], ['enc-norm1', 'enc-ff'],
    ['dec-plus', 'dec-self'], ['dec-norm2', 'dec-ff'], ['dec-norm3', 'linear'], ['linear', 'softmax'],
  ] as const) pic.edge(from, to, { arrowEnd: 'stealth' })
  pic.edge('softmax', point(DEC, 88), { arrowEnd: 'stealth' })

  // Self-attention: query, key and value are the same three times
  for (const [x, att] of [[ENC, 'enc-att'], [DEC, 'dec-self']] as const) {
    for (const dx of [-34, 34]) {
      pic.pen({ style: { roundedCorners: 5, arrowEnd: 'stealth' } })
        .moveTo(x, 496).lineTo(x + dx, 496).lineTo(pic.resolve(att).add(point(dx, 17)))
    }
  }

  // Round a sublayer: off the main line at height y, into the norm's side
  const residual = (x: number, y: number, norm: string, side: -1 | 1) =>
    pic.pen({ style: { roundedCorners: 6, arrowEnd: 'stealth' } })
      .moveTo(x, y).lineTo(x + side * 72, y)
      .vhTo(`${norm}.${side < 0 ? 'west' : 'east'}`)
  residual(ENC, 505, 'enc-norm1', -1)
  residual(ENC, 407, 'enc-norm2', -1)
  residual(DEC, 505, 'dec-norm1', 1)
  residual(DEC, 408, 'dec-norm2', 1)
  residual(DEC, 295, 'dec-norm3', 1)

  // Cross-attention: the query from below, key and value from the encoder
  pic.pen({ style: { roundedCorners: 5, arrowEnd: 'stealth' } })
    .moveTo('dec-norm1.north').lineTo(DEC, 408).lineTo(DEC + 34, 408).lineTo(DEC + 34, 368)
  const memory = { stroke: '#dc2626', strokeWidth: 1.6, roundedCorners: 6, arrowEnd: 'stealth' }
  pic.pen({ style: memory })
    .moveTo('enc-norm2.north').lineTo(ENC, 296).lineTo(222, 296).lineTo(222, 389).lineTo(DEC, 389).lineTo(DEC, 368)
  pic.pen({ style: memory })
    .moveTo(DEC - 50, 389).lineTo(DEC - 34, 389).lineTo(DEC - 34, 368)

  pic.mount(container, { fit: true, padding: 12 })
}
