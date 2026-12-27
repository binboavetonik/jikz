/**
 * The playground's compiler: what is typed, TypeScript with imports, to
 * the body of a function that takes `require`, `exports` and `__tick`.
 * Types are dropped, not checked, and every line stays on its line, so
 * that an error can name it.
 */
import { transform } from 'sucrase'
import { parse } from 'acorn'
import { full } from 'acorn-walk'

export function compile(source: string): string {
  const { code } = transform(source, { transforms: ['typescript', 'imports'], production: true })
  return guardLoops(code)
}

/**
 * A call of `__tick()` at the start of every loop's body. The code runs
 * as it is typed, and `for (let i = 0; i < 5; )` on the way to `i++`
 * would hang the page.
 */
function guardLoops(code: string): string {
  const inserts: [at: number, text: string][] = []
  full(parse(code, { ecmaVersion: 'latest', sourceType: 'script' }), (node) => {
    if (!/^(For|ForIn|ForOf|While|DoWhile)Statement$/.test(node.type)) return
    const { body } = node as unknown as { body: { start: number; end: number } }
    inserts.push([body.start, '{__tick();'], [body.end, '}'])
  })
  inserts.sort((a, b) => a[0] - b[0])
  let out = ''
  let from = 0
  for (const [at, text] of inserts) {
    out += code.slice(from, at) + text
    from = at
  }
  return out + code.slice(from)
}
