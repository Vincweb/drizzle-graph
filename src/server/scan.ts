import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import type {
  Badge,
  CheckPayload,
  CheckReport,
  Graph,
  GraphWarning,
  MigrationRow,
} from '../shared/types'

export type GraphErrorKind = 'conflict-markers' | 'unreadable' | 'duplicate-id' | 'cycle'

/**
 * A folder that cannot be read as a graph at all. The guard answers it with "could not check"
 * rather than with a verdict, and the page names the file instead of printing a stack.
 */
export class GraphError extends Error {
  readonly kind: GraphErrorKind
  /** The migration folders at fault, for an annotation to point at. */
  readonly folders: string[]

  constructor(kind: GraphErrorKind, message: string, folders: string[]) {
    super(message)
    this.name = 'GraphError'
    this.kind = kind
    this.folders = folders
  }
}

/** What git leaves in a file it could not merge. */
const CONFLICT_MARKER = /^(<{7}|={7}|>{7})(\s|$)/m

/**
 * How a first migration says it has no parent: drizzle-kit up to 1.0.0-rc.4 wrote `[""]`, and
 * rc.5 onwards writes the nil UUID. Neither is a snapshot any folder could declare.
 */
const NO_PARENT = new Set(['', '00000000-0000-0000-0000-000000000000'])

const parseSnapshot = (raw: unknown, folder: string) => {
  if (typeof raw !== 'object' || raw === null || !('id' in raw) || !('prevIds' in raw))
    throw new GraphError('unreadable', `${folder}/snapshot.json has no "id" or no "prevIds"`, [
      folder,
    ])
  const { id, prevIds } = raw
  if (typeof id !== 'string' || !Array.isArray(prevIds))
    throw new GraphError(
      'unreadable',
      `${folder}/snapshot.json: "id" should be a string and "prevIds" a list`,
      [folder],
    )
  const parents = prevIds.filter(
    (prev): prev is string => typeof prev === 'string' && !NO_PARENT.has(prev),
  )
  const dialect = 'dialect' in raw && typeof raw.dialect === 'string' ? raw.dialect : ''
  return { id, parents: [...new Set(parents)], dialect }
}

