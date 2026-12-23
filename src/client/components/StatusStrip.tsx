import { useState } from 'react'
import { isPostgres, MERGE_HEADS, resolveConflicts } from '../../shared/commands'
import { WELCOME_PATH } from '../../shared/routes'
import type { Graph } from '../../shared/types'
import { failureOf } from '../api'
import { cx } from '../cx'
import { useT } from '../i18n'
import { CopyButton } from './CopyButton'
import { Link } from './Link'
import { Rich } from './Rich'

const CHIP =
  'max-w-full cursor-pointer truncate rounded-md border border-warn-line bg-bg px-2 py-0.5 ' +
  'font-mono text-[11.5px] text-text hover:border-accent hover:text-accent'

const Command = ({ label, command, note }: { label: string; command: string; note: string }) => (
  <div className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[92px_1fr]">
    <b className="text-xs font-semibold">{label}</b>
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      <code className="font-mono text-xs break-all">{command}</code>
      <CopyButton text={command} />
    </span>
    <span className="text-xs text-muted sm:col-start-2">{note}</span>
  </div>
)

/**
 * The one place the page says what is wrong with the folder: it could not be read, it is forked,
 * or it draws warnings. A graph with one head and no warning shows nothing here at all.
 */
export const StatusStrip = ({
  graph,
  error,
  onJump,
}: {
  graph: Graph | undefined
  error: Error | null
  /** Put the cursor on a migration and bring it into view. */
  onJump: (folder: string) => void
}) => {
  const t = useT()
  const [open, setOpen] = useState(false)

  if (error)
    return (
      <div className="min-w-0 flex-none border-b border-warn-line bg-warn-bg px-5 py-2.5">
        <Rich text={t.status.unreadable} slots={{ error: t.failure(failureOf(error)) }} />{' '}
        <Link to={WELCOME_PATH} className="text-accent hover:underline">
          {t.status.pickAnother}
        </Link>
      </div>
    )

  if (!graph) return null
  const forked = graph.heads.length > 1
  const { warnings } = graph
  if (!forked && warnings.length === 0) return null

  const nameOf = (folder: string) => graph.rows.find((row) => row.folder === folder)?.name ?? folder

  return (
    <div className="min-w-0 flex-none border-b border-warn-line bg-warn-bg px-5 py-2 text-xs">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
        {forked && (
          <>
            <b className="flex-none font-semibold">
              {graph.heads.length} {t.words.openHeads(graph.heads.length)}
            </b>
            {graph.heads.map((head) => (
              <button
                key={head}
                type="button"
                className={CHIP}
                title={t.status.goTo(head)}
                onClick={() => onJump(head)}
              >
                {nameOf(head)}
              </button>
            ))}
            <span className="hidden flex-none text-muted lg:inline">{t.status.collapseWith}</span>
            <code className="hidden min-w-0 truncate font-mono lg:inline">{MERGE_HEADS}</code>
            <CopyButton text={MERGE_HEADS} label={t.copyCommand} />
          </>
        )}
        {warnings.length > 0 && (
          <span className={cx('flex-none', forked && 'text-muted')}>
            {forked && '· '}
            {warnings.length} {t.words.warnings(warnings.length)}
          </span>
        )}
        <button
          type="button"
          aria-expanded={open}
          className="ml-auto flex-none cursor-pointer border-0 bg-transparent p-0 text-muted underline decoration-warn-line hover:text-accent"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? t.status.hideDetails : t.status.details}
        </button>
      </div>

      {open && (
        <div className="mt-2.5 grid max-w-[860px] gap-3 border-t border-warn-line pt-2.5 pb-1">
          {forked && (
            <>
              <p className="m-0">
                <Rich text={t.status.explain} />
              </p>
              <Command
                label={t.status.collapse}
                command={MERGE_HEADS}
                note={t.status.collapseNote}
              />
              <Command
                label={t.status.refuses}
                command={resolveConflicts(graph.dialect)}
                note={isPostgres(graph.dialect) ? t.status.refusesPostgres : t.status.refusesOther}
              />
            </>
          )}
          {warnings.length > 0 && (
            <ul className="m-0 grid list-none gap-1 p-0">
              {warnings.map((warning) => (
                <li key={`${warning.folder}-${warning.kind}`} className="min-w-0">
                  <button
                    type="button"
                    className="cursor-pointer border-0 bg-transparent p-0 font-mono text-accent hover:underline"
                    onClick={() => onJump(warning.folder)}
                  >
                    {warning.folder}
                  </button>{' '}
                  <span className="break-words">{t.warning(warning)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
