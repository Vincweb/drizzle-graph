import type { ReactNode } from 'react'
import { MERGE_HEADS } from '../../shared/commands'
import type { CheckBranch, CheckError, CheckPayload } from '../../shared/types'
import { cx } from '../cx'

const basename = (value: string) => value.split('/').pop() ?? value

/** The migration folder a `snapshot.json` path sits in. */
const folderOf = (snapshot = '') => basename(snapshot.replace(/\/snapshot\.json$/, ''))

const statementKey = (branch: CheckBranch) =>
  `${branch.action}|${JSON.stringify(branch.target ?? {})}`

const Verdict = ({ ok, children }: { ok?: boolean; children: ReactNode }) => (
  <p
    className={cx(
      'mt-0 mb-3.5 rounded-lg border px-3 py-2.5',
      ok ? 'border-ok-line bg-ok-bg' : 'border-warn-line bg-warn-bg',
    )}
  >
    {children}
  </p>
)

const Code = ({ children }: { children: ReactNode }) => (
  <code className="text-xs break-all">{children}</code>
)

const Raw = ({ text }: { text: string }) => (
  <pre className="m-0 overflow-auto rounded-lg border border-line bg-code-bg p-3 text-xs leading-relaxed whitespace-pre-wrap">
    {text}
  </pre>
)

/** What each integrity `kind` of a `check_error` means, and what fixes it. */
const integrityMessage = (error: CheckError): ReactNode => {
  const at = <Code>{folderOf(error.snapshot)}</Code>
  switch (error.kind) {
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
          {at} sorts before its parent <Code>{folderOf(error.parentSnapshot)}</Code>, so migrate
          could run it first. Rename its folder so that it sorts after the parent.
        </>
      )
    case 'malformed':
      if (error.parentId)
        return (
          <>
            {at} lists the parent <Code>{error.parentId}</Code>, which no folder holds. Restore that
            folder from git, or delete this migration and every later one and generate again.
          </>
        )
      if (error.baseSnapshot)
        return (
          <>
            {at} and <Code>{folderOf(error.baseSnapshot)}</Code> are both first migrations: two
            branches each started from an empty folder. Delete one of them with every migration
            after it, then generate again.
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
          drizzle-kit check reported <Code>{error.kind}</Code>
          {error.snapshot && <> on {at}</>}.
        </>
      )
  }
}

/**
 * `drizzle-kit check` reports the same wall of text whether the branches agree or not.
 * This says which of the two it is, and what drizzle-kit offers for each.
 */
export const CheckPanel = ({
  payload,
  pending,
  error,
}: {
  payload: CheckPayload | undefined
  pending: boolean
  error: Error | null
}) => {
  if (pending) return <p className="my-4 text-muted italic">Running drizzle-kit check…</p>
  if (error) return <Verdict>Failed: {error.message}</Verdict>
  if (!payload) return null

  const report = payload.report
  if (report?.status === 'ok')
    return (
      <>
        <Verdict ok>Everything commutes — exit code 0.</Verdict>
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
            ? 'Could not run drizzle-kit. Install it in the project that owns these migrations ' +
              '(npm i -D drizzle-kit), or start drizzle-graph from that project.'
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

  return (
    <>
      <Verdict>
        <b className="font-semibold">{failure?.conflicts ?? details.length} conflict(s). </b>
        {fix ? (
          <>
            <Code>drizzle-kit generate --fix-conflicts</Code> deletes the conflicting migrations of
            both branches, and their children, then generates one migration from the schema: only
            when no shared database ran them, since every database that did must be reset. It would
            delete {fix.migrations.map(basename).join(', ')}.
            {fix.customMigrations.length > 0 && (
              <>
                {' '}
                <b className="font-semibold">
                  Hand-written SQL is lost with {fix.customMigrations.map(basename).join(', ')}.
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
          'At least one conflict reports different statements on the same object — the branches ' +
          'genuinely disagree, so the merge needs real SQL, not an empty migration.'
        )}
      </Verdict>

      {details.map((detail, index) => (
        <div
          key={detail.parentPath ?? index}
          className="mb-4 rounded-lg border border-line bg-code-bg px-3 py-2.5"
        >
          <div className="text-xs text-muted">
            fork point: {detail.parentPath ? basename(detail.parentPath) : 'the empty folder'}
          </div>
          {detail.branches.map((branch, position) => (
            <div key={branch.leafPath ?? position} className="mt-1.5 font-mono text-xs">
              {branch.leafPath ? basename(branch.leafPath) : '(empty branch)'}
              <div className="text-muted">{branch.statementDescription}</div>
            </div>
          ))}
        </div>
      ))}
    </>
  )
}
