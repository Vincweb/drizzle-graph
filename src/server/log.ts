import { FOLD_ABOVE, foldLinearRuns, unfolded } from '../shared/fold'
import type { MigrationRow } from '../shared/types'
import { EXIT, inspectMigrations, printUnchecked, rowLabel } from './check'
import { painter, renderGraph, wantsColor } from './terminal'

export type LogOptions = {
  migrationsDir: string
  /** Every migration on a line of its own, however long the linear runs. */
  all?: boolean
  /** A git ref to tell the heads apart by. */
  base?: string
  /** Print the graph as one JSON document on stdout, and nothing else. */
  json?: boolean
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

/** What a row adds after its name: the summary of its SQL, and who committed it. */
const details = (row: MigrationRow) =>
  [row.badges.map((badge) => badge.label).join(' '), row.commit?.author ?? '']
    .filter(Boolean)
    .join(' · ')

/**
 * The graph in the terminal, `git log --graph` style, newest first. It is a view, not a guard: it
 * exits 0 on a fork, and 2 only when there is no graph to print.
 */
export const logMigrationGraph = ({
  migrationsDir,
  all = false,
  base,
  json = false,
}: LogOptions) => {
  const result = inspectMigrations({ migrationsDir, base })
  const { graph } = result

  if (json) {
    console.log(
      JSON.stringify(
        graph
          ? { dir: result.dir, ...graph }
          : { dir: result.dir, status: result.status, error: result.error ?? null },
        null,
        2,
      ),
    )
    return graph && result.migrations > 0 ? EXIT.ok : EXIT.unchecked
  }

  if (printUnchecked(result, painter(wantsColor(process.stderr)))) return EXIT.unchecked
  if (!graph) return EXIT.unchecked

  const paint = painter(wantsColor(process.stdout))
  const warned = new Set(result.warnings.map((warning) => warning.folder))
  // A graph that fits on a screen is printed whole: folding it would only hide it.
  const fold = !all && graph.rows.length > FOLD_ABOVE
  const items = fold
    ? foldLinearRuns(graph.rows, { keep: (row) => warned.has(row.folder) })
    : unfolded(graph.rows)

  const lines = renderGraph(items, {
    laneCount: graph.laneCount,
    paint,
    label: (row) => {
      const extra = details(row)
      return `${rowLabel(row, paint, result)}${extra ? `  ${paint.dim(extra)}` : ''}`
    },
    foldLabel: (rows) => `${plural(rows.length, 'linear migration')}, shown with --all`,
  })
  for (const line of lines) console.log(line)

  const merges = graph.rows.filter((row) => row.isMerge).length
  console.log('')
  console.log(
    paint.dim(
      [
        `${result.dir}`,
        plural(result.migrations, 'migration'),
        result.heads.length === 1 ? '1 head' : `${result.heads.length} open heads`,
        plural(merges, 'merge'),
      ].join(' · '),
    ),
  )
  for (const warning of result.warnings)
    console.warn(`${paint.yellow('⚠')} ${result.dir}/${warning.folder} ${warning.message}`)
  return EXIT.ok
}
