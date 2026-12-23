import { graphPath } from '../../../shared/routes'
import type { DirsPayload } from '../../../shared/types'
import { failureOf } from '../../api'
import { cx } from '../../cx'
import { useT } from '../../i18n'
import { Link } from '../Link'
import { PathField } from '../PathField'
import { Rich } from '../Rich'
import { Spinner } from '../Spinner'

export type PickerProps = {
  dirs: DirsPayload | undefined
  /** Set when the search for folders could not run at all. */
  error: Error | null
  onLookAgain: () => void
  /** True while that search is walking the disk. */
  looking: boolean
}

const PILL = 'flex-none rounded-full border px-[7px] py-px text-[11px]'

/**
 * The migrations folders the server found — the ones a Drizzle config points at, and the ones that
 * look like one — plus a path field that completes against the directories it can see. Each one is
 * a link to its own graph, so it can be opened in another tab.
 */
export const Picker = ({ dirs, error, onLookAgain, looking }: PickerProps) => {
  const t = useT()
  const candidates = dirs?.candidates ?? []

  return (
    <section id="open" aria-labelledby="open-title" className="scroll-mt-6">
      <div className="mb-2 flex items-center gap-3">
        <h2 id="open-title" className="m-0 text-sm font-semibold">
          {t.picker.title}
        </h2>
        <button
          type="button"
          onClick={onLookAgain}
          disabled={looking}
          className="flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-muted hover:text-accent disabled:cursor-default"
        >
          {looking && <Spinner className="size-3" />}
          {looking ? t.picker.looking : t.picker.lookAgain}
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
                  {t.picker.sources[candidate.source]}
                </span>
                {/* Said before the folder is opened: which of these needs looking at. */}
                {candidate.heads === null ? (
                  <span className={cx(PILL, 'border-warn-line bg-warn-bg text-text')}>
                    {t.picker.unreadable}
                  </span>
                ) : (
                  candidate.heads > 1 && (
                    <span className={cx(PILL, 'border-warn-line bg-warn-bg text-text')}>
                      {candidate.heads} {t.words.openHeads(candidate.heads)}
                    </span>
                  )
                )}
                <span className="flex-none text-muted tabular-nums">
                  {candidate.migrations} {t.words.migrations(candidate.migrations)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {dirs && candidates.length === 0 && (
        <p className="mt-0 mb-4 rounded-lg border border-warn-line bg-warn-bg px-3 py-2.5">
          <Rich text={t.picker.nothing} />
        </p>
      )}

      <h3 className="m-0 mb-2 text-xs font-medium text-muted">
        {candidates.length > 0 ? t.picker.orByPath : t.picker.byPath}
      </h3>
      <PathField />

      {error && (
        <p className="mt-4 mb-0 rounded-lg border border-warn-line bg-warn-bg px-3 py-2.5">
          {t.picker.failed(t.failure(failureOf(error)))}
        </p>
      )}

      <p className="mt-4 mb-0 text-xs text-muted">
        {dirs ? (
          <Rich
            text={t.picker.lookingUnder}
            code="font-mono text-text"
            slots={{ root: <code className="font-mono break-all text-text">{dirs.root}</code> }}
          />
        ) : (
          t.picker.lookingFor
        )}
      </p>
    </section>
  )
}
