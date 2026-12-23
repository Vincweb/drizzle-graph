/** The shapes the server sends and the client reads. Shared so neither side guesses. */

/** What a migration's SQL does, one per kind of statement. `label` says it in English. */
export type Badge = { kind: string; count: number; label: string }

export type Commit = { sha: string; author: string; date: string; subject: string; pr: string }

export type MigrationRow = {
  /** Directory name inside the migrations folder, e.g. `20260112094500_init`. */
  folder: string
  /** The `id` from `snapshot.json`. */
  id: string
  /** The folder name without its timestamp, underscores turned into spaces. */
  name: string
  /** The `prevIds` from `snapshot.json`. */
  parents: string[]
  /** Those parents resolved to folder names, or left as ids when no folder declares them. */
  parentFolders: string[]
  /** The folders that list this one in their `prevIds`, sorted. */
  children: string[]
  createdAt: string
  /** True for a parent listed in `prevIds` that no folder declares. */
  phantom: boolean
  /** False for a folder holding a `snapshot.json` but no `migration.sql`. */
  hasSql: boolean
  statementCount: number
  badges: Badge[]
  /** Objects the SQL touches, deduplicated and sorted. */
  tables: string[]
  commit: Commit | null
  /**
   * On the longest chain from a head to a first migration. Those all sit on lane 0; which head
   * the chain ends on is a reading aid, not a claim about which branch is `main`.
   */
  onTrunk: boolean
  /** Lane geometry, in lane indices. */
  lane: number
  incoming: number[]
  outgoing: number[]
  passThrough: number[]
  /** More than one parent that a folder declares. */
  isMerge: boolean
  /** More than one child: where two branches part. */
  isFork: boolean
  isHead: boolean
}

/**
 * Something the folder got wrong without breaking the graph. `unresolved-parent` is a `prevIds`
 * entry no folder declares, `missing-sql` a snapshot without its `migration.sql`, `order` a folder
 * that sorts before its parent. The guard prints them, and fails on them under `--strict`.
 */
export type GraphWarning = {
  kind: 'unresolved-parent' | 'missing-sql' | 'order'
  /** The migration folder it is about. */
  folder: string
  /** What is wrong, written to follow the folder name. */
  message: string
  /** The parent it is about: its id for `unresolved-parent`, its folder for `order`. */
  parent?: string
}

export type Graph = {
  /** The `dialect` the first snapshot names (`postgres`, `sqlite`, …), or empty without one. */
  dialect: string
  /** `https://github.com/owner/repo`, or empty when the remote is not a GitHub one. */
  repoUrl: string
  /** The migrations folder, relative to the repository root. */
  repoPath: string
  laneCount: number
  rows: MigrationRow[]
  heads: string[]
  unresolved: string[]
  warnings: GraphWarning[]
}

export type MigrationPayload = { folder: string; sql: string }

export type CheckBranch = {
  leafPath: string | null
  action: string
  target?: unknown
  statementDescription: string
}

export type CheckDetail = { parentPath?: string; branches: CheckBranch[] }

/**
 * A warning on a passing check: drizzle-kit 1.0.0-rc.5 onwards, postgres only. `merge_needed`
 * means open branches whose combined state differs from the schema; `schema_changed` means the
 * schema has moved on since the newest migration.
 */
export type CheckWarning = { kind: string; message: string }

/**
 * The `error` of a failing `drizzle-kit check --output json`. `kind` is set when `code` is
 * `check_error`: `conflicts` carries `conflicts`, `details` and, on postgres, `fix`; the others
 * (`malformed`, `order`, `non_latest`, `unsupported`) name the `snapshot` at fault.
 */
export type CheckError = {
  code?: string
  kind?: string
  snapshot?: string
  parentId?: string
  parentSnapshot?: string
  baseSnapshot?: string
  conflicts?: number
  details?: CheckDetail[]
  /** The folders `drizzle-kit generate --fix-conflicts` would delete. */
  fix?: { migrations: string[]; customMigrations: string[] }
}

export type CheckReport = {
  status?: string
  warnings?: CheckWarning[]
  error?: CheckError
}

/** Which drizzle-kit a check ran, from where, and how long it took. */
export type CheckRunner = {
  /** The command as typed from `cwd`: `node_modules/.bin/drizzle-kit`, or `npx -y drizzle-kit`. */
  command: string
  /** The installed version, or empty when it could not be read — and under npx. */
  version: string
  /** Where it ran: the folder's parent, relative to the repository root. */
  cwd: string
  durationMs: number
  viaNpx: boolean
}

/**
 * What `GET /api/check` answers: the exit code, the parsed report when there is one, the raw
 * output, and what ran. `needsNpx` means nothing ran: no drizzle-kit is installed near the folder,
 * and downloading one through npx was not asked for (`&npx=1`).
 */
export type CheckPayload = {
  code: number
  report: CheckReport | null
  raw: string
  runner: CheckRunner | null
  needsNpx?: boolean
}

/** A migrations folder the server found on disk, offered on the welcome screen. */
export type MigrationDirCandidate = {
  /** Absolute path. */
  dir: string
  /**
   * The same path, relative to where the search started when it sits inside it and absolute
   * otherwise — what to display, and what to put in a `?dir=` query.
   */
  label: string
  /**
   * How it was found: declared as `out` in a Drizzle config, recognised on disk, or handed to
   * the CLI with `--dir`.
   */
  source: 'drizzle.config' | 'disk' | 'default'
  migrations: number
  /** How many open heads it has, or null when one of its snapshots cannot be read. */
  heads: number | null
}

/** One directory offered by the path field's completion. */
export type BrowseEntry = {
  name: string
  /** Absolute path. */
  dir: string
  /** The same path as a `?dir=` value: relative to the root when inside it, absolute otherwise. */
  label: string
  /** How many migrations it holds; 0 for a directory that is only on the way somewhere. */
  migrations: number
}

/** What `GET /api/browse` answers: one directory listing, its parent, and what is inside. */
export type BrowsePayload = {
  /** The directory listed, absolute. */
  path: string
  /** Its parent, absolute, or null at the root of the filesystem. */
  parent: string | null
  entries: BrowseEntry[]
}

/** What `GET /api/dirs` answers: the folders that can be served, and which one is the default. */
export type DirsPayload = {
  /**
   * The folder the server was started on, as a `?dir=` value, or null when it was started
   * without one. Which folder a page shows is decided by its URL, not by the server.
   */
  default: string | null
  /** Where the search started, absolute. */
  root: string
  candidates: MigrationDirCandidate[]
  /** The running version, for the page to show. */
  version: string
}
