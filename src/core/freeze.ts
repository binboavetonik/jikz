/**
 * Freeze a table the library exports, with the plain objects and arrays
 * in it: one picture cannot change what the next one draws with.
 */
export function freeze<T>(value: T): T {
  if (Array.isArray(value) || (value && Object.getPrototypeOf(value) === Object.prototype)) {
    Object.values(value as object).forEach(freeze)
    Object.freeze(value)
  }
  return value
}
