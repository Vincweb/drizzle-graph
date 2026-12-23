import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createScanner } from '../src/server/scan'
import { fixture, writeMigrations } from './helpers/folders'

const graphOf = (name: string) => createScanner({ migrationsDir: fixture(name) }).buildGraph()

test('a linear history has one head and no unresolved parent', () => {
  const graph = graphOf('single-head')
  assert.deepEqual(graph.heads, ['20260103000000_index_posts_user'])
  assert.deepEqual(graph.unresolved, [])
  assert.equal(graph.rows.length, 3)
  assert.equal(graph.laneCount, 1)
})

test('rows are ordered newest first, children before parents', () => {
  const graph = graphOf('single-head')
  assert.deepEqual(
    graph.rows.map((row) => row.folder),
    ['20260103000000_index_posts_user', '20260102000000_add_posts_title', '20260101000000_init'],
  )
})

test('two migrations sharing a parent leave two open heads on separate lanes', () => {
  const graph = graphOf('two-heads')
  assert.deepEqual(graph.heads.sort(), [
    '20260102000000_add_posts_title',
    '20260102120000_add_users_name',
  ])
  assert.equal(graph.laneCount, 2)

  const sibling = graph.rows.find((row) => row.folder === '20260102000000_add_posts_title')
  assert.ok(sibling)
  assert.equal(sibling.lane, 1, 'the second head gets its own lane')
  assert.deepEqual(sibling.outgoing, [0], 'and crosses back into the lane holding the fork point')

  const init = graph.rows.find((row) => row.folder === '20260101000000_init')
  assert.deepEqual(init?.incoming, [0], 'the fork point is reached on the lane both children share')
})

test('a prevId no folder declares becomes a phantom row, not a dropped edge', () => {
  const graph = graphOf('unresolved-parent')
  assert.deepEqual(graph.unresolved, ['ffffffff-ffff-4fff-8fff-ffffffffffff'])

  const phantom = graph.rows.find((row) => row.phantom)
  assert.ok(phantom)
  assert.equal(phantom.name, 'unknown parent snapshot')

  const orphan = graph.rows.find((row) => row.folder === '20260102000000_orphan')
  assert.deepEqual(orphan?.parentFolders, [phantom.folder])
})

test('the SQL summary counts statements and names the objects touched', () => {
  const graph = graphOf('single-head')

  const init = graph.rows.find((row) => row.folder === '20260101000000_init')
  assert.equal(init?.statementCount, 2)
  assert.deepEqual(init?.tables, ['posts', 'users'])
  assert.deepEqual(
    init?.badges.map((badge) => badge.label),
    ['+2 tables'],
  )

  const altered = graph.rows.find((row) => row.folder === '20260102000000_add_posts_title')
  assert.deepEqual(
    altered?.badges.map((badge) => badge.label),
    ['+1 col'],
  )
})

test('a semicolon inside a dollar-quoted block does not split a statement', () => {
  const graph = graphOf('single-head')
  const indexed = graph.rows.find((row) => row.folder === '20260103000000_index_posts_user')
  assert.equal(indexed?.statementCount, 2)
  assert.deepEqual(
    indexed?.badges.map((badge) => badge.label),
    ['+1 index', '1 DO block'],
  )
})

test('readMigrationSql refuses a folder outside the migrations directory', () => {
  const scanner = createScanner({ migrationsDir: fixture('single-head') })
  assert.equal(scanner.readMigrationSql('../two-heads/20260101000000_init'), null)
  assert.equal(scanner.readMigrationSql('nope'), null)
  assert.match(scanner.readMigrationSql('20260101000000_init') ?? '', /CREATE TABLE "users"/)
})

test('a folder drizzle-kit 1.0.0-rc.6 wrote reads the same, nil-UUID root included', () => {
  const graph = graphOf('drizzle-kit-rc6')
  assert.equal(graph.dialect, 'postgres')
  assert.deepEqual(graph.unresolved, [], 'the nil UUID a first migration lists is not a parent')
  assert.deepEqual(graph.heads, ['20261214225923_merge_migration_heads'])
  assert.equal(graph.laneCount, 2)

  const merge = graph.rows.find((row) => row.folder === '20261214225923_merge_migration_heads')
  assert.ok(merge?.isMerge)
  assert.deepEqual(merge.parentFolders.sort(), [
    '20261214225834_add_posts',
    '20261214225835_add_users_name',
  ])
  assert.deepEqual(graph.rows.at(-1)?.parentFolders, [], 'and adds no phantom row above init')
})

/**
 * A main line of six, a side branch merged back into it, and an open branch whose folder is the
 * newest of all:
 *
 *   01 ─ 02 ─ 03 ─ 04 ─ 06 (merge) ─ 07
 *         ╰─ 05 ──────╯
 *              03 ─ 08 (open)
 */
const forkedAndMerged = () =>
  createScanner({
    migrationsDir: writeMigrations([
      ['20260101000000_init', []],
      ['20260102000000_users', ['20260101000000_init']],
      ['20260103000000_posts', ['20260102000000_users']],
      ['20260104000000_comments', ['20260103000000_posts']],
      ['20260105000000_side_tags', ['20260102000000_users']],
      // The side branch is listed first: the order of prevIds decides nothing.
      ['20260106000000_merge', ['20260105000000_side_tags', '20260104000000_comments']],
      ['20260107000000_likes', ['20260106000000_merge']],
      ['20260108000000_open_branch', ['20260103000000_posts']],
    ]),
  }).buildGraph()

test('the trunk is the longest chain, and keeps lane 0 from the first migration to its head', () => {
  const graph = forkedAndMerged()
  const lanes = Object.fromEntries(graph.rows.map((row) => [row.name, row.lane]))
  assert.deepEqual(lanes, {
    'open branch': 1,
    likes: 0,
    merge: 0,
    'side tags': 2,
    comments: 0,
    posts: 0,
    users: 0,
    init: 0,
  })
  assert.deepEqual(
    graph.rows.filter((row) => row.onTrunk).map((row) => row.name),
    ['likes', 'merge', 'comments', 'posts', 'users', 'init'],
  )
})

test('a branch joins the trunk where its parent is drawn, not on the line above it', () => {
  const graph = forkedAndMerged()
  const row = (name: string) => graph.rows.find((candidate) => candidate.name === name)

  // The open branch is the newest folder, so it is drawn before the trunk has reached `posts`:
  // it keeps a lane of its own all the way down rather than running into `likes`.
  assert.deepEqual(row('open branch')?.outgoing, [1])
  assert.deepEqual(row('posts')?.incoming, [0, 1])

  assert.deepEqual(row('merge')?.outgoing, [2, 0], 'the merge reaches its side branch on lane 2')
  assert.deepEqual(row('users')?.incoming, [0, 2])
})

test('forks, merges and children are told apart from the edges alone', () => {
  const graph = forkedAndMerged()
  const row = (name: string) => graph.rows.find((candidate) => candidate.name === name)

  assert.deepEqual(
    graph.rows.filter((candidate) => candidate.isFork).map((candidate) => candidate.name),
    ['posts', 'users'],
  )
  assert.deepEqual(row('posts')?.children, [
    '20260104000000_comments',
    '20260108000000_open_branch',
  ])
  assert.equal(row('merge')?.isMerge, true)
  assert.deepEqual(graph.heads, ['20260108000000_open_branch', '20260107000000_likes'])
})

test('a migration whose second parent no folder declares merges nothing', () => {
  const graph = graphOf('unresolved-parent')
  assert.equal(graph.rows.find((row) => row.folder === '20260102000000_orphan')?.isMerge, false)
})
