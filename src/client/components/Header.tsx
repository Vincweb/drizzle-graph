import { useEffect, useRef, useState } from 'react'
import { WELCOME_PATH } from '../../shared/routes'
import type { Graph } from '../../shared/types'
import { cx } from '../cx'
import { Link } from './Link'
import { LogoMark } from './Logo'
import { Spinner } from './Spinner'

type Props = {
  graph: Graph | undefined
  /** The folder from the URL — shown until the graph reports its path inside the repository. */
  dir: string
  filter: string
  onFilter: (value: string) => void
  /** How many migrations the filter matches, or null when nothing is being filtered. */
  matches: number | null
  /** Enter in the field: go to the next match, or the previous one with shift. */
  onNextMatch: (step: 1 | -1) => void
  /** Changes each time the page asks for the filter field: the `/` key. */
  focusRequest: number
  onCheck: () => void
  onRescan: () => void
  checking: boolean
  rescanning: boolean
  /** True while the server is watching the folder: the graph follows it without being asked. */
  watching: boolean
}

const BUTTON =
  'flex-none cursor-pointer rounded-[7px] border border-line bg-bg px-[11px] py-1.5 text-text ' +
  'hover:border-accent hover:text-accent disabled:cursor-default disabled:opacity-50'

const SearchIcon = () => (
  <svg
    viewBox="0 0 16 16"
    className="size-4"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="6.75" cy="6.75" r="4.75" />
    <path d="M10.4 10.4 14 14" />
  </svg>
)

const PLACEHOLDER = 'Filter by name, table, sha…'

