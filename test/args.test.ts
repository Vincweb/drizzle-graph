import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { parseCli } from '../src/server/args'
import { fixture } from './helpers/folders'

const run = (...argv: string[]) => {
  const invocation = parseCli(argv)
  assert.equal(invocation.kind, 'run')
  return invocation
}

const refused = (...argv: string[]) => {
  const invocation = parseCli(argv)
  assert.equal(invocation.kind, 'error')
  return invocation
}

test('with nothing asked, it serves and leaves the folder to be found', () => {
  const invocation = run()
  assert.equal(invocation.command, 'serve')
  assert.equal(invocation.dir, undefined)
  assert.equal(invocation.port, 4600)
  assert.equal(invocation.strictPort, false)
  assert.equal(invocation.open, true)
})

test('the folder can be named four ways', () => {
  assert.equal(run('--dir', 'packages/db/drizzle').dir, 'packages/db/drizzle')
  assert.equal(run('--dir=packages/db/drizzle').dir, 'packages/db/drizzle')
  assert.equal(run('-d', 'packages/db/drizzle').dir, 'packages/db/drizzle')
  assert.equal(run('packages/db/drizzle').dir, 'packages/db/drizzle')
})

test('check is a command, and still a flag', () => {
  assert.equal(run('check').command, 'check')
  assert.equal(run('--check').command, 'check')
  assert.equal(run('-c', '--dir', 'drizzle').command, 'check')

  const named = run('check', 'packages/db/drizzle', '--strict', '--allow-empty')
  assert.equal(named.dir, 'packages/db/drizzle')
  assert.equal(named.strict, true)
  assert.equal(named.allowEmpty, true)
})

test('an option it does not know is refused, with the one that was meant', () => {
  const typo = refused('--chek')
  assert.match(typo.message, /unknown option --chek/)
  assert.match(typo.hint ?? '', /--check/)

  assert.match(refused('--frobnicate').hint ?? '', /--help/)
})

test('an option missing its value is refused rather than given a default', () => {
  assert.match(refused('--dir').message, /--dir needs a value/)
  assert.match(refused('--check', '--dir').message, /--dir needs a value/)
  assert.match(refused('--dir', '--check').message, /--dir needs a value/)
  assert.match(refused('--port', 'abc').message, /invalid port: abc/)
  assert.match(refused('--port', '0').message, /invalid port: 0/)
})

test('two folders, or one named twice, are refused', () => {
  assert.match(refused('a', 'b').message, /one folder at a time/)
  assert.match(refused('chek', 'drizzle').hint ?? '', /check command/)
  assert.match(refused('drizzle', '--dir', 'other').message, /named twice/)
})

test('log is a command, with its own options', () => {
  const invocation = run('log', 'drizzle', '--all', '--base', 'origin/main', '--json')
  assert.equal(invocation.command, 'log')
  assert.equal(invocation.all, true)
  assert.equal(invocation.base, 'origin/main')
  assert.equal(invocation.json, true)
  assert.equal(run('check', '--base=origin/main').base, 'origin/main')
})

test('an option that does nothing where it is typed is refused too', () => {
  assert.match(refused('log', '--strict').message, /--strict does nothing with log/)
  assert.match(refused('check', '--all').hint ?? '', /drizzle-graph log/)
  assert.match(refused('--json').message, /--json does nothing when serving the page/)
  assert.match(refused('check', '--port', '4000').hint ?? '', /serving the page/)
  assert.match(refused('log', '--check').message, /pick one/)
  assert.match(refused('check', '--base=--upload-pack').message, /--base takes a git ref/)
})

const CLI = fileURLToPath(new URL('../src/cli.ts', import.meta.url))

/** The CLI itself, from source, the way a CI job would start it. */
const cli = (args: string[], cwd = process.cwd()) => {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['--import', 'tsx', CLI, ...args],
    { cwd, encoding: 'utf8', env: { ...process.env, CI: 'true' }, timeout: 20_000 },
  )
  return { status, output: `${stdout}${stderr}` }
}

test('a mistyped flag exits 2 instead of starting a server nobody will stop', () => {
  const { status, output } = cli(['--chek', '--dir', fixture('single-head')])
  assert.equal(status, 2)
  assert.match(output, /Did you mean --check\?/)
})

test('the guard finds the folder a Drizzle config in the working directory declares', () => {
  const { status, output } = cli(['check'], fixture('discover/packages/db'))
  assert.equal(status, 0)
  assert.match(output, /✓ migrations has a single head: 20260101000000_init/)
})

test('and exits 2 where there is neither a config nor a ./drizzle', () => {
  const { status, output } = cli(['check'], fixture('discover/packages'))
  assert.equal(status, 2)
  assert.match(output, /no such folder/)
})