const splitStatements = (sql: string) => {
  const statements: string[] = []
  let current = ''
  let index = 0
  while (index < sql.length) {
    const rest = sql.slice(index)
    if (rest.startsWith('--')) {
      const end = sql.indexOf('\n', index)
      index = end === -1 ? sql.length : end + 1
      current += ' '
      continue
    }
    if (rest.startsWith('/*')) {
      const end = sql.indexOf('*/', index + 2)
      index = end === -1 ? sql.length : end + 2
      current += ' '
      continue
    }
    const dollarTag = /^\$[A-Za-z_]*\$/.exec(rest)
    if (dollarTag) {
      const tag = dollarTag[0]
      const end = sql.indexOf(tag, index + tag.length)
      const stop = end === -1 ? sql.length : end + tag.length
      current += sql.slice(index, stop)
      index = stop
      continue
    }
    const char = sql[index]
    if (char === "'" || char === '"') {
      let cursor = index + 1
      while (cursor < sql.length) {
        if (sql[cursor] === char && sql[cursor + 1] === char) cursor += 2
        else if (sql[cursor] === char) break
        else cursor += 1
      }
      current += sql.slice(index, cursor + 1)
      index = cursor + 1
      continue
    }
    if (char === ';') {
      statements.push(current)
      current = ''
      index += 1
      continue
    }
    current += char
    index += 1
  }
  statements.push(current)
  return statements.map((statement) => statement.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

const cleanObjectName = (raw: string) =>
  raw
    .replace(/[();,]+$/g, '')
    .split('.')
    .map((part) => part.replace(/^"|"$/g, ''))
    .filter((part) => part !== 'public')
    .join('.')

const BADGE_LABELS: Record<string, (n: number) => string> = {
  table: (n) => `+${n} table${n > 1 ? 's' : ''}`,
  'table-': (n) => `−${n} table${n > 1 ? 's' : ''}`,
  'column+': (n) => `+${n} col${n > 1 ? 's' : ''}`,
  'column-': (n) => `−${n} col${n > 1 ? 's' : ''}`,
  'constraint+': (n) => `+${n} constraint${n > 1 ? 's' : ''}`,
  'constraint-': (n) => `−${n} constraint${n > 1 ? 's' : ''}`,
  rename: (n) => `${n} rename${n > 1 ? 's' : ''}`,
  alter: (n) => `${n} alter${n > 1 ? 's' : ''}`,
  'index+': (n) => `+${n} index${n > 1 ? 'es' : ''}`,
  'index-': (n) => `−${n} index${n > 1 ? 'es' : ''}`,
  'matview+': (n) => `+${n} matview${n > 1 ? 's' : ''}`,
  'matview-': (n) => `−${n} matview${n > 1 ? 's' : ''}`,
  refresh: (n) => `${n} refresh`,
  'view+': (n) => `+${n} view${n > 1 ? 's' : ''}`,
  'view-': (n) => `−${n} view${n > 1 ? 's' : ''}`,
  function: (n) => `${n} function${n > 1 ? 's' : ''}`,
  trigger: (n) => `${n} trigger${n > 1 ? 's' : ''}`,
  type: (n) => `${n} enum${n > 1 ? 's' : ''}`,
  sequence: (n) => `${n} sequence${n > 1 ? 's' : ''}`,
  extension: (n) => `${n} extension${n > 1 ? 's' : ''}`,
  data: (n) => `${n} data stmt${n > 1 ? 's' : ''}`,
  do: (n) => `${n} DO block${n > 1 ? 's' : ''}`,
  maintenance: (n) => `${n} maintenance`,
  other: (n) => `${n} other`,
}

const summarize = (sql: string) => {
  const statements = splitStatements(sql)
  const counts = new Map<string, number>()
  const tables = new Set<string>()
  const bump = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1)

  for (const statement of statements) {
    const upper = statement.toUpperCase()
    const table = (pattern: RegExp) => {
      const match = pattern.exec(statement)
      if (match?.[1]) tables.add(cleanObjectName(match[1]))
    }

    if (/^CREATE\s+(TABLE|UNLOGGED\s+TABLE)/.test(upper)) {
      bump('table')
      table(/^CREATE\s+(?:UNLOGGED\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\S+)/i)
    } else if (/^ALTER\s+TABLE/.test(upper)) {
      table(/^ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?(\S+)/i)
      if (/\bADD\s+COLUMN\b/.test(upper)) bump('column+')
      else if (/\bDROP\s+COLUMN\b/.test(upper)) bump('column-')
      else if (/\bADD\s+CONSTRAINT\b/.test(upper)) bump('constraint+')
      else if (/\bDROP\s+CONSTRAINT\b/.test(upper)) bump('constraint-')
      else if (/\bRENAME\b/.test(upper)) bump('rename')
      else bump('alter')
    } else if (/^CREATE\s+(UNIQUE\s+)?INDEX/.test(upper)) {
      bump('index+')
      table(/\bON\s+(?:ONLY\s+)?(\S+)/i)
    } else if (/^DROP\s+INDEX/.test(upper)) {
      bump('index-')
    } else if (/^CREATE\s+(OR\s+REPLACE\s+)?MATERIALIZED\s+VIEW/.test(upper)) {
      bump('matview+')
      table(/MATERIALIZED\s+VIEW\s+(?:IF\s+NOT\s+EXISTS\s+)?(\S+)/i)
    } else if (/^DROP\s+MATERIALIZED\s+VIEW/.test(upper)) {
      bump('matview-')
      table(/MATERIALIZED\s+VIEW\s+(?:IF\s+EXISTS\s+)?(\S+)/i)
    } else if (/^REFRESH\s+MATERIALIZED\s+VIEW/.test(upper)) {
      bump('refresh')
    } else if (/^CREATE\s+(OR\s+REPLACE\s+)?VIEW/.test(upper)) {
      bump('view+')
    } else if (/^DROP\s+VIEW/.test(upper)) {
      bump('view-')
    } else if (/^DROP\s+TABLE/.test(upper)) {
      bump('table-')
      table(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(\S+)/i)
    } else if (/^CREATE\s+(OR\s+REPLACE\s+)?FUNCTION/.test(upper)) {
      bump('function')
    } else if (/^CREATE\s+(OR\s+REPLACE\s+)?TRIGGER/.test(upper) || /^DROP\s+TRIGGER/.test(upper)) {
      bump('trigger')
    } else if (/^CREATE\s+TYPE/.test(upper) || /^ALTER\s+TYPE/.test(upper)) {
      bump('type')
    } else if (/^CREATE\s+SEQUENCE/.test(upper)) {
      bump('sequence')
    } else if (/^CREATE\s+(SCHEMA|EXTENSION)/.test(upper)) {
      bump('extension')
    } else if (/^(INSERT\s+INTO|UPDATE|DELETE\s+FROM)/.test(upper)) {
      bump('data')
      table(/^(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:ONLY\s+)?(\S+)/i)
    } else if (/^DO\b/.test(upper)) {
      bump('do')
    } else if (/^ANALYZE\b/.test(upper) || /^VACUUM\b/.test(upper)) {
      bump('maintenance')
    } else if (statement) {
      bump('other')
    }
  }

  const badges = [...counts.entries()].map(([key, count]) => ({
    kind: key,
    count,
    label: BADGE_LABELS[key]?.(count) ?? `${count} ${key}`,
  }))

  return { statementCount: statements.length, badges, tables: [...tables].sort() }
}

const orderNewestFirst = <T extends { id: string; folder: string; parents: string[] }>(
  nodes: T[],
) => {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const remainingChildren = new Map(nodes.map((node) => [node.id, 0]))
  for (const node of nodes)
    for (const parent of node.parents)
      remainingChildren.set(parent, (remainingChildren.get(parent) ?? 0) + 1)

  const ready = nodes.filter((node) => remainingChildren.get(node.id) === 0)
  const order: T[] = []
  while (ready.length > 0) {
    ready.sort((a, b) => a.folder.localeCompare(b.folder))
    const node = ready.pop()
    if (!node) break
    order.push(node)
    for (const parentId of node.parents) {
      const left = (remainingChildren.get(parentId) ?? 0) - 1
      remainingChildren.set(parentId, left)
      const parent = byId.get(parentId)
      if (left === 0 && parent) ready.push(parent)
    }
  }
  if (order.length !== nodes.length) {
    const cycle = findCycle(nodes, new Set(order.map((node) => node.id)))
    throw new GraphError(
      'cycle',
      `the graph has a cycle: ${cycle.join(', ')} list each other as parents, directly or not`,
      cycle,
    )
  }
  return order
}

/**
 * The folders of one cycle. Whatever the ordering could not place still has a child it is waiting
 * for, so walking from child to child among those has to come back on itself.
 */
const findCycle = <T extends { id: string; folder: string; parents: string[] }>(
  nodes: T[],
  placed: Set<string>,
) => {
  const stuck = nodes.filter((node) => !placed.has(node.id))
  const childOf = new Map<string, T>()
  for (const node of stuck) for (const parent of node.parents) childOf.set(parent, node)

  const walk: T[] = []
  let current = stuck[0]
  while (current && !walk.includes(current)) {
    walk.push(current)
    current = childOf.get(current.id)
  }
  const loop = current ? walk.slice(walk.indexOf(current)) : walk
  return loop.map((node) => node.folder).sort()
}

/**
 * The trunk: the longest chain from a head down to a first migration, the newest folder winning a
 * tie. Which head that is cannot be known from the folder alone — it is a reading aid, not a claim
 * about which branch is `main` — but once chosen it is one unbroken line, and everything else is a
 * branch off it or a merge into it.
 */
const findTrunk = <T extends { id: string; folder: string; parents: string[] }>(order: T[]) => {
  const byId = new Map(order.map((node) => [node.id, node]))
  const hasChild = new Set(order.flatMap((node) => node.parents))

  // Children come first in `order`, so walking it backwards meets every parent before its child.
  const depth = new Map<string, number>()
  for (const node of [...order].reverse())
    depth.set(node.id, 1 + Math.max(0, ...node.parents.map((parent) => depth.get(parent) ?? 0)))

  const deepest = (nodes: T[]) =>
    [...nodes].sort(
      (a, b) => (depth.get(b.id) ?? 0) - (depth.get(a.id) ?? 0) || b.folder.localeCompare(a.folder),
    )[0]

  const trunk = new Set<string>()
  let current = deepest(order.filter((node) => !hasChild.has(node.id)))
  while (current) {
    trunk.add(current.id)
    current = deepest(current.parents.flatMap((parent) => byId.get(parent) ?? []))
  }
  return trunk
}

/**
 * Lanes, git-log style. Lane 0 is the trunk's and nothing else's: a trunk migration always sits
 * there, so the main line keeps its place and its colour from the first migration to the last,
 * whichever branch happens to hold the newest folder.
 */
const layout = <T extends { id: string; parents: string[] }>(order: T[], trunk: Set<string>) => {
  const lanes: (string | null)[] = [null]
  const freeLane = () => {
    const free = lanes.indexOf(null, 1)
    return free === -1 ? lanes.length : free
  }

  return order.map((node) => {
    const before = [...lanes]
    const onTrunk = trunk.has(node.id)
    let lane = onTrunk ? 0 : lanes.indexOf(node.id)
    if (lane === -1) lane = freeLane()

    const incoming = before.flatMap((slot, index) => (slot === node.id ? [index] : []))
    lanes.forEach((slot, index) => {
      if (slot === node.id) lanes[index] = null
    })
    lanes[lane] = null

    const outgoing = node.parents.map((parentId) => {
      // Trunk to trunk goes straight down lane 0, even when a branch is already heading for the
      // same parent on a lane of its own: that one joins where the parent is drawn.
      if (onTrunk && trunk.has(parentId)) {
        lanes[0] = parentId
        return 0
      }
      const existing = lanes.indexOf(parentId)
      if (existing !== -1) return existing
      const target = lane !== 0 && lanes[lane] === null ? lane : freeLane()
      lanes[target] = parentId
      return target
    })

    return { node, lane, incoming, outgoing, before, after: [...lanes], onTrunk }
  })
}

const run = (command: string, args: string[], cwd: string) => {
  try {
    return {
      code: 0,
      stdout: execFileSync(command, args, {
        cwd,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    }
  } catch (error) {
    const stdout =
      error && typeof error === 'object' && 'stdout' in error && typeof error.stdout === 'string'
        ? error.stdout
        : ''
    const code =
      error && typeof error === 'object' && 'status' in error ? Number(error.status ?? 1) : 1
    return { code, stdout }
  }
}

/** The `drizzle-kit` installed nearest a directory, walking up — or null when there is none. */
const resolveDrizzleKit = (from: string) => {
  let dir = from
  while (true) {
    const bin = path.join(dir, 'node_modules', '.bin', 'drizzle-kit')
    if (fs.existsSync(bin)) return { bin, modules: path.join(dir, 'node_modules') }
    const parent = path.dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/** The version a `node_modules` holds of drizzle-kit, read from its manifest, or empty. */
const installedVersion = (modules: string) => {
  try {
    const manifest: unknown = JSON.parse(
      fs.readFileSync(path.join(modules, 'drizzle-kit', 'package.json'), 'utf8'),
    )
    return manifest &&
      typeof manifest === 'object' &&
      'version' in manifest &&
      typeof manifest.version === 'string'
      ? manifest.version
      : ''
  } catch {
    return ''
  }
}

export const createScanner = ({ migrationsDir }: { migrationsDir: string }) => {
  const root = path.resolve(migrationsDir)
  const cwd = path.dirname(root)
  const dirName = path.basename(root)
  const git = (args: string[]) => run('git', args, cwd).stdout

  const readRepoUrl = () => {
    const remote = git(['remote', 'get-url', 'origin']).trim()
    const match = /github\.com[:/](.+?)(?:\.git)?$/.exec(remote)
    return match ? `https://github.com/${match[1]}` : ''
  }

  const readRepoPath = () => `${git(['rev-parse', '--show-prefix']).trim()}${dirName}`

  /**
   * The file git appends to on every commit, checkout and merge, or null outside a repository. A
   * migration going from "uncommitted" to a sha changes nothing in the folder itself; this does.
   */
  const gitActivityLog = () => {
    const gitDir = git(['rev-parse', '--absolute-git-dir']).trim()
    if (!gitDir) return null
    const log = path.join(gitDir, 'logs', 'HEAD')
    return fs.existsSync(log) ? log : null
  }

  /**
   * The migration folders a git ref holds — `origin/main`, say — or null when git cannot read the
   * ref: not fetched, mistyped, or not a repository at all.
   */
  const foldersAt = (ref: string) => {
    // A ref is handed to git as an argument, so it must not be able to pass for an option.
    if (!ref || ref.startsWith('-')) return null
    const { code, stdout } = run(
      'git',
      ['ls-tree', '-d', '-z', '--name-only', ref, '--', `${dirName}/`],
      cwd,
    )
    if (code !== 0) return null
    return stdout
      .split('\u0000')
      .map((entry) => entry.split('/').pop() ?? '')
      .filter(Boolean)
  }

  const readGitHistory = () => {
    const log = git([
      'log',
      '--diff-filter=A',
      '--format=%x00%H%x1f%an%x1f%aI%x1f%s',
      '--name-only',
      '--',
      dirName,
    ])
    const commits = new Map<
      string,
      { sha: string; author: string; date: string; subject: string; pr: string }
    >()
    for (const record of log.split('\u0000').slice(1)) {
      const [header = '', ...fileLines] = record.split('\n')
      const [sha, author, date, subject] = header.split('\u001f')
      if (!sha) continue
      const pr = /\(#(\d+)\)\s*$/.exec(subject ?? '')?.[1] ?? ''
      for (const line of fileLines) {
        const folder = new RegExp(`${dirName}/([^/]+)/`).exec(line.trim())?.[1]
        if (folder)
          commits.set(folder, {
            sha,
            author: author ?? '',
            date: date ?? '',
            subject: subject ?? '',
            pr,
          })
      }
    }
    return commits
  }

  const migrationFolders = () =>
    fs
      .readdirSync(root, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() && fs.existsSync(path.join(root, entry.name, 'snapshot.json')),
      )
      .map((entry) => entry.name)
      .sort()

  const readSnapshot = (folder: string) => {
    const text = fs.readFileSync(path.join(root, folder, 'snapshot.json'), 'utf8')
    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch (error) {
      if (CONFLICT_MARKER.test(text))
        throw new GraphError(
          'conflict-markers',
          `${folder}/snapshot.json holds git conflict markers: a merge was left unresolved in it`,
          [folder],
        )
      throw new GraphError(
        'unreadable',
        `${folder}/snapshot.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
        [folder],
      )
    }
    return parseSnapshot(raw, folder)
  }

  /** `postgres`, `sqlite`, … as the first snapshot names it, or empty when there is none. */
  const readDialect = () => {
    const [first] = migrationFolders()
    return first ? readSnapshot(first).dialect : ''
  }

  const readMigrations = () => {
    const migrations = migrationFolders().map((folder) => {
      const dir = path.join(root, folder)
      const sqlPath = path.join(dir, 'migration.sql')
      const { id, parents } = readSnapshot(folder)
      const hasSql = fs.existsSync(sqlPath)
      const sql = hasSql ? fs.readFileSync(sqlPath, 'utf8') : ''
      const stamped = /^(\d{14})_(.*)$/.exec(folder)
      const stamp = stamped?.[1] ?? ''
      return {
        folder,
        id,
        parents,
        name: (stamped?.[2] ?? folder).replace(/_/g, ' '),
        createdAt: stamp
          ? `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)} ${stamp.slice(8, 10)}:${stamp.slice(10, 12)}`
          : '',
        phantom: false,
        hasSql,
        ...summarize(sql),
      }
    })

    // Two folders under one id cannot both be a node: every edge to that id would be a guess.
    const folderOf = new Map<string, string>()
    for (const { id, folder } of migrations) {
      const first = folderOf.get(id)
      if (first)
        throw new GraphError(
          'duplicate-id',
          `${first} and ${folder} declare the same snapshot id ${id}: one was copied from the other`,
          [first, folder],
        )
      folderOf.set(id, folder)
    }
    return migrations
  }

  const withPhantomParents = (nodes: ReturnType<typeof readMigrations>) => {
    const known = new Set(nodes.map((node) => node.id))
    const missing = [
      ...new Set(nodes.flatMap((node) => node.parents).filter((id) => !known.has(id))),
    ]
    const phantoms = missing.map((id) => ({
      folder: `unknown_${id.slice(0, 8)}`,
      id,
      parents: [] as string[],
      name: 'unknown parent snapshot',
      createdAt: '',
      phantom: true,
      hasSql: false,
      statementCount: 0,
      badges: [] as Badge[],
      tables: [] as string[],
    }))
    return [...nodes, ...phantoms]
  }

  const buildGraph = (): Graph => {
    const migrations = withPhantomParents(readMigrations())
    const order = orderNewestFirst(migrations)
    const placed = layout(order, findTrunk(order))
    const commits = readGitHistory()
    const folderById = new Map(placed.map((entry) => [entry.node.id, entry.node.folder]))
    const phantomIds = new Set(migrations.filter((node) => node.phantom).map((node) => node.id))
    const childrenOf = new Map<string, string[]>()
    for (const { node } of placed)
      for (const parent of node.parents)
        childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), node.folder])

    const rows: MigrationRow[] = placed.map((entry) => ({
      ...entry.node,
      parentFolders: entry.node.parents.map((id) => folderById.get(id) ?? id),
      children: (childrenOf.get(entry.node.id) ?? []).sort(),
      commit: commits.get(entry.node.folder) ?? null,
      lane: entry.lane,
      incoming: entry.incoming,
      outgoing: entry.outgoing,
      passThrough: entry.before.flatMap((slot, index) =>
        slot && slot !== entry.node.id && entry.after[index] === slot ? [index] : [],
      ),
      // A parent no folder declares is not something this migration merges.
      isMerge: entry.node.parents.filter((id) => !phantomIds.has(id)).length > 1,
      isFork: (childrenOf.get(entry.node.id) ?? []).length > 1,
      onTrunk: entry.onTrunk,
      isHead: entry.incoming.length === 0 && !entry.node.phantom,
    }))

    const warnings: GraphWarning[] = []
    for (const row of rows) {
      if (row.phantom) continue
      for (const parent of row.parents) {
        if (phantomIds.has(parent)) {
          warnings.push({
            kind: 'unresolved-parent',
            folder: row.folder,
            message: `lists ${parent} in prevIds, but no folder declares that snapshot`,
            parent,
          })
          continue
        }
        const parentFolder = folderById.get(parent) ?? ''
        if (row.folder < parentFolder)
          warnings.push({
            kind: 'order',
            folder: row.folder,
            message: `sorts before its parent ${parentFolder}, so a migrator going by folder name would run it first`,
            parent: parentFolder,
          })
      }
      if (!row.hasSql)
        warnings.push({
          kind: 'missing-sql',
          folder: row.folder,
          message: 'has a snapshot.json but no migration.sql',
        })
    }
    warnings.sort((a, b) => a.folder.localeCompare(b.folder) || a.kind.localeCompare(b.kind))

    return {
      dialect: readDialect(),
      repoUrl: readRepoUrl(),
      repoPath: readRepoPath(),
      laneCount: Math.max(
        1,
        ...placed.map((entry) => Math.max(entry.before.length, entry.after.length)),
      ),
      rows,
      heads: rows.filter((row) => row.isHead).map((row) => row.folder),
      unresolved: rows.filter((row) => row.phantom).map((row) => row.id),
      warnings,
    }
  }

  const readMigrationSql = (folder: string) => {
    if (!migrationFolders().includes(folder)) return null
    const sqlPath = path.join(root, folder, 'migration.sql')
    return fs.existsSync(sqlPath) ? fs.readFileSync(sqlPath, 'utf8').trim() : ''
  }

  /**
   * Runs `drizzle-kit check` with the drizzle-kit the project installed. Without one it runs
   * nothing and says so: `npx` would download a package and execute it, which is the page's to
   * ask for and the person's to agree to — `allowNpx` — not something a click on "check" implies.
   */
  const runDrizzleCheck = ({ allowNpx = false }: { allowNpx?: boolean } = {}): CheckPayload => {
    const local = resolveDrizzleKit(cwd)
    if (!local && !allowNpx)
      return { code: -1, report: null, raw: '', runner: null, needsNpx: true }

    const [command, prefix] = local ? [local.bin, []] : ['npx', ['-y', 'drizzle-kit']]
    const started = performance.now()
    const { code, stdout } = run(command, [...prefix, 'check', '--output', 'json'], cwd)
    const runner = {
      // As someone would type it from the folder it ran in.
      command: local ? path.relative(cwd, local.bin) : 'npx -y drizzle-kit',
      version: local ? installedVersion(local.modules) : '',
      cwd: git(['rev-parse', '--show-prefix']).trim().replace(/\/$/, '') || path.basename(cwd),
      durationMs: Math.round(performance.now() - started),
      viaNpx: !local,
    }

    const line = stdout
      .split('\n')
      .map((entry) => entry.trim())
      .reverse()
      .find((entry) => entry.startsWith('{'))
    if (!line) return { code, report: null, raw: stdout, runner }
    try {
      const report = JSON.parse(line) as CheckReport
      return { code, report, raw: stdout, runner }
    } catch {
      return { code, report: null, raw: stdout, runner }
    }
  }

  return {
    migrationsDir: root,
    buildGraph,
    readMigrationSql,
    runDrizzleCheck,
    foldersAt,
    repoPath: readRepoPath,
    gitActivityLog,
  }
}
