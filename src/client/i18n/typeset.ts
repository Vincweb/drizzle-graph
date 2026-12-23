/** French puts a space before these, one a line must not break on. */
const spaced = (text: string) => text.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')

/**
 * A French dictionary with those spaces made unbreakable, in its sentences and in what its
 * functions return, so it can be written with the space bar.
 */
export const typeset = <T>(value: T): T => {
  if (typeof value === 'string') return spaced(value) as T
  if (typeof value === 'function') {
    const write = value as unknown as (...args: unknown[]) => unknown
    return ((...args: unknown[]) => typeset(write(...args))) as T
  }
  if (Array.isArray(value)) return value.map((item: unknown) => typeset(item)) as T
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, typeset(item as unknown)]),
    ) as T
  return value
}
