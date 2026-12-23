import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { folderOf } from '../../shared/check'
import { MERGE_HEADS } from '../../shared/commands'
import type { CheckBranch, CheckError, CheckPayload, Graph } from '../../shared/types'
import { failureOf } from '../api'
import { cx } from '../cx'
import { useT, type Strings } from '../i18n'
import { CopyButton } from './CopyButton'
import { Rich } from './Rich'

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

const CODE = 'font-mono text-xs break-all'
const Code = ({ children }: { children: ReactNode }) => <code className={CODE}>{children}</code>

const Text = ({ text, slots }: { text: string; slots?: Record<string, ReactNode> }) => (
  <Rich text={text} code={CODE} slots={slots} />
)

const Raw = ({ text }: { text: string }) => (
  <details className="mb-3">
    <summary className="cursor-pointer text-xs text-muted hover:text-accent">
      {useT().check.printed}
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
  const t = useT()
  const { known, onJump } = useContext(Places)
  const folder = folderOf(path ?? '')
  if (!known.has(folder)) return <Code>{folder || t.check.emptyBranch}</Code>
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
const Integrity = ({ failure }: { failure: CheckError }) => {
  const t = useT()
  const [text, slots] = integrityText(failure, t.check)
  return <Text text={text} slots={{ at: <Folder path={failure.snapshot} />, ...slots }} />
}

const integrityText = (
  failure: CheckError,
  t: Strings['check'],
): [text: string, slots?: Record<string, ReactNode>] => {
  switch (failure.kind) {
    case 'non_latest':
      return [t.nonLatest]
    case 'unsupported':
      return [t.unsupported]
    case 'order':
      return [t.order, { parent: <Folder path={failure.parentSnapshot} /> }]
    case 'malformed':
      if (failure.parentId) return [t.missingParent, { parent: <Code>{failure.parentId}</Code> }]
      if (failure.baseSnapshot)
        return [t.twoFirsts, { base: <Folder path={failure.baseSnapshot} /> }]
      return [t.malformed]
    default:
      return [failure.snapshot ? t.otherKindAt : t.otherKind, { kind: <Code>{failure.kind}</Code> }]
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
  const t = useT()
  const known = useMemo(
    () => new Set(graph?.rows.filter((row) => !row.phantom).map((row) => row.folder)),
    [graph],
  )
  const places = useMemo(() => ({ known, onJump }), [known, onJump])

  const heads = graph?.heads ?? []
  const forked = heads.length > 1

  const graphVerdict = graph && (
    <>
      <Heading>{t.check.graph}</Heading>
      {forked ? (
        <Verdict>
          <Text
            text={t.check.openHeads}
            slots={{ count: heads.length, heads: <Folders paths={heads} /> }}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Code>{MERGE_HEADS}</Code>
            <CopyButton text={MERGE_HEADS} />
          </div>
        </Verdict>
      ) : (
        <Verdict ok>
          <Text text={t.check.oneHead} slots={{ head: <Folder path={heads[0]} /> }} />
        </Verdict>
      )}
    </>
  )

  const kitVerdict = (): ReactNode => {
    if (pending) return <p className="my-0 text-muted italic">{t.check.running}</p>
    if (error) return <Verdict>{t.check.couldNotRun(t.failure(failureOf(error)))}</Verdict>
    if (!payload) return null

    if (payload.needsNpx)
      return (
        <Verdict>
          <Text text={t.check.nothingRan} />
          <div className="mt-2.5">
            <button
              type="button"
              onClick={onRunWithNpx}
              className="cursor-pointer rounded-[7px] border border-line bg-bg px-[11px] py-1.5 text-text hover:border-accent hover:text-accent"
            >
              {t.check.runWithNpx}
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
              <Text text={t.check.greenOnFork} slots={{ count: heads.length }} />
            ) : (
              t.check.commutes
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
          <Verdict>
            <Integrity failure={failure} />
          </Verdict>
          <Raw text={payload.raw} />
        </>
      )

    const details = failure?.details
    if (!details || !Array.isArray(details) || details.length === 0)
      return (
        <>
          <Verdict>
            {!payload.raw
              ? t.check.printedNothing
              : failure?.code
                ? t.check.failedWith(failure.code)
                : t.check.exited(payload.code)}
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
            {count} {t.words.conflicts(count)}.{' '}
          </b>
          {fix ? (
            <>
              <Text
                text={t.check.fixConflicts}
                slots={{ migrations: <Folders paths={fix.migrations} /> }}
              />
              {fix.customMigrations.length > 0 && (
                <>
                  {' '}
                  <Text
                    text={t.check.customLost}
                    slots={{ migrations: <Folders paths={fix.customMigrations} /> }}
                  />
                </>
              )}
            </>
          ) : sameStatementEverywhere ? (
            <Text
              text={t.check.sameStatement}
              slots={{ command: <Code>{MERGE_HEADS} --ignore-conflicts</Code> }}
            />
          ) : (
            t.check.differentStatements
          )}
        </Verdict>

        {details.map((detail, index) => (
          <div
            key={detail.parentPath ?? index}
            className="mb-3 rounded-lg border border-line bg-code-bg px-3 py-2.5"
          >
            <div className="text-xs text-muted">
              <Text
                text={t.check.forkPoint}
                slots={{
                  folder: detail.parentPath ? (
                    <Folder path={detail.parentPath} />
                  ) : (
                    t.check.emptyFolder
                  ),
                }}
              />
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
  const seconds = ((runner ? runner.durationMs : 0) / 1000).toLocaleString(t.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

  return (
    <Places value={places}>
      {graphVerdict}
      <Heading>drizzle-kit check</Heading>
      {kitVerdict()}
      {runner && (
        <p className="mt-3 mb-0 text-xs break-words text-muted">
          <Text
            text={t.check.ran}
            slots={{
              command: (
                <>
                  <span className="font-mono">{runner.command}</span>
                  {runner.version && <> {runner.version}</>}
                </>
              ),
              cwd: <span className="font-mono">{runner.cwd}</span>,
              seconds,
              code: payload.code,
            }}
          />
          {runner.viaNpx && t.check.viaNpx}
        </p>
      )}
    </Places>
  )
}
