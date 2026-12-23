import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { mock, test } from 'node:test'
import {
  annotations,
  checkMigrationHeads,
  guardReport,
  inspectMigrations,
} from '../src/server/check'
import { logMigrationGraph } from '../src/server/log'
import { painter, wantsColor } from '../src/server/terminal'
import { chain, copyOf, fixture, writeMigrations } from './helpers/folders'

/** Runs something that prints, with the console muted, and returns what went where. */
const printed = <T>(run: () => T) => {
  const out: string[] = []
  const err: string[] = []
  const mocks = [
    mock.method(console, 'log', (...args: unknown[]) => void out.push(args.join(' '))),
    mock.method(console, 'warn', (...args: unknown[]) => void err.push(args.join(' '))),
    mock.method(console, 'error', (...args: unknown[]) => void err.push(args.join(' '))),
  ]
  try {
    const result = run()
    return { result, stdout: out.join('\n'), stderr: err.join('\n') }
  } finally {
    for (const mocked of mocks) mocked.mock.restore()
  }
}

/** The lines of the drawing in a printed report: the ones that start with a lane. */
const drawing = (text: string) =>
  text
    .split('\n')
    .map((line) => line.replace(/^ {2}/, ''))
    .filter((line) => /^[●○│├╭╰┆]/.test(line))

test('a fork is drawn from its heads down to where they parted', () => {
  const { result, stderr } = printed(() =>
    checkMigrationHeads({ migrationsDir: fixture('two-heads') }),
  )
  assert.equal(result, 1)
  assert.deepEqual(drawing(stderr), [
    '●    20260102120000_add_users_name  head',
    '│ ●  20260102000000_add_posts_title  head',
    '├─╯',
    '●    20260101000000_init  fork point',
  ])
  assert.match(
    stderr,
    /Collapse them {4}drizzle-kit generate --custom --name merge_migration_heads/,
  )
  assert.match(stderr, /If it refuses {4}drizzle-kit generate --fix-conflicts/)
})

test('a merge is drawn with the line that leaves for its second parent', () => {
  const { result, stdout } = printed(() =>
    logMigrationGraph({ migrationsDir: fixture('drizzle-kit-rc6') }),
  )
  assert.equal(result, 0)
  assert.deepEqual(
    drawing(stdout).map((line) => line.replace(/ {2}.*$/, '')),
    ['●', '├─╮', '● │', '│ ●', '├─╯', '●'],
  )
  assert.match(stdout, /4 migrations · 1 head · 1 merge/)
})

/** Thirty migrations in a line, then a fork of two: long enough to fold. */
const longAndForked = () =>
  writeMigrations([
    ...chain('202601', 30, null),
    ['20260201_left', ['20260130']],
    ['20260202_right', ['20260130']],
  ])

test('log folds a long linear run into one line, and --all opens it', () => {
  const dir = longAndForked()

  const folded = printed(() => logMigrationGraph({ migrationsDir: dir })).stdout
  assert.match(folded, /┆ {4}28 linear migrations, shown with --all/)
  assert.match(folded, /20260130 {2}fork point/, 'the fork point stays')
  assert.match(folded, /●  {3}20260101/, 'and so does the first migration')
  assert.equal(drawing(folded).length, 6)

  const whole = printed(() => logMigrationGraph({ migrationsDir: dir, all: true })).stdout
  assert.doesNotMatch(whole, /┆/)
  assert.equal(drawing(whole).length, 33)
})

test('the guard draws the fork only, not the history under it', () => {
  const { stderr } = printed(() => checkMigrationHeads({ migrationsDir: longAndForked() }))
  assert.deepEqual(drawing(stderr), [
    '●    20260202_right  head',
    '│ ●  20260201_left  head',
    '├─╯',
    '●    20260130  fork point',
  ])
})

test('colour is for a person at a terminal, and never under NO_COLOR', () => {
  assert.equal(wantsColor({ isTTY: true }, {}), true)
  assert.equal(wantsColor({ isTTY: false }, {}), false)
  assert.equal(wantsColor({ isTTY: true }, { NO_COLOR: '1' }), false)
  assert.equal(wantsColor({ isTTY: true }, { TERM: 'dumb' }), false)
  assert.equal(wantsColor({ isTTY: false }, { FORCE_COLOR: '1' }), true)

  assert.equal(painter(false).red('x'), 'x')
  assert.equal(painter(true).red('x'), '\u001b[31mx\u001b[0m')
})

test('--json prints the verdict as one document, and nothing else on stdout', () => {
  const { result, stdout, stderr } = printed(() =>
    checkMigrationHeads({ migrationsDir: fixture('two-heads'), json: true }),
  )
  assert.equal(result, 1)
  assert.equal(stderr, '')
  const report = JSON.parse(stdout) as ReturnType<typeof guardReport>
  assert.equal(report.status, 'forked')
  assert.equal(report.exitCode, 1)
  assert.deepEqual(
    report.heads.map((head) => head.folder),
    ['20260102120000_add_users_name', '20260102000000_add_posts_title'],
  )
  assert.equal(report.forkPoint, '20260101000000_init')
  assert.equal(
    report.commands?.collapse,
    'drizzle-kit generate --custom --name merge_migration_heads',
  )
})

