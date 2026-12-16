/**
 * Colours the way TikZ writes them.
 *
 * xcolor's expression syntax mixes named colours by percentage:
 * `blue!30` is 30% blue over white, `blue!30!black` 30% blue over
 * black, and `a!p!b!q!c` chains left to right. {@link color} evaluates
 * such an expression to a hex string; {@link mix} is the operation
 * underneath. The 19 xcolor base colours are in {@link xcolor}.
 *
 * The CSS names work too, behind xcolor's. Nine names mean a different
 * colour in each — `green`, `lime`, `orange`, `purple`, `violet`,
 * `brown`, `pink`, `darkgray`, `lightgray` — and here they are
 * xcolor's: `color('green')` is `#00ff00`. A name written straight into
 * a style (`stroke: 'green'`) never comes through here; the browser
 * reads it, as CSS's `#008000`.
 */
import { JikzError } from './errors'
import { cssColor } from './cssColors'

/** xcolor's base colours, as hex. */
export const xcolor: Readonly<Record<string, string>> = Object.freeze({
  red: '#ff0000',
  green: '#00ff00',
  blue: '#0000ff',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  yellow: '#ffff00',
  black: '#000000',
  gray: '#808080',
  white: '#ffffff',
  darkgray: '#404040',
  lightgray: '#bfbfbf',
  brown: '#bf8040',
  lime: '#bfff00',
  olive: '#808000',
  orange: '#ff8000',
  pink: '#ffbfbf',
  purple: '#bf0040',
  teal: '#008080',
  violet: '#800080',
})

export interface RGB {
  r: number
  g: number
  b: number
}

/**
 * Parse a colour to RGB: `#rgb`, `#rrggbb`, `rgb()`, `hsl()`, a name
 * registered with {@link registerColor}, an xcolor base name, or a CSS
 * one — looked up in that order. An `RGB` has no transparency, so a
 * colour that does throws; use `strokeOpacity` or `fillOpacity`.
 */
export function parseColor(spec: string): RGB {
  return parse(spec)
}

/** The names of one palette, lower case, as hex. */
type Names = ReadonlyMap<string, string>

function parse(spec: string, own?: Names): RGB {
  const s = spec.trim()
  const name = s.toLowerCase()
  const named = own?.get(name) ?? registered.get(name) ?? xcolor[name] ?? cssColor(name)
  if (named) return parse(named)
  let m = s.match(/^#([0-9a-f]{3})$/i)
  if (m) {
    const h = m[1]!
    return { r: parseInt(h[0]! + h[0]!, 16), g: parseInt(h[1]! + h[1]!, 16), b: parseInt(h[2]! + h[2]!, 16) }
  }
  m = s.match(/^#([0-9a-f]{6})$/i)
  if (m) {
    const h = m[1]!
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }
  }
  m = s.match(/^(rgb|hsl)a?\(([^()]*)\)$/i)
  if (m) {
    // Commas or spaces; a fourth part, after a comma or a slash, is the alpha.
    const whole = m[1]!.toLowerCase() === 'rgb' ? [255, 255, 255, 1] : [0, 100, 100, 1]
    const [a, b, c, alpha = 1, ...more] = m[2]!
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map((part, i) => {
        const n = part.match(/^([-+]?[\d.]+)(%|deg)?$/i)
        if (!n) return NaN
        return n[2] === '%' ? (Number(n[1]) * (whole[i] ?? 0)) / 100 : Number(n[1])
      })
    if ([a, b, c, alpha].every(Number.isFinite) && more.length === 0) {
      if (alpha < 1) {
        throw new JikzError(
          'invalid-argument',
          `color: "${spec}" is see-through — give the plain colour and set strokeOpacity or fillOpacity.`
        )
      }
      return whole[0] ? { r: a!, g: b!, b: c! } : hsl(a!, b!, c!)
    }
  }
  throw new JikzError(
    'invalid-argument',
    `color: cannot parse "${spec}" (expected #hex, rgb(), hsl(), an xcolor or CSS name, or a registerColor() name).`
  )
}

/** Hue in degrees, saturation and lightness 0–100. */
function hsl(h: number, saturation: number, lightness: number): RGB {
  const s = saturation / 100
  const l = lightness / 100
  const k = (n: number) => (((n + h / 30) % 12) + 12) % 12
  const f = (n: number) => 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))
  return { r: f(0), g: f(8), b: f(4) }
}

/** RGB to `#rrggbb`. */
export function toHex({ r, g, b }: RGB): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${c(r)}${c(g)}${c(b)}`
}

/**
 * Mix two colours: `weight` is the share of `a`, so `mix('blue',
 * 'white', 0.3)` is xcolor's `blue!30` and `mix(a, b, 0.5)` the
 * midpoint. Mixed in RGB, as xcolor mixes rgb-model colours.
 */
export function mix(a: string, b: string, weight: number): string {
  return blend(parseColor(a), parseColor(b), weight)
}

function blend(p: RGB, q: RGB, weight: number): string {
  const w = Math.max(0, Math.min(1, weight))
  return toHex({
    r: p.r * w + q.r * (1 - w),
    g: p.g * w + q.g * (1 - w),
    b: p.b * w + q.b * (1 - w),
  })
}

const registered = new Map<string, string>()

/**
 * Name a colour for {@link color} everywhere in the process — xcolor's
 * `\definecolor`. The value may itself be an expression. Names are
 * case-insensitive and come before xcolor's. For the colours of one
 * drawing see {@link definePalette}.
 */
export function registerColor(name: string, spec: string): string {
  const hex = color(spec)
  registered.set(name.toLowerCase(), hex)
  return hex
}

/** Forget a colour of {@link registerColor}; whether there was one. */
export function unregisterColor(name: string): boolean {
  return registered.delete(name.toLowerCase())
}

/** The names given to {@link registerColor}. */
export function registeredColors(): readonly string[] {
  return [...registered.keys()]
}

/**
 * Colours of your own, by name, that nothing else in the process sees:
 * a {@link color} that knows them too. One may be written in terms of
 * those before it.
 *
 * ```ts
 * const ink = definePalette({ brand: '#2563eb', soft: 'brand!20' })
 * pic.draw(box, { style: { stroke: ink('brand'), fill: ink('soft!50') } })
 * ```
 */
export function definePalette(colors: Readonly<Record<string, string>>): (expr: string) => string {
  const own = new Map<string, string>()
  for (const [name, expr] of Object.entries(colors)) own.set(name.toLowerCase(), evaluate(expr, own))
  return (expr) => evaluate(expr, own)
}

/**
 * Evaluate an xcolor expression to `#rrggbb`: a colour, `a!p` (p% of
 * `a` over white), `a!p!b`, or a chain `a!p!b!q!c` evaluated left to
 * right. Plain colours (`'#2563eb'`, `'blue'`, `'rgb(0,0,255)'`) pass
 * through to hex.
 */
export function color(expr: string): string {
  return evaluate(expr)
}

function evaluate(expr: string, own?: Names): string {
  const parts = expr.split('!').map((s) => s.trim())
  let acc = toHex(parse(parts[0]!, own))
  for (let i = 1; i < parts.length; i += 2) {
    const pct = Number(parts[i])
    if (!Number.isFinite(pct)) {
      throw new JikzError('invalid-argument', `color: "${expr}" — expected a percentage after "!", got "${parts[i]}".`)
    }
    acc = blend(parse(acc), parse(parts[i + 1] ?? 'white', own), pct / 100)
  }
  return acc
}
