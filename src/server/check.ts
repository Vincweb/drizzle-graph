import fs from 'fs'
import path from 'path'
import { isPostgres, MERGE_HEADS, resolveConflicts } from '../shared/commands'
import { foldLinearRuns } from '../shared/fold'
import type { Graph, GraphWarning, MigrationRow } from '../shared/types'
import { canonicalDir } from './discover'
import { createScanner, GraphError } from './scan'
import { painter, renderGraph, wantsColor, type Paint } from './terminal'

/** What the guard exits with. 2 is "could not check", which is never the same as "all good". */
export const EXIT = { ok: 0, forked: 1, unchecked: 2 } as const

export type GuardOptions = {
  migrationsDir: string
  /** Pass on a folder that holds no migration yet, or is not there yet. */
  allowEmpty?: boolean
  /** Fail on warnings as well as on a fork. */
  strict?: boolean
  /** A git ref to tell the heads apart by — the pull request's target branch, `origin/main`. */
  base?: string
  /** Print the verdict as one JSON document on stdout, and nothing else. */
  json?: boolean
}

export type GuardResult = {
  /** The folder as shown: relative to the working directory when it is inside it. */
  dir: string
  code: (typeof EXIT)[keyof typeof EXIT]
  /**
   * `missing` and `empty` are a folder with nothing to check, `unreadable` one that could not be
   * read as a graph; `warnings` is a single head with warnings under `strict`.
   */
  status: 'ok' | 'forked' | 'warnings' | 'empty' | 'missing' | 'unreadable'
  migrations: number
  heads: string[]
  /** The nearest migration every open head descends from, when there are several and one exists. */
  forkPoint: string | null
  /**
   * Set when a base was asked for. `resolved` is false when git could not read the ref, and then
   * `heads` — the open heads that ref already holds — is empty.
   */
  base?: { ref: string; resolved: boolean; heads: string[] }
  warnings: GraphWarning[]
  /** Set when `status` is `unreadable`. */
  error?: { kind: string; message: string; folders: string[] }
  /** The folder's path inside its repository, for an annotation to point at a file. */
  repoPath: string
  /** The graph it was all read from, when there was one to read. */
  graph?: Graph
}

/** The newest migration every open head descends from: where their branches parted. */
const forkPointOf = ({ rows, heads }: Graph) => {
  if (heads.length < 2) return null
  const byFolder = new Map(rows.map((row) => [row.folder, row]))
  const ancestry = heads.map((head) => {
    const seen = new Set<string>()
    const queue = [head]
    for (let folder = queue.pop(); folder !== undefined; folder = queue.pop()) {
      if (seen.has(folder)) continue
      seen.add(folder)
      queue.push(...(byFolder.get(folder)?.parentFolders ?? []))
    }
    return seen
  })
  // Rows run newest first, so the first one they all share is the nearest.
  return rows.find((row) => ancestry.every((seen) => seen.has(row.folder)))?.folder ?? null
}

