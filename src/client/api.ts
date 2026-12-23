import { dirQuery } from '../shared/routes'
import type {
  BrowsePayload,
  CheckPayload,
  DirsPayload,
  Graph,
  MigrationPayload,
} from '../shared/types'

/**
 * Why something could not be read. `message` says it in English, as the server does; `kind` and
 * `folders` are what another language says it from.
 */
export type Failure = { message: string; kind?: string; folders: string[] }

class RequestError extends Error implements Failure {
  readonly kind?: string
  readonly folders: string[]

  constructor({ message, kind, folders }: Failure) {
    super(message)
    this.name = 'RequestError'
    this.kind = kind
    this.folders = folders
  }
}

export const failureOf = (error: Error): Failure =>
  error instanceof RequestError ? error : { message: error.message, folders: [] }

/** What the server says went wrong, when it is the one answering. */
const failureIn = (payload: unknown): Failure | null => {
  if (typeof payload !== 'object' || payload === null) return null
  const { error, kind, folders } = payload as Record<string, unknown>
  if (typeof error !== 'string') return null
  return {
    message: error,
    kind: typeof kind === 'string' ? kind : undefined,
    folders: Array.isArray(folders) ? folders.map(String) : [],
  }
}

const read = async <T>(url: string): Promise<T> => {
  // A browser words this one its own way, and none of them says what to do about it.
  const response = await fetch(url).catch(() => {
    throw new RequestError({
      message: 'the server does not answer, drizzle-graph may have stopped',
      kind: 'no-answer',
      folders: [],
    })
  })
  const payload: unknown = await response.json().catch(() => null)
  // The server explains a refused folder in the body; the status is the fallback for an answer
  // that is not one of ours, such as a 404 from a stale asset URL.
  if (!response.ok)
    throw new RequestError(
      failureIn(payload) ?? { message: `${url} answered ${response.status}`, folders: [] },
    )
  return payload as T
}

/** Every read names its folder: it comes from the page's URL, not from the server's memory. */
export const fetchGraph = (dir: string) => read<Graph>(`/api/graph${dirQuery(dir)}`)

export const fetchMigration = (dir: string, folder: string) =>
  read<MigrationPayload>(`/api/migration${dirQuery(dir)}&folder=${encodeURIComponent(folder)}`)

/** `npx` is only ever set by the button that says what it downloads. */
export const fetchCheck = (dir: string, { npx = false }: { npx?: boolean } = {}) =>
  read<CheckPayload>(`/api/check${dirQuery(dir)}${npx ? '&npx=1' : ''}`)

export const fetchDirs = () => read<DirsPayload>('/api/dirs')

export const fetchBrowse = (path: string) =>
  read<BrowsePayload>(`/api/browse?path=${encodeURIComponent(path)}`)
