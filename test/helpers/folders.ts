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
