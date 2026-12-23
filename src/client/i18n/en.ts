import type { Badge, GraphWarning } from '../../shared/types'
import type { Failure } from '../api'

/** The word for a count, the count itself being drawn apart. */
const word =
  (one: string, many = `${one}s`) =>
  (count: number) =>
    count === 1 ? one : many

/**
 * Every sentence of the page, in English. `Rich` draws the marks in them: `code`, **bold**, and
 * {slot} for what the page puts there. The terminal's own output is quoted as it is printed, so it
 * is not here, and neither are git's words for the tags on a row: head, fork, merge, trunk.
 */
export const en = {
  locale: 'en-US',

  settings: {
    theme: 'Theme',
    themes: { system: 'Follow the system', light: 'Light', dark: 'Dark' },
    language: 'Language',
  },

  words: {
    migrations: word('migration'),
    heads: word('head'),
    openHeads: word('open head'),
    merges: word('merge'),
    warnings: word('warning'),
    lines: word('line'),
    conflicts: word('conflict'),
  },

  /** What the server wrote in English and the page shows. */
  badge: (badge: Badge) => badge.label,
  /** Follows the name of the folder it is about. */
  warning: (warning: GraphWarning) => warning.message,
  failure: (failure: Failure) => failure.message,

  working: 'Working',
  close: 'Close',
  closeTitle: 'Close (esc)',
  copy: 'Copy',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  copyCommand: 'Copy the command',
  readingFolder: 'Reading the migrations folder…',
  lookingForMigrations: 'Looking for migrations…',

  shortcuts: {
    move: 'move',
    open: 'open',
    filter: 'filter',
    head: 'next head',
    check: 'check',
    close: 'close',
  },

  header: {
    openAnother: 'Open another folder',
    filter: 'Filter the migrations',
    filterHint: 'Filter by name, table, sha…',
    closeFilter: 'Close the filter',
    noMatch: 'no match',
    matches: (count: number, total: number) => `${count} of ${total}`,
    check: 'Run drizzle-kit check',
    checkShort: 'check',
    checkTitle: 'Run drizzle-kit check (c)',
    watching: 'Watching the folder',
    watchingShort: 'Watching',
    watchingTitle: 'The folder is watched: the graph follows it. Click to read it again now.',
    rescan: 'Rescan',
    rescanTitle: 'Read the folder again',
  },

  status: {
    unreadable: '**This folder cannot be read as a graph.** {error}.',
    pickAnother: 'Pick another folder',
    goTo: (folder: string) => `Go to ${folder}`,
    collapseWith: 'collapse them with',
    details: 'Details',
    hideDetails: 'Hide details',
    explain:
      'Each open head is a migration nothing comes after. With more than one, the folder ' +
      'describes two histories at once — and `drizzle-kit check` stays green on that as long as ' +
      'the branches commute.',
    collapse: 'Collapse them',
    collapseNote: 'Writes an empty migration whose prevIds are every open head.',
    refuses: 'If it refuses',
    refusesPostgres:
      'The branches conflict. This deletes their migrations and generates one from the schema: ' +
      'only when no shared database ran them.',
    refusesOther: 'The branches conflict: give the merge migration the SQL that reconciles them.',
  },

  graph: {
    unknownParent: 'Unknown parent',
    unknownParentRow: 'unknown parent snapshot',
    namedByCheck: 'Named by drizzle-kit check',
    showAll: (count: number) => `${count} linear migrations folded · show all`,
    showAllShort: (count: number) => `${count} folded · show all`,
    fold: 'Fold the linear runs',
    foldShort: 'Fold',
    folded: '**{count} linear migrations** folded · {from} to {to}',
    showThem: 'Show them',
    joins: (names: string) => `joins ${names}`,
    uncommitted: 'uncommitted',
    notInFolder: (folder: string) =>
      `${folder} is not in this folder — renamed or removed since the link was made.`,
  },

  migration: {
    noFolder: 'No folder declares it',
    phantom:
      'No folder in `{repo}/` declares this snapshot, but {children} lists it in `prevIds`. ' +
      'Restore the folder from git, or delete the migrations that come after it and generate ' +
      'again.',
    phantomChild: 'a migration',
    trunkTitle: 'On the longest chain from a head to the first migration',
    warning: (warning: string) => `This migration ${warning}.`,
    parents: word('parent'),
    children: word('child', 'children'),
    noParent: 'none: a first migration',
    noChild: 'none: an open head',
    created: 'created',
    snapshot: 'snapshot',
    statements: 'statements',
    objects: 'objects',
    commit: 'commit',
    subject: 'subject',
    notCommitted: 'not committed',
    loading: 'Loading…',
    sqlFailed: (error: string) => `Failed to read migration.sql: ${error}`,
    noSqlFile: 'This folder has no migration.sql.',
    mergeNoSql: 'No SQL: this migration only joins its parents.',
    emptySql: 'migration.sql is empty.',
    copySql: 'Copy the SQL',
    copyLink: 'Copy link',
    newer: 'Newer migration',
    older: 'Older migration',
  },

  check: {
    title: 'Check',
    printed: 'What drizzle-kit printed',
    emptyBranch: '(empty branch)',
    graph: 'The graph',
    openHeads: '**{count} open heads:** {heads}.',
    oneHead: 'One head: {head}.',
    running: 'Running drizzle-kit check…',
    couldNotRun: (error: string) => `The check could not run: ${error}`,
    nothingRan:
      '**Nothing ran.** No drizzle-kit is installed near this folder. Install it in the project ' +
      'that owns these migrations (`npm i -D drizzle-kit`) and run the check again — or run it ' +
      'once through npx, which downloads drizzle-kit from npm and executes it on this machine.',
    runWithNpx: 'Download and run with npx',
    greenOnFork:
      '**Green, on a forked graph.** The branches commute, so drizzle-kit has nothing to object ' +
      'to — and nothing stops this from being merged with {count} heads. Collapse them before it ' +
      'is.',
    commutes: 'Everything commutes.',
    printedNothing:
      'drizzle-kit started and printed nothing. Run it in a terminal from the project that owns ' +
      'these migrations to see why.',
    failedWith: (code: string) => `drizzle-kit check failed with ${code}.`,
    exited: (code: number) =>
      `drizzle-kit check exited ${code} without a report this page understands.`,
    fixConflicts:
      '`drizzle-kit generate --fix-conflicts` deletes the conflicting migrations of both ' +
      'branches, and their children, then generates one migration from the schema: only when no ' +
      'shared database ran them, since every database that did must be reset. It would delete ' +
      '{migrations}.',
    customLost: '**Hand-written SQL is lost with {migrations}.**',
    sameStatement:
      'Every conflict is the same statement on both branches — two branches merged the same fork ' +
      'independently. An empty merge migration is enough: {command}',
    differentStatements:
      'At least one conflict reports different statements on the same object — the branches ' +
      'genuinely disagree, so the merge needs real SQL, not an empty migration.',
    forkPoint: 'fork point: {folder}',
    emptyFolder: 'the empty folder',
    ran: 'Ran {command} from {cwd} in {seconds} s · exit {code}',
    viaNpx: ' · downloaded through npx',
    nonLatest:
      '{at} is in an older snapshot format. Run `drizzle-kit up`, review the converted folder, ' +
      'and commit it.',
    unsupported:
      '{at} was written by a newer drizzle-kit than the one installed. Update drizzle-kit.',
    order:
      '{at} sorts before its parent {parent}, so migrate could run it first. Rename its folder so ' +
      'that it sorts after the parent.',
    missingParent:
      '{at} lists the parent {parent}, which no folder holds. Restore that folder from git, or ' +
      'delete this migration and every later one and generate again.',
    twoFirsts:
      '{at} and {base} are both first migrations: two branches each started from an empty folder. ' +
      'Delete one of them with every migration after it, then generate again.',
    malformed:
      '{at} cannot be read — a git merge may have left conflict markers in it, or its first ' +
      'migration is gone. Restore it from git.',
    otherKind: 'drizzle-kit check reported {kind}.',
    otherKindAt: 'drizzle-kit check reported {kind} on {at}.',
  },

  picker: {
    title: 'Open a migrations folder',
    lookAgain: 'Look again',
    looking: 'Looking…',
    sources: {
      'drizzle.config': 'from drizzle.config',
      disk: 'found on disk',
      default: 'started on this one',
    },
    unreadable: 'unreadable snapshot',
    nothing:
      'Nothing found here. Generate a migration with `drizzle-kit generate`, or type the path ' +
      'below — a Drizzle Kit v1 folder holds one directory per migration, each with a ' +
      '`snapshot.json`.',
    byPath: 'Open one by path',
    orByPath: 'Or open one by path',
    failed: (error: string) => `Could not look for migrations folders: ${error}`,
    lookingUnder:
      'Looking under {root}. A Drizzle config is read as text to find its `out` — never executed, ' +
      'so nothing in your `.env` is touched.',
    lookingFor: 'Looking for migrations folders…',
  },

  path: {
    label: 'Path to a migrations folder',
    browse: 'Browse',
    browseFolders: 'Browse the folders',
    hideFolders: 'Hide the folders',
    open: 'Open',
    reading: 'Reading…',
    failed: (error: string) => `Could not list that folder: ${error}`,
    up: '‹ up',
    noMatch: (typed: string) => `Nothing here starts with “${typed}”.`,
    noFolder: 'No folder in here.',
  },

  welcome: {
    pill: 'For Drizzle Kit v1 migrations',
    headline: 'See your migration graph.',
    headlineAccent: 'Keep it from forking.',
    lead:
      'Two branches can each add a migration, and Drizzle Kit takes both as long as they commute. ' +
      'drizzle-graph draws what that leaves you with, like a `git log` of your schema, and fails ' +
      'the pull request that would leave your target branch with two heads.',
    example: 'An example: two branches each added a migration, and nothing joins them yet.',
    changelog: 'Changelog',
    drizzleDocs: 'Drizzle migrations',
    disclaimer:
      'A community project, not affiliated with or endorsed by the Drizzle Team. The page is ' +
      'served from your machine and fetches nothing from anywhere else.',

    catches: {
      title: 'Two things nothing else shows you',
      intro:
        'Drizzle Kit v1 keeps migrations as a graph: each `snapshot.json` names its parents in ' +
        '`prevIds`, so two branches can add migrations side by side. Nothing in the toolchain ' +
        'prints that graph.',
      forkTitle: 'A fork that stays green',
      fork:
        '`drizzle-kit check` exits 0 on several open heads as long as they commute. So a branch ' +
        'merges, leaves the target forked, and nothing says so. On some setups the next branch ' +
        'pays for it: `check` fails there, on objects it never touched.',
      parentTitle: 'A parent that does not exist',
      parent:
        'A `prevIds` entry no folder declares survives every check outside postgres. Here it is ' +
        'a greyed-out node in the graph and a warning from the guard, instead of an edge nobody ' +
        'sees is missing.',
    },

    ways: {
      title: 'Three ways in',
      pageTitle: 'The graph, as a page',
      page: [
        'Lanes rebuilt from `prevIds`, the way `git log --graph` draws commits. The trunk keeps ' +
          'the left lane; heads, forks and merges are tagged; every row sums up its SQL, ' +
          '`+2 tables`, `−1 index`, `1 data stmt`.',
        'Open a migration for its parents and children, the commit that added it and the whole ' +
          '`migration.sql`. The page follows the folder: a migration you generate shows up on ' +
          'its own.',
      ],
      checkTitle: 'A guard for pull requests',
      check: [
        'Exits 1 when the graph has more than one head, draws where the branches parted, and ' +
          'prints the command that joins them.',
        'Exits 2 when it could not look: no folder, no migration, a snapshot it cannot read, an ' +
          'option it does not know. A green job means a graph that was checked.',
      ],
      copyStep: 'Copy the CI step',
      logTitle: 'The same graph, in the terminal',
      log: [
        'Newest first, with what each migration does and who committed it. Long linear runs fold ' +
          'on a large graph, `--all` prints every migration, and `--json` hands the graph to a ' +
          'script.',
      ],
      keyboard: 'The keyboard, on a graph',
      keyboardNote:
        'The open migration and the filter live in the URL, so a link to one migration opens on it.',
    },

    promises: [
      'No runtime dependency',
      'Your Drizzle config is read as text, never executed',
      'No database, no .env',
      'Served on 127.0.0.1 unless you say otherwise',
      'drizzle-kit only runs when you ask',
    ],
  },
}

export type Strings = typeof en