export const Header = ({
  graph,
  dir,
  filter,
  onFilter,
  matches,
  onNextMatch,
  focusRequest,
  onCheck,
  onRescan,
  checking,
  rescanning,
  watching,
}: Props) => {
  /** On a narrow screen the field is behind the magnifier, and opens in a row of its own. */
  const [searching, setSearching] = useState(false)
  const narrowField = useRef<HTMLInputElement>(null)
  const wideField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (searching) narrowField.current?.focus()
  }, [searching])

  useEffect(() => {
    if (focusRequest === 0) return
    // The wide field is only laid out from `md` up; below that the magnifier's row is the field.
    const wide = wideField.current
    if (wide && wide.offsetParent !== null) {
      wide.focus()
      wide.select()
    } else setSearching(true)
  }, [focusRequest])

  const migrations = graph?.rows.filter((row) => !row.phantom).length ?? 0
  const merges = graph?.rows.filter((row) => row.isMerge).length ?? 0
  const heads = graph?.heads.length ?? 0

  const onFieldKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    onNextMatch(event.shiftKey ? -1 : 1)
  }

  const count = matches !== null && (
    <span
      className={cx('flex-none text-xs tabular-nums', matches === 0 ? 'text-text' : 'text-muted')}
      aria-live="polite"
    >
      {matches === 0 ? 'no match' : `${matches} of ${migrations}`}
    </span>
  )

  return (
    <>
      <header className="flex min-w-0 flex-none items-center gap-2.5 border-b border-line bg-panel px-3 py-3 sm:gap-3 sm:px-5 sm:py-3.5">
        {/* The folder path below is hidden on a narrow screen, so the name is the way back to
            the picker there. */}
        <Link
          to={WELCOME_PATH}
          title="Open another folder"
          className="flex flex-none items-center gap-2 text-text no-underline hover:text-accent"
        >
          <LogoMark />
          <h1 className="m-0 text-[15px] font-semibold">drizzle-graph</h1>
        </Link>

        <div className="hidden min-w-0 items-center gap-3.5 text-muted tabular-nums sm:flex">
          <Link
            to={WELCOME_PATH}
            title="Open another folder"
            className="min-w-0 truncate font-mono text-text no-underline hover:text-accent"
          >
            {graph?.repoPath ?? dir}
          </Link>
          <span className="hidden flex-none lg:inline">
            <b className="font-semibold text-text">{migrations}</b> migrations
          </span>
          <span className="flex-none">
            <b className={cx('font-semibold', heads > 1 ? 'text-[#ea580c]' : 'text-text')}>
              {heads}
            </b>{' '}
            {heads === 1 ? 'head' : 'heads'}
          </span>
          <span className="hidden flex-none lg:inline">
            <b className="font-semibold text-text">{merges}</b> {merges === 1 ? 'merge' : 'merges'}
          </span>
        </div>

        <span className="ml-auto" />

        {/* Narrow: the magnifier opens the field below. Wide: the field is simply there. */}
        <button
          type="button"
          aria-label="Filter the migrations"
          aria-expanded={searching}
          onClick={() => setSearching((open) => !open)}
          className={cx(BUTTON, 'grid place-items-center md:hidden', searching && 'text-accent')}
        >
          <SearchIcon />
        </button>
        <span className="hidden min-w-0 items-center gap-2 md:flex">
          {count}
          <input
            ref={wideField}
            type="search"
            value={filter}
            onChange={(event) => onFilter(event.target.value)}
            onKeyDown={onFieldKey}
            placeholder={PLACEHOLDER}
            aria-label="Filter the migrations"
            className="w-[220px] min-w-0 rounded-[7px] border border-line bg-bg px-2.5 py-1.5 text-text"
          />
        </span>

        <button
          type="button"
          className={BUTTON}
          onClick={onCheck}
          disabled={checking}
          title="Run drizzle-kit check (c)"
        >
          <span className="lg:hidden">check</span>
          <span className="hidden lg:inline">Run drizzle-kit check</span>
        </button>
        {/* The spinner sits over the label rather than beside it, so the button keeps its width.
            Watched, the button says so and still rescans: a graph that follows the disk does not
            need the click, but nothing is lost by having it. */}
        <button
          type="button"
          className={cx(BUTTON, 'relative disabled:opacity-100', watching && 'text-muted')}
          onClick={onRescan}
          disabled={rescanning}
          title={
            watching
              ? 'The folder is watched: the graph follows it. Click to read it again now.'
              : 'Read the folder again'
          }
        >
          <span className={cx('flex items-center gap-1.5', rescanning && 'invisible')}>
            {watching ? (
              <>
                <span className="size-1.5 flex-none rounded-full bg-[#22c55e]" aria-hidden="true" />
                <span className="lg:hidden">Watching</span>
                <span className="hidden lg:inline">Watching the folder</span>
              </>
            ) : (
              'Rescan'
            )}
          </span>
          {rescanning && (
            <span className="absolute inset-0 grid place-items-center">
              <Spinner />
            </span>
          )}
        </button>
      </header>

      {searching && (
        <div className="flex min-w-0 flex-none items-center gap-2 border-b border-line bg-panel px-3 py-2 sm:px-5 md:hidden">
          <input
            ref={narrowField}
            type="search"
            value={filter}
            onChange={(event) => onFilter(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                onFilter('')
                setSearching(false)
              } else onFieldKey(event)
            }}
            // A filter left on with its field hidden would dim rows for no visible reason,
            // so closing it clears it — and an empty one closes itself on the way out.
            onBlur={() => {
              if (!filter) setSearching(false)
            }}
            placeholder={PLACEHOLDER}
            aria-label="Filter the migrations"
            // WebKit's own clear button would sit right next to the one that also closes the row.
            className="min-w-0 flex-1 rounded-[7px] border border-line bg-bg px-2.5 py-1.5 text-text [&::-webkit-search-cancel-button]:appearance-none"
          />
          {count}
          <button
            type="button"
            aria-label="Close the filter"
            onClick={() => {
              onFilter('')
              setSearching(false)
            }}
            className="cursor-pointer border-0 bg-transparent px-1 text-xl text-muted hover:text-text"
          >
            ×
          </button>
        </div>
      )}
    </>
  )
}
