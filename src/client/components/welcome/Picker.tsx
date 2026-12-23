import { graphPath } from '../../../shared/routes'
import type { DirsPayload, MigrationDirCandidate } from '../../../shared/types'
import { cx } from '../../cx'
import { Link } from '../Link'
import { PathField } from '../PathField'
import { Spinner } from '../Spinner'

export type PickerProps = {
  dirs: DirsPayload | undefined
  /** Set when the search for folders could not run at all. */
  error: Error | null
  onLookAgain: () => void
  /** True while that search is walking the disk. */
  looking: boolean
}

const SOURCE: Record<MigrationDirCandidate['source'], string> = {
  'drizzle.config': 'from drizzle.config',
  disk: 'found on disk',
  default: 'started on this one',
}

const PILL = 'flex-none rounded-full border px-[7px] py-px text-[11px]'

/**
 * The migrations folders the server found — the ones a Drizzle config points at, and the ones that
 * look like one — plus a path field that completes against the directories it can see. Each one is
 * a link to its own graph, so it can be opened in another tab.
 */
export const Picker = ({ dirs, error, onLookAgain, looking }: PickerProps) => {
  const candidates = dirs?.candidates ?? []

  return (
    <section id="open" aria-labelledby="open-title" className="scroll-mt-6">
      <div className="mb-2 flex items-center gap-3">
        <h2 id="open-title" className="m-0 text-sm font-semibold">
          Open a migrations folder
        </h2>
        <button
          type="button"
          onClick={onLookAgain}
          disabled={looking}
          className="flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-muted hover:text-accent disabled:cursor-default"
        >
          {looking && <Spinner className="size-3" />}
          {looking ? 'Looking…' : 'Look again'}
        </button>
      </div>

      {candidates.length > 0 && (
        <ul className="m-0 mb-4 grid list-none gap-2 p-0">
          {candidates.map((candidate) => (
            <li key={candidate.dir}>
              <Link
                to={graphPath(candidate.label)}
                title={candidate.dir}
                className={cx(
                  'flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line',
                  'bg-panel px-4 py-3 text-left no-underline hover:border-accent',
                )}
              >
                {/* The label is relative to the root shown below, so the absolute path only
                    needs to be a tooltip. */}
                <span className="min-w-0 flex-1 basis-full truncate font-mono text-text sm:basis-auto">
                  {candidate.label}
                </span>
                <span className={cx(PILL, 'border-line bg-code-bg text-muted')}>
                  {SOURCE[candidate.source]}
                </span>
                {/* Said before the folder is opened: which of these needs looking at. */}
                {candidate.heads === null ? (
                  <span className={cx(PILL, 'border-warn-line bg-warn-bg text-text')}>
                    unreadable snapshot
                  </span>
                ) : (
                  candidate.heads > 1 && (
                    <span className={cx(PILL, 'border-warn-line bg-warn-bg text-text')}>
                      {candidate.heads} open heads
                    </span>
                  )
                )}
                <span className="flex-none text-muted tabular-nums">
                  {candidate.migrations} {candidate.migrations === 1 ? 'migration' : 'migrations'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {dirs && candidates.length === 0 && (
        <p className="mt-0 mb-4 rounded-lg border border-warn-line bg-warn-bg px-3 py-2.5">
          Nothing found here. Generate a migration with <code>drizzle-kit generate</code>, or type
          the path below — a Drizzle Kit v1 folder holds one directory per migration, each with a{' '}
          <code>snapshot.json</code>.
        </p>
      )}

      <h3 className="m-0 mb-2 text-xs font-medium text-muted">
        {candidates.length > 0 ? 'Or open one by path' : 'Open one by path'}
      </h3>
      <PathField />

      {error && (
        <p className="mt-4 mb-0 rounded-lg border border-warn-line bg-warn-bg px-3 py-2.5">
          Could not look for migrations folders: {error.message}
        </p>
      )}

      <p className="mt-4 mb-0 text-xs text-muted">
        {dirs ? (
          <>
            Looking under <code className="font-mono break-all text-text">{dirs.root}</code>. A
            Drizzle config is read as text to find its{' '}
            <code className="font-mono text-text">out</code> — never executed, so nothing in your{' '}
            <code className="font-mono text-text">.env</code> is touched.
          </>
        ) : (
          'Looking for migrations folders…'
        )}
      </p>
    </section>
  )
}
