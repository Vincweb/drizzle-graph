import type { CheckPayload } from './types'

const basename = (value: string) => value.split(/[\\/]/).filter(Boolean).pop() ?? value

/** The migration folder a path from drizzle-kit names: a folder, or the `snapshot.json` in it. */
export const folderOf = (reported = '') => basename(reported.replace(/[\\/]snapshot\.json$/, ''))

/**
 * The migrations a check report is about, as folders of the graph. drizzle-kit names them by path
 * — absolute or relative, to the folder or to its snapshot — so each is reduced to its last
 * segment and kept only when the graph holds a folder of that name: a path this cannot place
 * points at nothing rather than at the wrong row.
 */
export const foldersInCheck = (payload: CheckPayload | undefined, known: Iterable<string>) => {
  const error = payload?.report?.error
  if (!error) return []
  const folders = new Set(known)
  const named = [
    error.snapshot,
    error.parentSnapshot,
    error.baseSnapshot,
    ...(error.details ?? []).flatMap((detail) => [
      detail.parentPath,
      ...detail.branches.map((branch) => branch.leafPath),
    ]),
    ...(error.fix?.migrations ?? []),
    ...(error.fix?.customMigrations ?? []),
  ]
  return [
    ...new Set(
      named.flatMap((reported) => {
        const folder = reported ? folderOf(reported) : ''
        return folders.has(folder) ? [folder] : []
      }),
    ),
  ]
}
