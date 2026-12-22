import type { MigrationRow } from './types'

/** Up to this many rows a graph fits on a screen, and folding would only hide it. */
export const FOLD_ABOVE = 24

/** A run shorter than this is not worth a line of its own. */
const MIN_RUN = 4

/** One line of a drawn graph: a migration, or a run of them folded into one. */
export type GraphItem =
  | { kind: 'row'; row: MigrationRow }
  | {
      kind: 'fold'
      /** The migrations folded away, newest first. */
      rows: MigrationRow[]
      /** The lane they all sit on, and the lanes that simply pass beside them. */
      lane: number
      passThrough: number[]
    }

/**
 * A migration nothing happens at: one parent, one child, straight down its own lane. Heads, merges,
 * fork points and first migrations are where a graph is read, so they are never folded.
 */
const isLinear = (row: MigrationRow) =>
  !row.phantom &&
  !row.isHead &&
  !row.isMerge &&
  !row.isFork &&
  row.parents.length === 1 &&
  row.children.length === 1 &&
  row.incoming.length === 1 &&
  row.incoming[0] === row.lane &&
  row.outgoing.length === 1 &&
  row.outgoing[0] === row.lane

/**
 * Folds each long run of linear migrations into one line, so that the forks and merges of a long
 * history fit on a screen together. `keep` names rows that must stay visible whatever they are:
 * the one that is open, the ones a filter matched, the ones a warning is about.
 */
export const foldLinearRuns = (
  rows: MigrationRow[],
  { keep = () => false }: { keep?: (row: MigrationRow) => boolean } = {},
): GraphItem[] => {
  const items: GraphItem[] = []
  let run: MigrationRow[] = []

  const flush = () => {
    const [first] = run
    if (first && run.length >= MIN_RUN)
      items.push({ kind: 'fold', rows: run, lane: first.lane, passThrough: first.passThrough })
    else for (const row of run) items.push({ kind: 'row', row })
    run = []
  }

  for (const row of rows) {
    const [first] = run
    const foldable = isLinear(row) && !keep(row)
    const continues =
      first !== undefined &&
      first.lane === row.lane &&
      first.passThrough.join() === row.passThrough.join()
    if (!foldable || !continues) flush()
    if (foldable) run.push(row)
    else items.push({ kind: 'row', row })
  }
  flush()
  return items
}

/** Every row on a line of its own. */
export const unfolded = (rows: MigrationRow[]): GraphItem[] =>
  rows.map((row) => ({ kind: 'row', row }))
