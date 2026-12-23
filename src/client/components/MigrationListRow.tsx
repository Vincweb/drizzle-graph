import type { MigrationRow } from '../../shared/types'
import { cx } from '../cx'
import { useT } from '../i18n'
import { Rich } from './Rich'

type Props = {
  row: MigrationRow
  repoUrl: string
  repoPath: string
  /** Open in the side panel. */
  selected: boolean
  /** Where the keyboard is. */
  cursor: boolean
  dimmed: boolean
  /** For a merge: the names of the branches it joins. */
  joins: string[]
  /** Set when something — a warning, a check — points at this row. */
  flag?: string
  onSelect: (folder: string) => void
}

export const TAG =
  'ml-[7px] flex-none rounded border px-1.5 py-px text-[10px] tracking-wide uppercase'
const LINK = 'font-mono text-accent hover:underline'

/**
 * A row is exactly one lane-height tall, so it cannot wrap — it drops columns instead: the name
 * and the date first, then the badges, then the links, then the objects and the author. What
 * decides is the width of the list, not of the window: with the side panel open the list is half
 * as wide, and a column that fitted the window would be cut by the panel.
 */
const COLUMNS =
  'grid-cols-[minmax(0,1fr)_108px] ' +
  '@lg:grid-cols-[minmax(190px,40%)_minmax(0,1fr)_108px] ' +
  '@2xl:grid-cols-[minmax(210px,34%)_minmax(0,1fr)_108px_150px] ' +
  '@5xl:grid-cols-[minmax(260px,30%)_minmax(0,auto)_minmax(0,1fr)_108px_96px_150px]'

export const ROW =
  'grid h-[38px] cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 whitespace-nowrap ' +
  'hover:bg-panel focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent'

export const badgeClass = (kind: string) => {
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
  joins,
  flag,
  onSelect,
}: Props) => {
  const t = useT()
  return (
    <li
      data-folder={row.folder}
      aria-current={selected ? 'true' : undefined}
      className={cx(
        ROW,
        COLUMNS,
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
        <span className={cx('truncate font-medium', row.phantom && 'pr-0.5')}>
          {row.phantom ? t.graph.unknownParentRow : row.name}
        </span>
        {row.isMerge && <span className={cx(TAG, 'border-line bg-code-bg text-muted')}>merge</span>}
        {row.isFork && <span className={cx(TAG, 'border-line bg-code-bg text-muted')}>fork</span>}
        {row.isHead && (
          <span className={cx(TAG, 'border-accent bg-code-bg text-accent')}>head</span>
        )}
        {flag && (
          <span
            className={cx(TAG, 'border-warn-line bg-warn-bg text-text normal-case')}
            title={flag}
          >
            !
          </span>
        )}
      </span>

      <span className="hidden gap-[5px] overflow-hidden @lg:flex">
        {row.badges.map((badge) => (
          <span key={badge.kind} className={badgeClass(badge.kind)}>
            {t.badge(badge)}
          </span>
        ))}
        {/* A merge has no SQL of its own to summarise: what it joins is what there is to say. */}
        {row.isMerge && row.badges.length === 0 && (
          <span className="truncate text-xs text-muted">{t.graph.joins(joins.join(' + '))}</span>
        )}
      </span>

      <span className="hidden overflow-hidden font-mono text-[11.5px] text-ellipsis text-muted @5xl:block">
        {row.tables.join(', ')}
      </span>

      <span className="overflow-hidden text-xs text-ellipsis text-muted tabular-nums">
        {row.createdAt}
      </span>

      <span className="hidden overflow-hidden text-xs text-ellipsis text-muted @5xl:block">
        {row.commit?.author ?? ''}
      </span>

      <span className="hidden justify-end gap-2 overflow-hidden text-xs @2xl:flex">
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
          <span className="text-[11px] text-muted">{row.commit ? '' : t.graph.uncommitted}</span>
        )}
      </span>
    </li>
  )
}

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
  const t = useT()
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
        <Rich
          text={t.graph.folded}
          bold="font-medium text-text"
          slots={{ count: rows.length, from: last?.name, to: first?.name }}
        />
        <span className="ml-2 text-accent">{t.graph.showThem}</span>
      </span>
    </li>
  )
}