test('--json says why nothing was checked, in the same shape', () => {
  const broken = copyOf('single-head', (copy) =>
    fs.writeFileSync(path.join(copy, '20260101000000_init', 'snapshot.json'), '<<<<<<< HEAD\n'),
  )
  const { result, stdout } = printed(() =>
    checkMigrationHeads({ migrationsDir: broken, json: true }),
  )
  assert.equal(result, 2)
  const report = JSON.parse(stdout) as ReturnType<typeof guardReport>
  assert.equal(report.status, 'unreadable')
  assert.equal(report.error?.kind, 'conflict-markers')
})

/** A scratch repository: `main` holds one head, the branch checked out adds a second. */
const repoWithBranch = () => {
  const dir = writeMigrations([
    ['20260101_init', []],
    ['20260102_on_main', ['20260101_init']],
  ])
  const root = path.dirname(dir)
  const git = (...args: string[]) =>
    execFileSync('git', args, {
      cwd: root,
      stdio: 'pipe',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Ada',
        GIT_AUTHOR_EMAIL: 'ada@example.com',
        GIT_COMMITTER_NAME: 'Ada',
        GIT_COMMITTER_EMAIL: 'ada@example.com',
        GIT_CONFIG_GLOBAL: '/dev/null',
        GIT_CONFIG_SYSTEM: '/dev/null',
      },
    })
  git('init', '-q', '-b', 'main')
  git('add', '.')
  git('commit', '-q', '-m', 'main')
  git('checkout', '-q', '-b', 'feature')
  fs.mkdirSync(path.join(dir, '20260103_on_branch'))
  fs.writeFileSync(
    path.join(dir, '20260103_on_branch', 'snapshot.json'),
    JSON.stringify({ id: 'id-branch', prevIds: ['id-20260101_init'], dialect: 'postgres' }),
  )
  fs.writeFileSync(path.join(dir, '20260103_on_branch', 'migration.sql'), '-- branch\n')
  return dir
}

test('--base tells the head already on the target from the one the branch adds', () => {
  const dir = repoWithBranch()
  const result = inspectMigrations({ migrationsDir: dir, base: 'main' })
  assert.deepEqual(result.base, { ref: 'main', resolved: true, heads: ['20260102_on_main'] })

  const { stderr } = printed(() => checkMigrationHeads({ migrationsDir: dir, base: 'main' }))
  assert.match(stderr, /20260103_on_branch {2}head · new on this branch/)
  assert.match(stderr, /20260102_on_main {2}head · already on main/)
  assert.match(stderr, /This branch adds 1 head beside the one already on main\./)
})

test('a base git cannot read warns, and leaves the verdict alone', () => {
  const dir = repoWithBranch()
  const { result, stderr } = printed(() =>
    checkMigrationHeads({ migrationsDir: dir, base: 'origin/nope' }),
  )
  assert.equal(result, 1)
  assert.match(stderr, /cannot read origin\/nope/)
  assert.doesNotMatch(stderr, /already on|new on this branch/)
  assert.equal(
    inspectMigrations({ migrationsDir: dir, base: '--upload-pack=x' }).base?.resolved,
    false,
  )
})

test('annotations point GitHub at the snapshot of each head the branch adds', () => {
  const dir = repoWithBranch()
  const lines = annotations(inspectMigrations({ migrationsDir: dir, base: 'main' }))
  assert.equal(lines.length, 1)
  assert.match(
    lines[0] ?? '',
    /^::error file=drizzle\/20260103_on_branch\/snapshot\.json,title=2 open heads::20260103_on_branch is one of 2 open heads/,
  )

  const all = annotations(inspectMigrations({ migrationsDir: dir }))
  assert.equal(all.length, 2, 'with no base to tell them apart, every head is named')
})

test('an annotation cannot be broken out of by what a folder is called', () => {
  const dir = writeMigrations([
    ['20260101_init', []],
    ['20260102_a,b::c%', ['20260101_init']],
  ])
  fs.rmSync(path.join(dir, '20260102_a,b::c%', 'migration.sql'))
  const [line] = annotations(inspectMigrations({ migrationsDir: dir }))
  assert.match(line ?? '', /^::warning file=drizzle\/20260102_a%2Cb%3A%3Ac%25\/snapshot\.json,/)
  assert.match(line ?? '', /::20260102_a,b::c%25 has a snapshot\.json but no migration\.sql$/)
})

test('annotations are printed under GitHub Actions only', () => {
  const run = () => printed(() => checkMigrationHeads({ migrationsDir: fixture('two-heads') }))
  const before = process.env.GITHUB_ACTIONS
  try {
    delete process.env.GITHUB_ACTIONS
    assert.doesNotMatch(run().stdout, /::error/)
    process.env.GITHUB_ACTIONS = 'true'
    assert.match(run().stdout, /^::error file=.*20260102120000_add_users_name\/snapshot\.json/m)
  } finally {
    if (before === undefined) delete process.env.GITHUB_ACTIONS
    else process.env.GITHUB_ACTIONS = before
  }
})
