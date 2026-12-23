import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { langOf, THEME_KEY, themeOf } from '../src/client/settings'

test('a stored theme is one of the two forced ones, anything else follows the system', () => {
  assert.equal(themeOf('light'), 'light')
  assert.equal(themeOf('dark'), 'dark')
  for (const other of [null, '', 'system', 'Dark', 'sepia']) assert.equal(themeOf(other), 'system')
})

test('the language is the one chosen, else the one the browser speaks, else English', () => {
  assert.equal(langOf('en', 'fr-FR'), 'en')
  assert.equal(langOf('fr', 'en-US'), 'fr')
  assert.equal(langOf(null, 'fr'), 'fr')
  assert.equal(langOf(null, 'fr-CA'), 'fr')
  assert.equal(langOf('de', 'FR'), 'fr')
  // Frisian and Friulian start with the same two letters and are not French.
  for (const other of ['fry', 'fur', 'de-DE', '', undefined])
    assert.equal(langOf(null, other), 'en')
})

test('the page sets a forced theme before its first paint, from the same key', () => {
  const page = fs.readFileSync(path.join(import.meta.dirname, '../src/client/index.html'), 'utf8')
  const head = page.slice(0, page.indexOf('</head>'))
  const script = /<script>([^<]*)<\/script>/.exec(head)?.[1] ?? ''
  assert.ok(script.includes(`localStorage.getItem('${THEME_KEY}')`), `it reads ${THEME_KEY}`)
  assert.ok(script.includes('dataset.theme'), 'it sets data-theme')
})
