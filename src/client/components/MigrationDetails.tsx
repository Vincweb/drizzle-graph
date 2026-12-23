import type { ReactNode } from 'react'
import type { Graph, MigrationRow } from '../../shared/types'
import { failureOf } from '../api'
import { cx } from '../cx'
import { useT } from '../i18n'
import { useMigrationSql } from '../queries'
import { CopyButton } from './CopyButton'
import { Rich } from './Rich'
import { SqlBlock } from './SqlBlock'

const NOTE = 'm-0 rounded-lg border border-line bg-code-bg p-3 text-xs text-muted italic'
const TAG = 'rounded border px-1.5 py-px text-[10px] tracking-wide uppercase'
const CHIP =
  'max-w-full cursor-pointer truncate rounded-md border border-line bg-code-bg px-2 py-0.5 ' +
  'font-mono text-xs text-text hover:border-accent hover:text-accent'

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className="text-muted">{label}</dt>
    <dd className="m-0 min-w-0 text-xs break-words">{children}</dd>
  </>
)

/** The migrations one step away, each a way to go there. */
const Relatives = ({
  folders,
  graph,
  empty,
  onOpen,
}: {
  folders: string[]
  graph: Graph
  empty: string
  onOpen: (folder: string) => void
}) => {
  const t = useT()
  if (folders.length === 0) return <span className="text-muted">{empty}</span>
  return (
    <span className="flex min-w-0 flex-wrap gap-1.5">
      {folders.map((folder) => {
        const row = graph.rows.find((candidate) => candidate.folder === folder)
        // A parent no folder declares is an id, and there is nowhere to go.
        if (!row || row.phantom)
          return (
            <span key={folder} className="font-mono text-muted italic" title={t.migration.noFolder}>
              {folder}
            </span>
          )
        return (
          <button
            key={folder}
            type="button"
            className={CHIP}
            title={folder}
            onClick={() => onOpen(folder)}
          >
            {row.name}
          </button>
        )
      })}
    </span>
  )
}

