/**
 * Code in a link: deflated, then base64url, behind the `#`, which a
 * browser does not send to the server.
 */

/** Longer than any drawing, and short enough that a made-up link cannot fill the memory. */
export const MAX_SHARED = 200_000

const pipe = (bytes: Uint8Array, through: CompressionStream | DecompressionStream): ReadableStreamDefaultReader<Uint8Array> =>
  (new Blob([bytes as BlobPart]).stream() as ReadableStream).pipeThrough(through).getReader()

async function collect(reader: ReadableStreamDefaultReader<Uint8Array>, max = Infinity): Promise<Uint8Array> {
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > max) {
      await reader.cancel()
      throw new Error('The code in this link is too long.')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}

export async function encode(source: string): Promise<string> {
  const bytes = await collect(pipe(new TextEncoder().encode(source), new CompressionStream('deflate-raw')))
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Throws if the text is damaged or too long. */
export async function decode(text: string): Promise<string> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(await collect(pipe(bytes, new DecompressionStream('deflate-raw')), MAX_SHARED))
}
