import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { en } from '../src/client/i18n/en'
import { fr } from '../src/client/i18n/fr'
import { typeset } from '../src/client/i18n/typeset'
import { createScanner } from '../src/server/scan'
import { fixture } from './helpers/folders'

/** Every sentence of a dictionary by its path, functions left out. */
const sentences = (value: unknown, at = ''): [string, string][] => {
  if (typeof value === 'string') return [[at, value]]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, item]) => sentences(item, at ? `${at}.${key}` : key))
}

const slotsIn = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()
const spansIn = (text: string) => (text.match(/`[^`]+`/g) ?? []).length

test('both languages hold the same sentences, with the same slots and as many code spans', () => {
  const french = new Map(sentences(fr))
  const english = sentences(en)
  assert.deepEqual(
    [...french.keys()],
    english.map(([at]) => at),
  )
  for (const [at, text] of english) {
    const translated = french.get(at) ?? ''
    assert.deepEqual(slotsIn(translated), slotsIn(text), at)
    assert.equal(spansIn(translated), spansIn(text), at)
  }
})

test('French binds its spaced punctuation to the word before', () => {
  assert.equal(
    typeset('Pas de SQL : rien ; « ici » ?'),
    'Pas de SQL\u00a0: rien\u00a0; «\u00a0ici\u00a0»\u00a0?',
  )
  assert.equal(typeset((name: string) => `Échec : ${name}`)('x'), 'Échec\u00a0: x')
  for (const [at, text] of sentences(fr)) assert.doesNotMatch(text, / [:;?!»]|« /, at)
})

test('French names every kind of badge the server counts', () => {
  const source = fs.readFileSync(path.join(import.meta.dirname, '../src/server/scan.ts'), 'utf8')
  const kinds = [...source.matchAll(/\bbump\('([^']+)'\)/g)].map((match) => match[1] ?? '')
  assert.ok(kinds.length > 20)
  for (const kind of kinds)
    assert.notEqual(fr.badge({ kind, count: 2, label: 'untranslated' }), 'untranslated', kind)

  assert.equal(fr.badge({ kind: 'constraint+', count: 1, label: '' }), '+1 contrainte')
  assert.equal(fr.badge({ kind: 'table-', count: 3, label: '' }), '−3 tables')
  assert.equal(fr.badge({ kind: 'later', count: 1, label: '1 later' }), '1 later')
})

test('a warning and a failure say in French what they are about', () => {
  const [warning] = createScanner({
    migrationsDir: fixture('unresolved-parent'),
  }).buildGraph().warnings
  assert.ok(warning)
  assert.equal(warning.parent, 'ffffffff-ffff-4fff-8fff-ffffffffffff')
  assert.match(fr.warning(warning), /cite ffffffff-ffff-4fff-8fff-ffffffffffff dans prevIds/)
  assert.equal(en.warning(warning), warning.message)

  const failure = { kind: 'no-migrations', folders: ['nope'], message: 'no migration folder' }
  assert.match(fr.failure(failure), /aucun dossier de migrations à nope/)
  // Something no line was written for is still said, in the server's words.
  assert.equal(fr.failure({ folders: [], message: 'EACCES' }), 'EACCES')
})