/** One migration: where it sits in the graph, what is known about it, then its SQL. */
export const MigrationDetails = ({
  row,
  graph,
  dir,
  onOpen,
}: {
  row: MigrationRow
  graph: Graph
  dir: string
  /** Open another migration in this panel. */
  onOpen: (folder: string) => void
}) => {
  const t = useT()
  const sql = useMigrationSql(dir, row.phantom ? null : row.folder)
  const warnings = graph.warnings.filter((warning) => warning.folder === row.folder)

  if (row.phantom)
    return (
      <p className="my-4">
        <Rich
          text={t.migration.phantom.replace('{repo}', () => graph.repoPath)}
          slots={{
            children: (
              <Relatives
                folders={row.children}
                graph={graph}
                empty={t.migration.phantomChild}
                onOpen={onOpen}
              />
            ),
          }}
        />
      </p>
    )

  return (
    <>
      {(row.isHead || row.isMerge || row.isFork || row.onTrunk) && (
        <p className="mt-3.5 mb-0 flex flex-wrap gap-1.5">
          {row.isHead && <span className={cx(TAG, 'border-accent text-accent')}>head</span>}
          {row.isMerge && <span className={cx(TAG, 'border-line text-muted')}>merge</span>}
          {row.isFork && <span className={cx(TAG, 'border-line text-muted')}>fork</span>}
          {row.onTrunk && (
            <span className={cx(TAG, 'border-line text-muted')} title={t.migration.trunkTitle}>
              trunk
            </span>
          )}
        </p>
      )}

      {warnings.map((warning) => (
        <p
          key={warning.kind}
          className="mt-3.5 mb-0 rounded-lg border border-warn-line bg-warn-bg px-3 py-2 text-xs"
        >
          {t.migration.warning(t.warning(warning))}
        </p>
      ))}

      <dl className="my-4 grid grid-cols-[72px_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 md:grid-cols-[92px_minmax(0,1fr)]">
        <Field label={t.migration.parents(row.parentFolders.length)}>
          <Relatives
            folders={row.parentFolders}
            graph={graph}
            empty={t.migration.noParent}
            onOpen={onOpen}
          />
        </Field>
        <Field label={t.migration.children(row.children.length)}>
          <Relatives
            folders={row.children}
            graph={graph}
            empty={t.migration.noChild}
            onOpen={onOpen}
          />
        </Field>
        <Field label={t.migration.created}>
          <span className="font-mono tabular-nums">{row.createdAt || '—'}</span>
        </Field>
        <Field label={t.migration.snapshot}>
          <span className="font-mono break-all">{row.id}</span>
        </Field>
        <Field label={t.migration.statements}>
          <span className="font-mono">{row.statementCount}</span>
          {row.badges.length > 0 && (
            <span className="ml-2 text-muted">{row.badges.map(t.badge).join(' · ')}</span>
          )}
        </Field>
        <Field label={t.migration.objects}>
          {row.tables.length ? (
            <span className="flex flex-wrap gap-1.5">
              {row.tables.map((table) => (
                <span
                  key={table}
                  className="rounded-md border border-line bg-code-bg px-1.5 py-px font-mono"
                >
                  {table}
                </span>
              ))}
            </span>
          ) : (
            <span className="text-muted">—</span>
          )}
        </Field>
        {row.commit ? (
          <>
            <Field label={t.migration.commit}>
              {graph.repoUrl ? (
                <>
                  <a
                    className="font-mono text-accent hover:underline"
                    href={`${graph.repoUrl}/commit/${row.commit.sha}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {row.commit.sha.slice(0, 10)}
                  </a>
                  {row.commit.pr && (
                    <>
                      {' · '}
                      <a
                        className="font-mono text-accent hover:underline"
                        href={`${graph.repoUrl}/pull/${row.commit.pr}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        #{row.commit.pr}
                      </a>
                    </>
                  )}
                </>
              ) : (
                <span className="font-mono">{row.commit.sha.slice(0, 10)}</span>
              )}
              <span className="text-muted">
                {' · '}
                {row.commit.author}
              </span>
            </Field>
            <Field label={t.migration.subject}>{row.commit.subject}</Field>
          </>
        ) : (
          <Field label={t.migration.commit}>
            <span className="text-muted">{t.migration.notCommitted}</span>
          </Field>
        )}
      </dl>

      {sql.isPending && <p className={NOTE}>{t.migration.loading}</p>}
      {sql.error && (
        <p className={NOTE}>{t.migration.sqlFailed(t.failure(failureOf(sql.error)))}</p>
      )}
      {sql.data &&
        (sql.data.sql ? (
          <SqlBlock sql={sql.data.sql} />
        ) : (
          <p className={NOTE}>
            {!row.hasSql
              ? t.migration.noSqlFile
              : row.isMerge
                ? t.migration.mergeNoSql
                : t.migration.emptySql}
          </p>
        ))}
    </>
  )
}

const STEP =
  'grid size-7 flex-none cursor-pointer place-items-center rounded-md border border-line bg-bg ' +
  'text-muted hover:border-accent hover:text-accent disabled:cursor-default disabled:opacity-40 ' +
  'disabled:hover:border-line disabled:hover:text-muted'

/** What sits in the panel's header beside a migration's name: step through the list, share it. */
export const MigrationToolbar = ({
  newer,
  older,
  onOpen,
  link,
}: {
  /** The migrations on either side in the list, or undefined at its ends. */
  newer: string | undefined
  older: string | undefined
  onOpen: (folder: string) => void
  /** The address of this migration, worked out when asked for. */
  link: () => string
}) => {
  const t = useT()
  return (
    <>
      <CopyButton text={link} label={t.migration.copyLink} />
      <button
        type="button"
        className={STEP}
        aria-label={t.migration.newer}
        title={`${t.migration.newer} (↑)`}
        disabled={!newer}
        onClick={() => newer && onOpen(newer)}
      >
        ↑
      </button>
      <button
        type="button"
        className={STEP}
        aria-label={t.migration.older}
        title={`${t.migration.older} (↓)`}
        disabled={!older}
        onClick={() => older && onOpen(older)}
      >
        ↓
      </button>
    </>
  )
}
