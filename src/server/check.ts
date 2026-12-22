import fs from 'fs'
import path from 'path'
import { isPostgres, MERGE_HEADS, resolveConflicts } from '../shared/commands'
import type { Graph, GraphWarning } from '../shared/types'
import { canonicalDir } from './discover'
import { createScanner, GraphError } from './scan'

/** What the guard exits with. 2 is "could not check", which is never the same as "all good". */
export const EXIT = { ok: 0, forked: 1, unchecked: 2 } as const

export type GuardOptions = {
  migrationsDir: string
  /** Pass on a folder that holds no migration yet, or is not there yet. */
  allowEmpty?: boolean
  /** Fail on warnings as well as on a fork. */
  strict?: boolean
}

export type GuardResult = {
  /** The folder as shown: relative to the working directory when it is inside it. */
  dir: string
  code: (typeof EXIT)[keyof typeof EXIT]
  /**
   * `missing` and `empty` are a folder with nothing to check, `unreadable` one that could not be
   * read as a graph; `warnings` is a single head with warnings under `--strict`.
   */
  status: 'ok' | 'forked' | 'warnings' | 'empty' | 'missing' | 'unreadable'
  migrations: number
  heads: string[]
  warnings: GraphWarning[]
  /** Set when `status` is `unreadable`. */
  error?: { kind: string; message: string; folders: string[] }
  /** The graph it was all read from, when there was one to read. */
  graph?: Graph
}

/** Reads a folder and settles the verdict, without printing anything. */
export const inspectMigrations = ({
  migrationsDir,
  allowEmpty = false,
  strict = false,
}: GuardOptions): GuardResult => {
  const root = path.resolve(migrationsDir)
  // Relative when the folder is under the working directory, absolute when it is not: a trail of
  // `../../..` in a CI log helps nobody.
  const dir = canonicalDir(process.cwd(), root)
  const nothing = { dir, migrations: 0, heads: [], warnings: [] }

  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory())
    return { ...nothing, status: 'missing', code: allowEmpty ? EXIT.ok : EXIT.unchecked }

  let graph: Graph
  try {
    graph = createScanner({ migrationsDir: root }).buildGraph()
  } catch (error) {
    return {
      ...nothing,
      status: 'unreadable',
      code: EXIT.unchecked,
      error:
        error instanceof GraphError
          ? { kind: error.kind, message: error.message, folders: error.folders }
          : {
              kind: 'unexpected',
              message: error instanceof Error ? error.message : String(error),
              folders: [],
            },
    }
  }

  const migrations = graph.rows.filter((row) => !row.phantom).length
  const found = { dir, migrations, heads: graph.heads, warnings: graph.warnings, graph }
  if (migrations === 0)
    return { ...found, status: 'empty', code: allowEmpty ? EXIT.ok : EXIT.unchecked }
  if (graph.heads.length > 1) return { ...found, status: 'forked', code: EXIT.forked }
  if (strict && graph.warnings.length > 0)
    return { ...found, status: 'warnings', code: EXIT.forked }
  return { ...found, status: 'ok', code: EXIT.ok }
}

const printWarnings = ({ dir, warnings }: GuardResult) => {
  for (const warning of warnings) console.warn(`⚠ ${dir}/${warning.folder} ${warning.message}`)
}

const printResult = (result: GuardResult, { strict }: { strict: boolean }) => {
  const { dir, heads, graph } = result
  const dialect = graph?.dialect ?? ''

  switch (result.status) {
    case 'missing':
      if (result.code === EXIT.ok) {
        console.log(`✓ ${dir} is not there yet: nothing to check (--allow-empty)`)
        return
      }
      console.error(`✗ no such folder: ${path.resolve(dir)}`)
      console.error('  Nothing was checked. Name the migrations folder: drizzle-graph check <path>')
      return

    case 'empty':
      if (result.code === EXIT.ok) {
        console.log(`✓ ${dir} holds no migration yet: nothing to check (--allow-empty)`)
        return
      }
      console.error(`✗ ${dir} holds no migration: nothing was checked`)
      console.error(
        fs.existsSync(path.join(path.resolve(dir), 'meta', '_journal.json'))
          ? '  It looks like a Drizzle Kit v0 folder (meta/_journal.json), which has no graph to read.'
          : '  A Drizzle Kit v1 folder holds one directory per migration, each with a snapshot.json.\n' +
              '  Pass --allow-empty if the project has no migration yet.',
      )
      return

    case 'unreadable':
      console.error(`✗ could not read ${dir}: nothing was checked`)
      console.error(`  ${result.error?.message ?? 'unexpected error'}`)
      if (result.error?.kind === 'conflict-markers')
        console.error('  Resolve the merge in that file, or restore it from git, then run again.')
      return

    case 'forked':
      printWarnings(result)
      console.error(`✗ ${dir} has ${heads.length} open heads:`)
      for (const folder of heads) console.error(`    ${folder}`)
      console.error('')
      console.error(
        '  Merging this would leave the target branch forked, and drizzle-kit check stays',
      )
      console.error('  green on a fork as long as its branches commute. Collapse them first:')
      console.error('')
      console.error(`    ${MERGE_HEADS}`)
      console.error('')
      console.error('  That writes an empty migration whose prevIds are every current head.')
      console.error('  drizzle-kit refuses it while the branches conflict; then run')
      console.error('')
      console.error(`    ${resolveConflicts(dialect)}`)
      console.error('')
      console.error(
        isPostgres(dialect)
          ? '  which deletes the conflicting migrations and generates one from the schema. Only\n' +
              '  do that when no shared database ran them.'
          : '  and give the merge migration the SQL that reconciles the two branches.',
      )
      return

    case 'warnings':
      printWarnings(result)
      console.error(
        `✗ ${dir} has a single head, ${heads[0]}, and ${result.warnings.length} warning${result.warnings.length > 1 ? 's' : ''} (--strict)`,
      )
      return

    case 'ok':
      printWarnings(result)
      console.log(`✓ ${dir} has a single head: ${heads[0]}`)
      if (result.warnings.length > 0 && !strict)
        console.log('  Warnings do not fail the guard; --strict makes them.')
  }
}

/**
 * The CI guard: prints what it found and returns the exit code. 0 is one head, 1 a fork (or a
 * warning under `strict`), 2 a folder that could not be checked at all.
 */
export const checkMigrationHeads = (options: GuardOptions) => {
  const result = inspectMigrations(options)
  printResult(result, { strict: options.strict ?? false })
  return result.code
}
