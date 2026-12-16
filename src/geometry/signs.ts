/** Signs drawn with the pen, as on a technical drawing: what symbols have written in them. */
import { point } from '../core/Point'

/** Each in a box 1 high, from its top left corner, with how wide it is. */
const SIGNS = {
  '+': [1, 'M 0 0.5 L 1 0.5 M 0.5 0 L 0.5 1'],
  '-': [1, 'M 0 0.5 L 1 0.5'],
  '1': [0.3, 'M 0 0.25 L 0.3 0 L 0.3 1'],
  '=1': [1.15, 'M 0 0.34 L 0.6 0.34 M 0 0.66 L 0.6 0.66 M 0.85 0.25 L 1.15 0 L 1.15 1'],
  '≥1': [1.15, 'M 0 0.1 L 0.6 0.38 L 0 0.66 M 0 0.94 L 0.6 0.94 M 0.85 0.25 L 1.15 0 L 1.15 1'],
  '&': [
    0.8,
    'M 0.8 1 L 0.21 0.33 C 0.06 0.16 0.16 0 0.34 0 C 0.52 0 0.6 0.18 0.46 0.31' +
      ' C 0.36 0.4 0 0.5 0 0.74 C 0 0.9 0.13 1 0.3 1 C 0.52 1 0.7 0.82 0.78 0.56',
  ],
  '∞': [2, 'M 1 0.5 C 1.4 -0.1 2 0 2 0.5 C 2 1 1.4 1.1 1 0.5 C 0.6 -0.1 0 0 0 0.5 C 0 1 0.6 1.1 1 0.5'],
} as const satisfies Record<string, readonly [width: number, d: string]>

export type SignName = keyof typeof SIGNS

const round = (v: number) => Math.round(v * 1000) / 1000 || 0

/**
 * A sign with its middle at (x, y), `height` px high, as path data:
 * upright on the page when its shape is `turned` by so many degrees.
 */
export function sign(name: SignName, x: number, y: number, height: number, turned = 0): string {
  const [width, d] = SIGNS[name]
  return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u: string, v: string) => {
    const p = point((Number(u) - width / 2) * height, (Number(v) - 0.5) * height).rotate(-turned)
    return `${round(x + p.x)} ${round(y + p.y)}`
  })
}
