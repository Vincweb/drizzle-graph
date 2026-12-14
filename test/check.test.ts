import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkMigrationHeads } from '../src/server/check'

const fixture = (name: string) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url))

/** Runs the guard with the console muted, and returns its exit code and what it printed. */
const guard = (name: string) => {
  const lines: string[] = []
  const capture = (...args: unknown[]) => void lines.push(args.join(' '))
  const mocks = (['log', 'warn', 'error'] as const).map((method) =>
    mock.method(console, method, capture),
  )
  try {
    return { code: checkMigrationHeads({ migrationsDir: fixture(name) }), output: lines.join('\n') }
  } finally {
    for (const mocked of mocks) mocked.mock.restore()
  }
}

test('a single head passes', () => {
  const { code, output } = guard('drizzle-kit-rc6')
  assert.equal(code, 0)
  assert.match(output, /single head: 20261214225923_merge_migration_heads/)
  assert.doesNotMatch(output, /prevIds but no migration folder/, 'the nil UUID is not a parent')
})

test('a postgres fork fails, and suggests what drizzle-kit still accepts for postgres', () => {
  const { code, output } = guard('two-heads')
  assert.equal(code, 1)
  assert.match(output, /drizzle-kit generate --custom --name merge_migration_heads\n/)
  assert.match(output, /drizzle-kit generate --fix-conflicts/)
  assert.doesNotMatch(output, /--ignore-conflicts/, 'postgres rejects it since 1.0.0-rc.5')
})
