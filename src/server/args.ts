import { parseArgs } from 'util'

export const DEFAULT_DIR = 'drizzle'
export const DEFAULT_PORT = 4600
export const DEFAULT_HOST = '127.0.0.1'

export const USAGE = `drizzle-graph — browse and guard a Drizzle migration graph

Usage
  drizzle-graph [folder] [options]          serve the page and open it
  drizzle-graph check [folder] [options]    guard: fail when the graph has more than one head
  drizzle-graph log [folder] [options]      print the graph in the terminal

The folder is the migrations folder. Left out, it is the \`out\` of the drizzle.config.* in the
working directory, then ./${DEFAULT_DIR}. --dir <path> names it too.

Serving
  -p, --port <n>      port to serve on (default: ${DEFAULT_PORT}, or the next free one)
      --host <host>   host to bind (default: ${DEFAULT_HOST})
      --no-open       print the URL without opening a browser

Guarding
      --allow-empty   pass on a folder that holds no migration yet
      --strict        fail on warnings too: a parent no folder declares, a missing
                      migration.sql, a folder that sorts before its parent
      --base <ref>    tell the heads already on a git ref (origin/main) from the ones this
                      branch adds
  -c, --check         the same as the check command

Printing
      --all           every migration on a line of its own, long linear runs included
      --json          one JSON document on stdout instead of text (check and log)

  -d, --dir <path>    migrations folder
  -h, --help          show this message
  -v, --version       show the version

Exit codes of check
  0   one head
  1   more than one head, or a warning under --strict
  2   nothing could be checked: no folder, no migration, an unreadable snapshot, a cycle,
      or an option this does not know

Examples
  drizzle-graph                        serve the folder it finds, or offer what is around
  drizzle-graph packages/db/drizzle
  drizzle-graph check                  use it as a CI guard
  drizzle-graph check --base origin/main
  drizzle-graph log --all
`

const OPTIONS = {
  dir: { type: 'string', short: 'd' },
  port: { type: 'string', short: 'p' },
  host: { type: 'string' },
  check: { type: 'boolean', short: 'c' },
  'no-open': { type: 'boolean' },
  'allow-empty': { type: 'boolean' },
  strict: { type: 'boolean' },
  base: { type: 'string' },
  json: { type: 'boolean' },
  all: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const

export const COMMANDS = ['check', 'log'] as const
type Command = 'serve' | (typeof COMMANDS)[number]

export type Invocation =
  | { kind: 'help' }
  | { kind: 'version' }
  | { kind: 'error'; message: string; hint?: string }
  | {
      kind: 'run'
      command: Command
      /** The folder as typed, or undefined when it is left to the config and the default. */
      dir: string | undefined
      port: number
      /** True when the port was named: a busy one is then an error, not a reason to move on. */
      strictPort: boolean
      host: string
      open: boolean
      allowEmpty: boolean
      strict: boolean
      /** A git ref to tell the heads apart by. */
      base: string | undefined
      json: boolean
      all: boolean
    }

/** How many edits turn one word into the other, for "did you mean". */
const distance = (a: string, b: string) => {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    previous = row
  }
  return previous[b.length] ?? 0
}

/** The known word closest to a mistyped one, when it is close enough to be the one meant. */
export const closest = (typed: string, known: readonly string[]) => {
  const [best] = known
    .map((word) => ({ word, edits: distance(typed, word) }))
    .sort((a, b) => a.edits - b.edits)
  return best && best.edits <= Math.max(1, Math.floor(typed.length / 3)) ? best.word : undefined
}

const errorCode = (error: unknown) =>
  error && typeof error === 'object' && 'code' in error ? String(error.code) : ''

/**
 * Reads the command line, and refuses what it does not know. An option that is ignored is how a
 * guard ends up checking nothing, or a CI job ends up serving a page nobody will open.
 */
export const parseCli = (argv: string[]): Invocation => {
  let parsed
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (errorCode(error) === 'ERR_PARSE_ARGS_UNKNOWN_OPTION') {
      const typed = /Unknown option '([^']+)'/.exec(message)?.[1] ?? ''
      const name = typed.replace(/^-+/, '').replace(/=.*$/, '')
      const guess = closest(name, Object.keys(OPTIONS))
      return {
        kind: 'error',
        message: `unknown option ${typed.replace(/=.*$/, '')}`,
        hint: guess ? `Did you mean --${guess}?` : 'Run drizzle-graph --help for the options.',
      }
    }
    if (errorCode(error) === 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE') {
      const option = /Option '([^']+)'/.exec(message)?.[1]
      const long = option
        ?.split(', ')
        .pop()
        ?.replace(/ <value>$/, '')
      return {
        kind: 'error',
        message: long ? `${long} needs a value` : message,
        hint: long === '--dir' ? 'Pass --dir <path>, or name the folder on its own.' : undefined,
      }
    }
    return { kind: 'error', message }
  }

  const { values, positionals } = parsed
  if (values.help) return { kind: 'help' }
  if (values.version) return { kind: 'version' }

  const [first, ...rest] = positionals
  const named = COMMANDS.find((command) => command === first)
  const folders = named ? rest : positionals
  const mistyped = !named && first && folders.length > 1 ? closest(first, COMMANDS) : undefined
  if (folders.length > 1)
    return {
      kind: 'error',
      message: `one folder at a time, got ${folders.join(' and ')}`,
      hint: mistyped ? `Did you mean the ${mistyped} command?` : undefined,
    }
  if (folders[0] !== undefined && values.dir !== undefined)
    return {
      kind: 'error',
      message: `the folder is named twice: ${folders[0]} and --dir ${values.dir}`,
    }

  const command = named ?? (values.check ? 'check' : 'serve')
  if (named === 'log' && values.check)
    return { kind: 'error', message: 'log and --check are two commands: pick one' }

  // An option that does nothing where it is typed is refused, like one that does not exist.
  const misplaced = (
    [
      ['base', ['check', 'log']],
      ['json', ['check', 'log']],
      ['all', ['log']],
      ['allow-empty', ['check']],
      ['strict', ['check']],
      ['port', ['serve']],
      ['host', ['serve']],
      ['no-open', ['serve']],
    ] as const
  ).find(([option, where]) => values[option] !== undefined && !where.some((it) => it === command))
  if (misplaced) {
    const [option, where] = misplaced
    return {
      kind: 'error',
      message:
        command === 'serve'
          ? `--${option} does nothing when serving the page`
          : `--${option} does nothing with ${command}`,
      hint: `It goes with ${where.map((it) => (it === 'serve' ? 'serving the page' : `drizzle-graph ${it}`)).join(' and ')}.`,
    }
  }
  if (values.base?.startsWith('-'))
    return { kind: 'error', message: `--base takes a git ref, got ${values.base}` }

  const port = Number(values.port ?? DEFAULT_PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    return { kind: 'error', message: `invalid port: ${values.port}` }

  return {
    kind: 'run',
    command,
    dir: values.dir ?? folders[0],
    port,
    strictPort: values.port !== undefined,
    host: values.host ?? DEFAULT_HOST,
    open: !values['no-open'],
    allowEmpty: values['allow-empty'] ?? false,
    strict: values.strict ?? false,
    base: values.base,
    json: values.json ?? false,
    all: values.all ?? false,
  }
}
