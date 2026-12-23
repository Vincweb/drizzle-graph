import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tokenizeSql } from '../src/shared/sql'

const kinds = (sql: string) =>
  tokenizeSql(sql)
    .filter((token) => token.kind !== 'plain')
    .map((token) => `${token.kind}:${token.text}`)

test('the tokens put back together are the SQL, whatever it is', () => {
  for (const sql of [
    'CREATE TABLE "users" ("id" serial PRIMARY KEY NOT NULL);',
    "INSERT INTO t VALUES ('it''s', 1.5); -- done",
    "an 'unterminated string",
    '/* never closed',
    '$$ never closed either',
    '',
  ])
    assert.equal(
      tokenizeSql(sql)
        .map((token) => token.text)
        .join(''),
      sql,
    )
})

test('keywords, quoted names, strings and numbers are told apart', () => {
  assert.deepEqual(kinds(`ALTER TABLE "posts" ADD COLUMN "title" text DEFAULT 'x' NOT NULL;`), [
    'keyword:ALTER',
    'keyword:TABLE',
    'identifier:"posts"',
    'keyword:ADD',
    'keyword:COLUMN',
    'identifier:"title"',
    'keyword:DEFAULT',
    "string:'x'",
    'keyword:NOT',
    'keyword:NULL',
  ])
  assert.deepEqual(kinds('varchar(255)'), ['number:255'])
})

test('a keyword inside a string, a name or a comment is left alone', () => {
  assert.deepEqual(kinds(`'drop table' "select" -- create index`), [
    "string:'drop table'",
    'identifier:"select"',
    'comment:-- create index',
  ])
  assert.deepEqual(kinds("'it''s null'"), ["string:'it''s null'"])
})

test("drizzle-kit's statement breakpoint is its own token, not a comment", () => {
  assert.deepEqual(kinds('CREATE TABLE a ();--> statement-breakpoint\nDROP TABLE b;'), [
    'keyword:CREATE',
    'keyword:TABLE',
    'breakpoint:--> statement-breakpoint',
    'keyword:DROP',
    'keyword:TABLE',
  ])
})

test('a dollar-quoted body is one string, semicolons and all', () => {
  const body = '$fn$ BEGIN UPDATE t SET a = 1; END $fn$'
  assert.deepEqual(kinds(`DO ${body};`), ['keyword:DO', `string:${body}`])
})
