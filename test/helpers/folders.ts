import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after } from 'node:test'
import { fileURLToPath } from 'node:url'

export const fixture = (name: string) =>
  fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url))

const scratch: string[] = []

after(() => {
  for (const dir of scratch) fs.rmSync(dir, { recursive: true, force: true })
})

/** An empty folder of its own, removed when the test file is done. */
export const emptyFolder = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drizzle-graph-'))
  scratch.push(dir)
  return dir
}

/**
 * A copy of a fixture to break. The broken shapes are made here rather than committed: a snapshot
 * holding conflict markers is not something a formatter, or a reviewer, should have to read past.
 */
export const copyOf = (name: string, breakIt: (dir: string) => void = () => {}) => {
  const dir = path.join(emptyFolder(), 'drizzle')
  fs.cpSync(fixture(name), dir, { recursive: true })
  breakIt(dir)
  return dir
}

/** Rewrites one snapshot of a copied fixture. */
export const editSnapshot = (
  dir: string,
  folder: string,
  edit: (snapshot: { id: string; prevIds: string[] }) => void,
) => {
  const file = path.join(dir, folder, 'snapshot.json')
  const snapshot = JSON.parse(fs.readFileSync(file, 'utf8')) as { id: string; prevIds: string[] }
  edit(snapshot)
  fs.writeFileSync(file, JSON.stringify(snapshot, null, 2))
}

/**
 * A migrations folder written from a list of `[folder, parents]`, parents first. Ids are made from
 * the folder names, and `prevIds` keeps the order the parents are given in.
 */
export const writeMigrations = (migrations: [folder: string, parents: string[]][]) => {
  const dir = path.join(emptyFolder(), 'drizzle')
  for (const [folder, parents] of migrations) {
    fs.mkdirSync(path.join(dir, folder), { recursive: true })
    fs.writeFileSync(
      path.join(dir, folder, 'snapshot.json'),
      JSON.stringify({
        id: `id-${folder}`,
        prevIds: parents.length ? parents.map((parent) => `id-${parent}`) : [''],
        dialect: 'postgres',
      }),
    )
    fs.writeFileSync(path.join(dir, folder, 'migration.sql'), `-- ${folder}\n`)
  }
  return dir
}

/** A linear chain of `count` migrations after `parent`, as entries for `writeMigrations`. */
export const chain = (
  prefix: string,
  count: number,
  parent: string | null,
): [folder: string, parents: string[]][] =>
  Array.from({ length: count }, (_, index) => {
    const folder = `${prefix}${String(index + 1).padStart(2, '0')}`
    const before = index === 0 ? parent : `${prefix}${String(index).padStart(2, '0')}`
    return [folder, before ? [before] : []]
  })
