import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { createScanner } from '../src/server/scan'
import { foldersInCheck } from '../src/shared/check'
import type { CheckPayload } from '../src/shared/types'
import { copyOf } from './helpers/folders'

/**
 * A stand-in for drizzle-kit, installed where a project would have it: it prints what it is told
 * to, so the tests never run — let alone download — the real one.
 */
const installStub = (project: string, report: unknown, version = '1.0.0-test') => {
  const modules = path.join(project, 'node_modules')
  fs.mkdirSync(path.join(modules, '.bin'), { recursive: true })
  fs.mkdirSync(path.join(modules, 'drizzle-kit'))
  fs.writeFileSync(
    path.join(modules, 'drizzle-kit', 'package.json'),
    JSON.stringify({ name: 'drizzle-kit', version }),
  )
  const bin = path.join(modules, '.bin', 'drizzle-kit')
  fs.writeFileSync(
    bin,
    `#!/usr/bin/env node\nconsole.log('Reading config file');\nconsole.log(${JSON.stringify(JSON.stringify(report))});\n`,
  )
  fs.chmodSync(bin, 0o755)
}

test('without a drizzle-kit installed nearby, a check runs nothing and says so', () => {
  const dir = copyOf('single-head')
  const payload = createScanner({ migrationsDir: dir }).runDrizzleCheck()
  assert.equal(payload.needsNpx, true)
  assert.equal(payload.runner, null)
  assert.equal(payload.raw, '')
})

test('a check says which drizzle-kit ran, which version, and from where', () => {
  const dir = copyOf('single-head')
  installStub(path.dirname(dir), { status: 'ok' }, '1.0.0-rc.6')

  const payload = createScanner({ migrationsDir: dir }).runDrizzleCheck()
  assert.equal(payload.code, 0)
  assert.equal(payload.report?.status, 'ok')
  assert.equal(payload.needsNpx, undefined)
  assert.equal(payload.runner?.command, path.join('node_modules', '.bin', 'drizzle-kit'))
  assert.equal(payload.runner?.version, '1.0.0-rc.6')
  assert.equal(payload.runner?.viaNpx, false)
  assert.equal(payload.runner?.cwd, path.basename(path.dirname(dir)))
  assert.ok((payload.runner?.durationMs ?? -1) >= 0)
})

test('the drizzle-kit of a parent directory is found too, and shown as it would be typed', () => {
  const dir = copyOf('single-head')
  const project = path.join(path.dirname(dir), 'packages', 'db')
  fs.mkdirSync(project, { recursive: true })
  fs.renameSync(dir, path.join(project, 'drizzle'))
  installStub(path.dirname(dir), { status: 'ok' })

  const payload = createScanner({ migrationsDir: path.join(project, 'drizzle') }).runDrizzleCheck()
  assert.equal(
    payload.runner?.command,
    path.join('..', '..', 'node_modules', '.bin', 'drizzle-kit'),
  )
})

const conflict = (paths: { parent: string; leaves: string[]; fix?: string[] }): CheckPayload => ({
  code: 1,
  raw: '',
  runner: null,
  report: {
    status: 'error',
    error: {
      code: 'check_error',
      kind: 'conflicts',
      conflicts: 1,
      details: [
        {
          parentPath: paths.parent,
          branches: paths.leaves.map((leafPath) => ({
            leafPath,
            action: 'alter_table',
            statementDescription: 'alter table posts',
          })),
        },
      ],
      ...(paths.fix && { fix: { migrations: paths.fix, customMigrations: [] } }),
    },
  },
})

const KNOWN = ['20260101_init', '20260102_left', '20260103_right']

test('the migrations a check names are found however their paths are written', () => {
  for (const named of [
    // A folder, relative; a snapshot, absolute; a snapshot, relative, with a trailing slash gone.
    {
      parent: 'drizzle/20260101_init',
      leaves: ['drizzle/20260102_left', 'drizzle/20260103_right'],
    },
    {
      parent: '/repo/packages/db/drizzle/20260101_init/snapshot.json',
      leaves: ['/repo/packages/db/drizzle/20260102_left/snapshot.json', '20260103_right'],
    },
    {
      parent: 'C:\\repo\\drizzle\\20260101_init\\snapshot.json',
      leaves: ['.\\drizzle\\20260102_left', './drizzle/20260103_right/'],
    },
  ])
    assert.deepEqual(foldersInCheck(conflict(named), KNOWN), KNOWN)
})

test('a path the graph cannot place points at nothing, not at the wrong row', () => {
  const payload = conflict({
    parent: 'drizzle/20260101_init',
    leaves: ['drizzle/20250101_gone', 'snapshot.json'],
    fix: ['drizzle/20260102_left', 'elsewhere'],
  })
  assert.deepEqual(foldersInCheck(payload, KNOWN), ['20260101_init', '20260102_left'])
  assert.deepEqual(foldersInCheck({ code: 0, raw: '', runner: null, report: null }, KNOWN), [])
  assert.deepEqual(foldersInCheck(undefined, KNOWN), [])
})
