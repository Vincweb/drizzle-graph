import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { folderOf } from '../../shared/check'
import { MERGE_HEADS } from '../../shared/commands'
import type { CheckBranch, CheckError, CheckPayload, Graph } from '../../shared/types'
import { cx } from '../cx'
import { CopyButton } from './CopyButton'

const statementKey = (branch: CheckBranch) =>
  `${branch.action}|${JSON.stringify(branch.target ?? {})}`

const Verdict = ({ ok, children }: { ok?: boolean; children: ReactNode }) => (
  <div
    className={cx(
      'mb-3 rounded-lg border px-3 py-2.5',
      ok ? 'border-ok-line bg-ok-bg' : 'border-warn-line bg-warn-bg',
    )}
  >
    {children}
  </div>
)

const Code = ({ children }: { children: ReactNode }) => (
  <code className="font-mono text-xs break-all">{children}</code>
)

const Raw = ({ text }: { text: string }) => (
  <details className="mb-3">
    <summary className="cursor-pointer text-xs text-muted hover:text-accent">
      What drizzle-kit printed
    </summary>
    <pre className="mt-2 mb-0 overflow-auto rounded-lg border border-line bg-code-bg p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
      {text}
    </pre>
  </details>
)

const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="mt-4 mb-2 text-[11px] font-semibold tracking-wide text-muted uppercase">
    {children}
  </h3>
)

/** The folders the graph holds, and how to go to one: what turns a name into a link. */
const Places = createContext<{ known: Set<string>; onJump: (folder: string) => void }>({
  known: new Set(),
  onJump: () => {},
})

/** A migration drizzle-kit named: a way to it when the graph has it, its name when not. */
const Folder = ({ path }: { path: string | null | undefined }) => {
  const { known, onJump } = useContext(Places)
  const folder = folderOf(path ?? '')
  if (!known.has(folder)) return <Code>{folder || '(empty branch)'}</Code>
  return (
    <button
      type="button"
      className="cursor-pointer border-0 bg-transparent p-0 text-left font-mono text-xs break-all text-accent hover:underline"
      onClick={() => onJump(folder)}
    >
      {folder}
    </button>
  )
}

const Folders = ({ paths }: { paths: string[] }) => (
  <>
    {paths.map((path, index) => (
      <span key={path}>
        {index > 0 && ', '}
        <Folder path={path} />
      </span>
    ))}
  </>
)

/** What each integrity `kind` of a `check_error` means, and what fixes it. */
const integrityMessage = (failure: CheckError): ReactNode => {
  const at = <Folder path={failure.snapshot} />
  switch (failure.kind) {
    case 'non_latest':
      return (
        <>
          {at} is in an older snapshot format. Run <Code>drizzle-kit up</Code>, review the converted
          folder, and commit it.
        </>
      )
    case 'unsupported':
      return (
        <>{at} was written by a newer drizzle-kit than the one installed. Update drizzle-kit.</>
      )
    case 'order':
      return (
        <>
          {at} sorts before its parent <Folder path={failure.parentSnapshot} />, so migrate could
          run it first. Rename its folder so that it sorts after the parent.
        </>
      )
    case 'malformed':
      if (failure.parentId)
        return (
          <>
            {at} lists the parent <Code>{failure.parentId}</Code>, which no folder holds. Restore
            that folder from git, or delete this migration and every later one and generate again.
          </>
        )
      if (failure.baseSnapshot)
        return (
          <>
            {at} and <Folder path={failure.baseSnapshot} /> are both first migrations: two branches
            each started from an empty folder. Delete one of them with every migration after it,
            then generate again.
          </>
        )
      return (
        <>
          {at} cannot be read — a git merge may have left conflict markers in it, or its first
          migration is gone. Restore it from git.
        </>
      )
    default:
      return (
        <>
          drizzle-kit check reported <Code>{failure.kind}</Code>
          {failure.snapshot && <> on {at}</>}.
        </>
      )
  }
}

type Props = {
  payload: CheckPayload | undefined
  pending: boolean
  error: Error | null
  graph: Graph | undefined
  /** Put the cursor on a migration of the graph. */
  onJump: (folder: string) => void
  /** Run the check again through npx: the person has just agreed to the download. */
  onRunWithNpx: () => void
}

/**
 * Two questions, answered one under the other: is the graph forked — which this page reads from
 * the folder — and do its branches agree — which only `drizzle-kit check` can tell. A green check
 * on a forked graph is the case the guard exists for, so the two are never shown apart.
 */
