import { useState, type ReactNode } from 'react'
import { isPostgres, MERGE_HEADS, resolveConflicts } from '../../shared/commands'
import { WELCOME_PATH } from '../../shared/routes'
import type { Graph } from '../../shared/types'
import { cx } from '../cx'
import { CopyButton } from './CopyButton'
import { Link } from './Link'

const CHIP =
  'max-w-full cursor-pointer truncate rounded-md border border-warn-line bg-bg px-2 py-0.5 ' +
  'font-mono text-[11.5px] text-text hover:border-accent hover:text-accent'

const Command = ({ label, command, note }: { label: string; command: string; note: ReactNode }) => (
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
  const [open, setOpen] = useState(false)

  if (error)
    return (
      <div className="min-w-0 flex-none border-b border-warn-line bg-warn-bg px-5 py-2.5">
        <b className="font-semibold">This folder cannot be read as a graph. </b>
        {error.message}.{' '}
        <Link to={WELCOME_PATH} className="text-accent hover:underline">
          Pick another folder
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
            <b className="flex-none font-semibold">{graph.heads.length} open heads</b>
            {graph.heads.map((head) => (
              <button
                key={head}
                type="button"
                className={CHIP}
                title={`Go to ${head}`}
                onClick={() => onJump(head)}
              >
                {nameOf(head)}
              </button>
            ))}
            <span className="hidden flex-none text-muted lg:inline">collapse them with</span>
            <code className="hidden min-w-0 truncate font-mono lg:inline">{MERGE_HEADS}</code>
            <CopyButton text={MERGE_HEADS} label="Copy the command" />
          </>
        )}
        {warnings.length > 0 && (
          <span className={cx('flex-none', forked && 'text-muted')}>
            {forked && '· '}
            {warnings.length} {warnings.length === 1 ? 'warning' : 'warnings'}
          </span>
        )}
        <button
          type="button"
          aria-expanded={open}
          className="ml-auto flex-none cursor-pointer border-0 bg-transparent p-0 text-muted underline decoration-warn-line hover:text-accent"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? 'Hide details' : 'Details'}
        </button>
      </div>

      {open && (
        <div className="mt-2.5 grid max-w-[860px] gap-3 border-t border-warn-line pt-2.5 pb-1">
          {forked && (
            <>
              <p className="m-0">
                Each open head is a migration nothing comes after. With more than one, the folder
                describes two histories at once — and <code>drizzle-kit check</code> stays green on
                that as long as the branches commute.
              </p>
              <Command
                label="Collapse them"
                command={MERGE_HEADS}
                note="Writes an empty migration whose prevIds are every open head."
              />
              <Command
                label="If it refuses"
                command={resolveConflicts(graph.dialect)}
                note={
                  isPostgres(graph.dialect)
                    ? 'The branches conflict. This deletes their migrations and generates one from the schema: only when no shared database ran them.'
                    : 'The branches conflict: give the merge migration the SQL that reconciles them.'
                }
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
                  <span className="break-words">{warning.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
