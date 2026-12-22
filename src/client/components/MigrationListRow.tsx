import type { MigrationRow } from '../../shared/types'
import { cx } from '../cx'

type Props = {
  row: MigrationRow
  repoUrl: string
  repoPath: string
  /** Open in the side panel. */
  selected: boolean
  /** Where the keyboard is. */
  cursor: boolean
  dimmed: boolean
  panelOpen: boolean
  /** For a merge: the names of the branches it joins. */
  joins: string[]
  /** Set when something — a warning, a check — points at this row. */
  flag?: string
  onSelect: (folder: string) => void
}

const TAG = 'ml-[7px] flex-none rounded border px-1.5 py-px text-[10px] tracking-wide uppercase'
const LINK = 'font-mono text-accent hover:underline'

/**
 * A row is exactly one lane-height tall, so a narrow screen cannot wrap — it drops columns
 * instead: the name and the date first, then badges and links, then the objects and the author.
 * Those last two also go when the side panel takes half the width.
 */
export const WIDE_COLUMNS =
  'grid-cols-[minmax(0,1fr)_108px] ' +
  'md:grid-cols-[minmax(200px,38%)_minmax(0,1fr)_108px] ' +
  'lg:grid-cols-[minmax(260px,30%)_minmax(0,auto)_minmax(0,1fr)_108px_96px_150px]'
export const NARROW_COLUMNS =
  'grid-cols-[minmax(0,1fr)_108px] ' + 'lg:grid-cols-[minmax(200px,40%)_minmax(0,1fr)_108px_150px]'

export const ROW =
  'grid h-[38px] cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 whitespace-nowrap ' +
  'hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent'

const badgeClass = (kind: string) => {
  const letters = kind.replace(/[^a-z]/g, '')
  return cx(
    'flex-none rounded-full border border-line bg-code-bg px-[7px] py-px text-[11px]',
    ['table', 'column', 'matview'].includes(letters) ? 'text-text' : 'text-muted',
    kind.endsWith('-') && 'border-warn-line',
    letters === 'data' && 'border-warn-line text-text',
  )
}

export const MigrationListRow = ({
  row,
  repoUrl,
  repoPath,
  selected,
  cursor,
  dimmed,
  panelOpen,
  joins,
  flag,
  onSelect,
}: Props) => (
  <li
    data-folder={row.folder}
    aria-current={selected ? 'true' : undefined}
    className={cx(
      ROW,
      panelOpen ? NARROW_COLUMNS : WIDE_COLUMNS,
      cursor && 'bg-panel',
      selected && 'bg-panel shadow-[inset_0_0_0_1px_var(--color-accent)]',
      !selected && cursor && 'shadow-[inset_2px_0_0_0_var(--color-accent)]',
      dimmed && 'opacity-20',
    )}
    onClick={() => onSelect(row.folder)}
  >
    {/* The name gives way before the tags do: a long one is cut, `merge` and `head` stay whole. */}
    <span
      className={cx('flex min-w-0 items-center', row.phantom && 'text-muted italic')}
      title={row.phantom ? undefined : row.folder}
    >
      <span className="truncate font-medium">{row.name}</span>
      {row.isMerge && <span className={cx(TAG, 'border-line bg-code-bg text-muted')}>merge</span>}
      {row.isFork && <span className={cx(TAG, 'border-line bg-code-bg text-muted')}>fork</span>}
      {row.isHead && <span className={cx(TAG, 'border-accent bg-code-bg text-accent')}>head</span>}
      {flag && (
        <span className={cx(TAG, 'border-warn-line bg-warn-bg text-text normal-case')} title={flag}>
          !
        </span>
      )}
    </span>

    <span className="hidden gap-[5px] overflow-hidden md:flex">
      {row.badges.map((badge) => (
        <span key={badge.kind} className={badgeClass(badge.kind)}>
          {badge.label}
        </span>
      ))}
      {/* A merge has no SQL of its own to summarise: what it joins is what there is to say. */}
      {row.isMerge && row.badges.length === 0 && (
        <span className="truncate text-xs text-muted">joins {joins.join(' + ')}</span>
      )}
    </span>

    {!panelOpen && (
      <span className="hidden overflow-hidden font-mono text-[11.5px] text-ellipsis text-muted lg:block">
        {row.tables.join(', ')}
      </span>
    )}

    <span className="overflow-hidden text-xs text-ellipsis text-muted tabular-nums">
      {row.createdAt}
    </span>

    {!panelOpen && (
      <span className="hidden overflow-hidden text-xs text-ellipsis text-muted lg:block">
        {row.commit?.author ?? ''}
      </span>
    )}

    <span className="hidden justify-end gap-2 text-xs lg:flex">
      {row.phantom ? null : row.commit && repoUrl ? (
        <>
          <a
            className={LINK}
            href={`${repoUrl}/blob/${row.commit.sha}/${repoPath}/${encodeURIComponent(row.folder)}/migration.sql`}
            target="_blank"
            rel="noreferrer"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
          >
            sql
          </a>
          {row.commit.pr && (
            <a
              className={LINK}
              href={`${repoUrl}/pull/${row.commit.pr}`}
              target="_blank"
              rel="noreferrer"
              tabIndex={-1}
              onClick={(event) => event.stopPropagation()}
            >
              #{row.commit.pr}
            </a>
          )}
          <a
            className={LINK}
            href={`${repoUrl}/commit/${row.commit.sha}`}
            target="_blank"
            rel="noreferrer"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
          >
            {row.commit.sha.slice(0, 8)}
          </a>
        </>
      ) : (
        <span className="text-[11px] text-muted">{row.commit ? '' : 'uncommitted'}</span>
      )}
    </span>
  </li>
)

/** A run of linear migrations folded into one line. Opening it puts every one of them back. */
export const FoldedRunRow = ({
  rows,
  cursor,
  onUnfold,
}: {
  rows: MigrationRow[]
  cursor: boolean
  onUnfold: () => void
}) => {
  const first = rows[0]
  const last = rows[rows.length - 1]
  return (
    <li
      data-folder={first ? `fold:${first.folder}` : undefined}
      className={cx(
        ROW,
        'grid-cols-[minmax(0,1fr)] text-muted',
        cursor && 'bg-panel shadow-[inset_2px_0_0_0_var(--color-accent)]',
      )}
      onClick={onUnfold}
    >
      <span className="truncate text-xs">
        <b className="font-medium text-text">{rows.length} linear migrations</b> folded
        {first && last && (
          <>
            {' '}
            · {last.name} to {first.name}
          </>
        )}
        <span className="ml-2 text-accent">Show them</span>
      </span>
    </li>
  )
}