export const CheckPanel = ({ payload, pending, error, graph, onJump, onRunWithNpx }: Props) => {
  const known = useMemo(
    () => new Set(graph?.rows.filter((row) => !row.phantom).map((row) => row.folder)),
    [graph],
  )
  const places = useMemo(() => ({ known, onJump }), [known, onJump])

  const heads = graph?.heads ?? []
  const forked = heads.length > 1

  const graphVerdict = graph && (
    <>
      <Heading>The graph</Heading>
      {forked ? (
        <Verdict>
          <b className="font-semibold">{heads.length} open heads: </b>
          <Folders paths={heads} />.
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Code>{MERGE_HEADS}</Code>
            <CopyButton text={MERGE_HEADS} />
          </div>
        </Verdict>
      ) : (
        <Verdict ok>
          One head: <Folder path={heads[0]} />.
        </Verdict>
      )}
    </>
  )

  const kitVerdict = (): ReactNode => {
    if (pending) return <p className="my-0 text-muted italic">Running drizzle-kit check…</p>
    if (error) return <Verdict>The check could not run: {error.message}</Verdict>
    if (!payload) return null

    if (payload.needsNpx)
      return (
        <Verdict>
          <b className="font-semibold">Nothing ran. </b>
          No drizzle-kit is installed near this folder. Install it in the project that owns these
          migrations (<Code>npm i -D drizzle-kit</Code>) and run the check again — or run it once
          through npx, which downloads drizzle-kit from npm and executes it on this machine.
          <div className="mt-2.5">
            <button
              type="button"
              onClick={onRunWithNpx}
              className="cursor-pointer rounded-[7px] border border-line bg-bg px-[11px] py-1.5 text-text hover:border-accent hover:text-accent"
            >
              Download and run with npx
            </button>
          </div>
        </Verdict>
      )

    const report = payload.report
    if (report?.status === 'ok')
      return (
        <>
          <Verdict ok={!forked}>
            {forked ? (
              <>
                <b className="font-semibold">Green, on a forked graph. </b>
                The branches commute, so drizzle-kit has nothing to object to — and nothing stops
                this from being merged with {heads.length} heads. Collapse them before it is.
              </>
            ) : (
              'Everything commutes.'
            )}
          </Verdict>
          {report.warnings?.map((warning) => (
            <Verdict key={warning.kind}>{warning.message}</Verdict>
          ))}
        </>
      )

    const failure = report?.error
    if (failure?.code === 'check_error' && failure.kind !== 'conflicts')
      return (
        <>
          <Verdict>{integrityMessage(failure)}</Verdict>
          <Raw text={payload.raw} />
        </>
      )

    const details = failure?.details
    if (!details || !Array.isArray(details) || details.length === 0)
      return (
        <>
          <Verdict>
            {!payload.raw
              ? 'drizzle-kit started and printed nothing. Run it in a terminal from the project ' +
                'that owns these migrations to see why.'
              : failure?.code
                ? `drizzle-kit check failed with ${failure.code}.`
                : `drizzle-kit check exited ${payload.code} without a report this page understands.`}
          </Verdict>
          {payload.raw && <Raw text={payload.raw} />}
        </>
      )

    const fix = failure?.fix
    const sameStatementEverywhere = details.every((detail) => {
      const keys = detail.branches.map(statementKey)
      return keys.every((key) => key === keys[0])
    })
    const count = failure?.conflicts ?? details.length

    return (
      <>
        <Verdict>
          <b className="font-semibold">
            {count} {count === 1 ? 'conflict' : 'conflicts'}.{' '}
          </b>
          {fix ? (
            <>
              <Code>drizzle-kit generate --fix-conflicts</Code> deletes the conflicting migrations
              of both branches, and their children, then generates one migration from the schema:
              only when no shared database ran them, since every database that did must be reset. It
              would delete <Folders paths={fix.migrations} />.
              {fix.customMigrations.length > 0 && (
                <>
                  {' '}
                  <b className="font-semibold">
                    Hand-written SQL is lost with <Folders paths={fix.customMigrations} />.
                  </b>
                </>
              )}
            </>
          ) : sameStatementEverywhere ? (
            <>
              Every conflict is the same statement on both branches — two branches merged the same
              fork independently. An empty merge migration is enough:{' '}
              <Code>{MERGE_HEADS} --ignore-conflicts</Code>
            </>
          ) : (
            'At least one conflict reports different statements on the same object — the ' +
            'branches genuinely disagree, so the merge needs real SQL, not an empty migration.'
          )}
        </Verdict>

        {details.map((detail, index) => (
          <div
            key={detail.parentPath ?? index}
            className="mb-3 rounded-lg border border-line bg-code-bg px-3 py-2.5"
          >
            <div className="text-xs text-muted">
              fork point:{' '}
              {detail.parentPath ? <Folder path={detail.parentPath} /> : 'the empty folder'}
            </div>
            {detail.branches.map((branch, position) => (
              <div key={branch.leafPath ?? position} className="mt-1.5 text-xs">
                <Folder path={branch.leafPath} />
                <div className="font-mono text-muted">{branch.statementDescription}</div>
              </div>
            ))}
          </div>
        ))}
      </>
    )
  }

  const runner = !pending && payload?.runner
  const seconds = runner ? (runner.durationMs / 1000).toFixed(1) : ''

  return (
    <Places value={places}>
      {graphVerdict}
      <Heading>drizzle-kit check</Heading>
      {kitVerdict()}
      {runner && (
        <p className="mt-3 mb-0 text-xs break-words text-muted">
          Ran <span className="font-mono">{runner.command}</span>
          {runner.version && <> {runner.version}</>} from{' '}
          <span className="font-mono">{runner.cwd}</span> in {seconds} s · exit {payload.code}
          {runner.viaNpx && ' · downloaded through npx'}
        </p>
      )}
    </Places>
  )
}