/** Reads a folder and settles the verdict, without printing anything. */
export const inspectMigrations = ({
  migrationsDir,
  allowEmpty = false,
  strict = false,
  base,
}: GuardOptions): GuardResult => {
  const root = path.resolve(migrationsDir)
  // Relative when the folder is under the working directory, absolute when it is not: a trail of
  // `../../..` in a CI log helps nobody.
  const dir = canonicalDir(process.cwd(), root)
  const nothing = {
    dir,
    migrations: 0,
    heads: [],
    forkPoint: null,
    warnings: [],
    repoPath: path.basename(root),
  }

  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory())
    return { ...nothing, status: 'missing', code: allowEmpty ? EXIT.ok : EXIT.unchecked }

  const scanner = createScanner({ migrationsDir: root })
  let graph: Graph
  try {
    graph = scanner.buildGraph()
  } catch (error) {
    return {
      ...nothing,
      repoPath: scanner.repoPath(),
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
  const onBase = base === undefined ? undefined : scanner.foldersAt(base)
  const found = {
    dir,
    migrations,
    heads: graph.heads,
    forkPoint: forkPointOf(graph),
    warnings: graph.warnings,
    repoPath: graph.repoPath,
    graph,
    ...(base !== undefined && {
      base: {
        ref: base,
        resolved: onBase != null,
        heads: graph.heads.filter((head) => onBase?.includes(head)),
      },
    }),
  }

  if (migrations === 0)
    return { ...found, status: 'empty', code: allowEmpty ? EXIT.ok : EXIT.unchecked }
  if (graph.heads.length > 1) return { ...found, status: 'forked', code: EXIT.forked }
  if (strict && graph.warnings.length > 0)
    return { ...found, status: 'warnings', code: EXIT.forked }
  return { ...found, status: 'ok', code: EXIT.ok }
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

/** What follows a migration's lanes in the terminal: its folder, then what it is. */
export const rowLabel = (
  row: MigrationRow,
  paint: Paint,
  { base, forkPoint }: Pick<GuardResult, 'base' | 'forkPoint'>,
) => {
  if (row.phantom) return paint.dim(`unknown parent snapshot ${row.id}`)
  const tags: string[] = []
  if (row.isHead) {
    const where = !base?.resolved
      ? ''
      : base.heads.includes(row.folder)
        ? ` · already on ${base.ref}`
        : ' · new on this branch'
    tags.push(paint.cyan(`head${where}`))
  }
  if (row.isMerge) tags.push(paint.dim('merge'))
  if (row.folder === forkPoint) tags.push(paint.yellow('fork point'))
  else if (row.isFork) tags.push(paint.dim('fork'))
  const name = row.isHead ? paint.bold(row.folder) : row.folder
  return [name, ...tags].join('  ')
}

const foldLabel = (rows: MigrationRow[]) => plural(rows.length, 'linear migration')

/** The part of the graph a fork is about: from the newest row down to where the heads parted. */
const drawFork = (result: GuardResult, paint: Paint) => {
  const { graph, forkPoint } = result
  if (!graph) return []
  const last = graph.rows.findIndex((row) => row.folder === forkPoint)
  const rows = last === -1 ? graph.rows : graph.rows.slice(0, last + 1)
  const warned = new Set(result.warnings.map((warning) => warning.folder))
  return renderGraph(foldLinearRuns(rows, { keep: (row) => warned.has(row.folder) }), {
    laneCount: graph.laneCount,
    paint,
    label: (row) => rowLabel(row, paint, result),
    foldLabel,
  })
}

/** Which heads this branch is answerable for, in a sentence, when a base told them apart. */
const blame = ({ base, heads }: GuardResult) => {
  if (!base?.resolved) return null
  const added = heads.length - base.heads.length
  if (added === 0)
    return `${base.ref} is already forked: every one of these heads is on it. This branch did not open them, but the next merge has to collapse them.`
  if (base.heads.length === 0) return `None of these heads is on ${base.ref} yet.`
  return `This branch adds ${plural(added, 'head')} beside the ${base.heads.length === 1 ? 'one' : base.heads.length} already on ${base.ref}.`
}

/** Escapes for a GitHub workflow command: the message, and the stricter set for a property. */
const annotationData = (text: string) =>
  text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
const annotationProperty = (text: string) =>
  annotationData(text).replace(/:/g, '%3A').replace(/,/g, '%2C')

const annotation = (
  level: 'error' | 'warning',
  { file, title, message }: { file?: string; title: string; message: string },
) =>
  `::${level} ${[file && `file=${annotationProperty(file)}`, `title=${annotationProperty(title)}`]
    .filter(Boolean)
    .join(',')}::${annotationData(message)}`

/**
 * The same verdict as lines GitHub Actions turns into annotations on the pull request, each
 * pointing at the snapshot it is about.
 */
export const annotations = (result: GuardResult, { strict = false } = {}) => {
  const snapshot = (folder: string) => `${result.repoPath}/${folder}/snapshot.json`
  const lines: string[] = []

  if (result.status === 'unreadable')
    lines.push(
      annotation('error', {
        file: result.error?.folders[0] && snapshot(result.error.folders[0]),
        title: 'Migrations folder could not be read',
        message: result.error?.message ?? 'unexpected error',
      }),
    )
  if (result.status === 'missing' || result.status === 'empty')
    if (result.code !== EXIT.ok)
      lines.push(
        annotation('error', {
          title: 'No migration was checked',
          message:
            result.status === 'missing'
              ? `${result.dir} is not a folder.`
              : `${result.dir} holds no migration.`,
        }),
      )

  if (result.status === 'forked') {
    // The heads this branch brought, when a base says which; all of them when nothing does.
    const added = result.heads.filter((head) => !result.base?.heads.includes(head))
    for (const head of added.length ? added : result.heads)
      lines.push(
        annotation('error', {
          file: snapshot(head),
          title: `${result.heads.length} open heads`,
          message: `${head} is one of ${result.heads.length} open heads of ${result.dir}. Collapse them with: ${MERGE_HEADS}`,
        }),
      )
  }

  for (const warning of result.warnings)
    lines.push(
      annotation(strict ? 'error' : 'warning', {
        file: snapshot(warning.folder),
        title: 'Migration warning',
        message: `${warning.folder} ${warning.message}`,
      }),
    )
  return lines
}

/** The verdict as data, for a script: what `--json` prints. */
export const guardReport = (result: GuardResult) => {
  const dialect = result.graph?.dialect ?? ''
  return {
    dir: result.dir,
    status: result.status,
    exitCode: result.code,
    migrations: result.migrations,
    heads: result.heads.map((folder) => ({
      folder,
      ...(result.base?.resolved && { onBase: result.base.heads.includes(folder) }),
    })),
    forkPoint: result.forkPoint,
    base: result.base ? { ref: result.base.ref, resolved: result.base.resolved } : null,
    warnings: result.warnings,
    error: result.error ?? null,
    commands:
      result.status === 'forked'
        ? { collapse: MERGE_HEADS, ifTheyConflict: resolveConflicts(dialect) }
        : null,
  }
}

const printWarnings = ({ dir, warnings }: GuardResult, paint: Paint) => {
  for (const warning of warnings)
    console.warn(`${paint.yellow('⚠')} ${dir}/${warning.folder} ${warning.message}`)
}

/** Why nothing could be read, for the guard and for `log` alike. Returns false when it could. */
export const printUnchecked = (result: GuardResult, paint: Paint) => {
  const { dir } = result
  const cross = paint.red('✗')

  if (result.status === 'missing') {
    console.error(`${cross} no such folder: ${path.resolve(dir)}`)
    console.error('  Nothing was checked. Name the migrations folder: drizzle-graph check <path>')
    return true
  }
  if (result.status === 'empty') {
    console.error(`${cross} ${dir} holds no migration: nothing was checked`)
    console.error(
      fs.existsSync(path.join(path.resolve(dir), 'meta', '_journal.json'))
        ? '  It looks like a Drizzle Kit v0 folder (meta/_journal.json), which has no graph to read.'
        : '  A Drizzle Kit v1 folder holds one directory per migration, each with a snapshot.json.\n' +
            '  Pass --allow-empty if the project has no migration yet.',
    )
    return true
  }
  if (result.status === 'unreadable') {
    console.error(`${cross} could not read ${dir}: nothing was checked`)
    console.error(`  ${result.error?.message ?? 'unexpected error'}`)
    if (result.error?.kind === 'conflict-markers')
      console.error('  Resolve the merge in that file, or restore it from git, then run again.')
    return true
  }
  return false
}

const printResult = (result: GuardResult, { strict }: { strict: boolean }) => {
  const { dir, heads, graph, base } = result
  const dialect = graph?.dialect ?? ''
  const out = painter(wantsColor(process.stdout))
  const err = painter(wantsColor(process.stderr))

  if (base && !base.resolved)
    console.warn(
      `${err.yellow('⚠')} cannot read ${base.ref}, so the heads are not told apart. Fetch it first — ` +
        'in GitHub Actions, actions/checkout with fetch-depth: 0.',
    )

  if (result.code === EXIT.ok && (result.status === 'missing' || result.status === 'empty')) {
    console.log(
      result.status === 'missing'
        ? `${out.green('✓')} ${dir} is not there yet: nothing to check (--allow-empty)`
        : `${out.green('✓')} ${dir} holds no migration yet: nothing to check (--allow-empty)`,
    )
    return
  }
  if (printUnchecked(result, err)) return

  printWarnings(result, err)

  if (result.status === 'forked') {
    console.error(`${err.red('✗')} ${err.bold(`${dir} has ${heads.length} open heads`)}`)
    console.error('')
    for (const line of drawFork(result, err)) console.error(`  ${line}`)
    console.error('')
    const whose = blame(result)
    if (whose) console.error(`  ${whose}`)
    console.error(
      '  Merging this leaves the target branch forked, and drizzle-kit check stays green on a',
    )
    console.error('  fork as long as its branches commute.')
    console.error('')
    console.error(`  ${err.bold('Collapse them')}    ${err.cyan(MERGE_HEADS)}`)
    console.error(
      err.dim('                   an empty migration whose prevIds are every open head'),
    )
    console.error(`  ${err.bold('If it refuses')}    ${err.cyan(resolveConflicts(dialect))}`)
    console.error(
      err.dim(
        isPostgres(dialect)
          ? '                   the branches conflict: this deletes their migrations and generates one\n' +
              '                   from the schema — only when no shared database ran them'
          : '                   the branches conflict: give the merge migration the SQL that\n' +
              '                   reconciles them',
      ),
    )
    return
  }

  if (result.status === 'warnings') {
    console.error(
      `${err.red('✗')} ${dir} has a single head, ${heads[0]}, and ${plural(result.warnings.length, 'warning')} (--strict)`,
    )
    return
  }

  console.log(`${out.green('✓')} ${dir} has a single head: ${heads[0]}`)
  if (result.warnings.length > 0 && !strict)
    console.log(out.dim('  Warnings do not fail the guard; --strict makes them.'))
}

/**
 * The CI guard: prints what it found and returns the exit code. 0 is one head, 1 a fork (or a
 * warning under `strict`), 2 a folder that could not be checked at all.
 */
export const checkMigrationHeads = (options: GuardOptions) => {
  const result = inspectMigrations(options)
  const strict = options.strict ?? false

  if (options.json) {
    console.log(JSON.stringify(guardReport(result), null, 2))
    return result.code
  }

  printResult(result, { strict })
  // GitHub reads these off the log and pins them to the files of the pull request.
  if (process.env.GITHUB_ACTIONS === 'true')
    for (const line of annotations(result, { strict })) console.log(line)
  return result.code
}
