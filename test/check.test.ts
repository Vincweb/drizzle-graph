import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { mock, test } from 'node:test'
import { checkMigrationHeads, type GuardOptions } from '../src/server/check'
import { copyOf, editSnapshot, emptyFolder, fixture } from './helpers/folders'

/** Runs the guard with the console muted, and returns its exit code and what it printed. */
const guard = (migrationsDir: string, options: Omit<GuardOptions, 'migrationsDir'> = {}) => {
  const lines: string[] = []
  const capture = (...args: unknown[]) => void lines.push(args.join(' '))
  const mocks = (['log', 'warn', 'error'] as const).map((method) =>
    mock.method(console, method, capture),
  )
  try {
    return { code: checkMigrationHeads({ migrationsDir, ...options }), output: lines.join('\n') }
  } finally {
    for (const mocked of mocks) mocked.mock.restore()
  }
}

const INIT = '20260101000000_init'
const TITLE = '20260102000000_add_posts_title'
const INDEX = '20260103000000_index_posts_user'

test('a single head passes', () => {
  const { code, output } = guard(fixture('drizzle-kit-rc6'))
  assert.equal(code, 0)
  assert.match(output, /single head: 20261214225923_merge_migration_heads/)
  assert.doesNotMatch(output, /⚠/, 'and a folder drizzle-kit wrote draws no warning')
})

test('a postgres fork fails, and suggests what drizzle-kit still accepts for postgres', () => {
  const { code, output } = guard(fixture('two-heads'))
  assert.equal(code, 1)
  assert.match(output, /drizzle-kit generate --custom --name merge_migration_heads\n/)
  assert.match(output, /drizzle-kit generate --fix-conflicts/)
  assert.doesNotMatch(output, /--ignore-conflicts/, 'postgres rejects it since 1.0.0-rc.5')
})

test('a folder that is not there was not checked, which is not a pass', () => {
  const { code, output } = guard(path.join(emptyFolder(), 'drizle'))
  assert.equal(code, 2)
  assert.match(output, /no such folder: .*drizle/)
})

test('neither was a folder holding no migration', () => {
  const { code, output } = guard(emptyFolder())
  assert.equal(code, 2)
  assert.match(output, /holds no migration: nothing was checked/)
  assert.match(output, /--allow-empty/)
})

test('unless the project is said to have none yet', () => {
  assert.equal(guard(emptyFolder(), { allowEmpty: true }).code, 0)
  assert.equal(guard(path.join(emptyFolder(), 'drizzle'), { allowEmpty: true }).code, 0)
})

test('a snapshot git could not merge is named, not thrown', () => {
  const dir = copyOf('single-head', (copy) => {
    const file = path.join(copy, TITLE, 'snapshot.json')
    const theirs = fs.readFileSync(file, 'utf8')
    fs.writeFileSync(file, `<<<<<<< HEAD\n${theirs}=======\n${theirs}>>>>>>> feature\n`)
  })
  const { code, output } = guard(dir)
  assert.equal(code, 2)
  assert.match(output, new RegExp(`${TITLE}/snapshot.json holds git conflict markers`))
  assert.doesNotMatch(output, /SyntaxError|at JSON\.parse/)
})

test('a snapshot that is not JSON says so, and which one', () => {
  const dir = copyOf('single-head', (copy) =>
    fs.writeFileSync(path.join(copy, INIT, 'snapshot.json'), '{ "id": '),
  )
  const { code, output } = guard(dir)
  assert.equal(code, 2)
  assert.match(output, new RegExp(`${INIT}/snapshot.json is not valid JSON`))
})

test('a cycle names the migrations in it', () => {
  const dir = copyOf('single-head', (copy) =>
    editSnapshot(copy, TITLE, (snapshot) => {
      // The id of the migration after it: each now lists the other.
      snapshot.prevIds = ['00000000-0000-4000-8000-000000000003']
    }),
  )
  const { code, output } = guard(dir)
  assert.equal(code, 2)
  assert.match(output, new RegExp(`cycle: ${TITLE}, ${INDEX}`))
})

test('two folders under one snapshot id are refused', () => {
  const dir = copyOf('single-head', (copy) =>
    fs.cpSync(path.join(copy, INDEX), path.join(copy, '20260104000000_copied'), {
      recursive: true,
    }),
  )
  const { code, output } = guard(dir)
  assert.equal(code, 2)
  assert.match(output, new RegExp(`${INDEX} and 20260104000000_copied declare the same snapshot`))
})

test('a snapshot without its migration.sql is a warning, and a failure under --strict', () => {
  const dir = copyOf('single-head', (copy) => fs.rmSync(path.join(copy, TITLE, 'migration.sql')))

  const lenient = guard(dir)
  assert.equal(lenient.code, 0)
  assert.match(lenient.output, new RegExp(`⚠ .*${TITLE} has a snapshot.json but no migration.sql`))

  const strict = guard(dir, { strict: true })
  assert.equal(strict.code, 1)
  assert.match(strict.output, /1 warning \(--strict\)/)
})

test('a folder that sorts before its parent is a warning', () => {
  const dir = copyOf('single-head', (copy) =>
    fs.renameSync(path.join(copy, INDEX), path.join(copy, '20251231000000_index_posts_user')),
  )
  const { code, output } = guard(dir)
  assert.equal(code, 0)
  assert.match(
    output,
    new RegExp(`20251231000000_index_posts_user sorts before its parent ${TITLE}`),
  )
})

test('a parent no folder declares is a warning, on top of the fork it leaves', () => {
  const { code, output } = guard(fixture('unresolved-parent'))
  assert.equal(code, 1)
  assert.match(
    output,
    /20260102000000_orphan lists ffffffff-ffff-4fff-8fff-ffffffffffff in prevIds/,
  )
})
