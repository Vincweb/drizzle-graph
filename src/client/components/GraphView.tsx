import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { foldersInCheck } from '../../shared/check'
import { FOLD_ABOVE, foldLinearRuns, unfolded, type GraphItem } from '../../shared/fold'
import type { MigrationRow } from '../../shared/types'
import { cx } from '../cx'
import { useT } from '../i18n'
import { useCheck, useGraph, useRescan, useWatch } from '../queries'
import { setParams, useRoute, withParams } from '../router'
import { CheckPanel } from './CheckPanel'
import { GraphLanes } from './GraphLanes'
import { Header } from './Header'
import { MigrationDetails, MigrationToolbar } from './MigrationDetails'
import { FoldedRunRow, MigrationListRow } from './MigrationListRow'
import { Settings } from './Settings'
import { SHORTCUTS } from './shortcuts'
import { SidePanel } from './SidePanel'
import { StatusStrip } from './StatusStrip'

/** The filter dims rather than hides, so the rows stay lined up with their lanes. */
const matches = (row: MigrationRow, term: string) =>
  !row.phantom &&
  [
    row.folder,
    row.name,
    row.commit?.subject ?? '',
    row.commit?.sha ?? '',
    row.commit?.pr ?? '',
    row.commit?.author ?? '',
    ...row.tables,
  ]
    .join(' ')
    .toLowerCase()
    .includes(term)

/** What the keyboard can stop on: a migration by its folder, a folded run by its first one. */
const keyOf = (item: GraphItem) =>
  item.kind === 'row' ? item.row.folder : `fold:${item.rows[0]?.folder ?? ''}`

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

/**
 * One folder's graph. The folder comes from the URL, and this view is mounted per folder — the
 * open panel and the filter belong to the folder being looked at, so switching starts clean.
 */
export const GraphView = ({ dir }: { dir: string }) => {
  const t = useT()
  const route = useRoute()
  const graph = useGraph(dir)
  const { rescan, busy: rescanning } = useRescan()
  const check = useCheck(dir)
  const watching = useWatch(dir)

  // What is open and what is filtered start from the URL, so a link to one migration opens it.
  const [selected, setSelected] = useState<string | null>(() => route.migration || null)
  const [cursor, setCursor] = useState<string | null>(() => route.migration || null)
  const [filter, setFilter] = useState(() => route.filter)
  const [checkOpen, setCheckOpen] = useState(false)
  const [focusRequest, setFocusRequest] = useState(0)
  // Long linear runs fold on a large graph. `opened` holds the migrations brought back out of
  // one, by hand or by going to them; `foldRuns` is the switch for the lot.
  const [foldRuns, setFoldRuns] = useState(true)
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set())

  // …and are written back to it a moment later, in place. Not on every keystroke: Safari refuses
  // more than a hundred history writes in thirty seconds, and an arrow key held down gets there.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setParams({ m: selected, q: filter.trim() ? filter : null })
      } catch {
        // The address bar is a convenience; the page works without it keeping up.
      }
    }, 200)
    return () => clearTimeout(timer)
  }, [selected, filter])

  const rows = useMemo(() => graph.data?.rows ?? [], [graph.data])
  const term = filter.trim().toLowerCase()
  const matching = useMemo(
    () => (term ? rows.filter((row) => matches(row, term)) : []),
    [rows, term],
  )
  const matched = useMemo(() => new Set(matching.map((row) => row.folder)), [matching])
  const nameOf = useMemo(
    () =>
      new Map(rows.map((row) => [row.folder, row.phantom ? t.graph.unknownParentRow : row.name])),
    [rows, t],
  )
  const flags = useMemo(() => {
    const byFolder = new Map<string, string>()
    for (const warning of graph.data?.warnings ?? [])
      byFolder.set(warning.folder, `${warning.folder} ${t.warning(warning)}`)
    return byFolder
  }, [graph.data, t])

  const selectedRow = rows.find((row) => row.folder === selected)
  const panelOpen = checkOpen || selected !== null

  // While its panel is open, a check that names migrations takes the graph over from the filter:
  // the ones it is about stay lit, the rest step back.
  const involved = useMemo(
    () =>
      new Set(
        checkOpen && !check.isPending
          ? foldersInCheck(
              check.data,
              rows.map((row) => row.folder),
            )
          : [],
      ),
    [checkOpen, check.isPending, check.data, rows],
  )
  const isDimmed = (folder: string) =>
    involved.size > 0 ? !involved.has(folder) : term.length > 0 && !matched.has(folder)

  // A graph that fits on a screen is shown whole. Past that, what is being looked at never folds:
  // the open migration, the ones a filter or a check points at, the ones with a warning.
  const foldable = rows.length > FOLD_ABOVE
  const items = useMemo(
    () =>
      foldable && foldRuns
        ? foldLinearRuns(rows, {
            keep: (row) =>
              row.folder === selected ||
              opened.has(row.folder) ||
              matched.has(row.folder) ||
              involved.has(row.folder) ||
              flags.has(row.folder),
          })
        : unfolded(rows),
    [rows, foldable, foldRuns, selected, opened, matched, involved, flags],
  )
  const folded = items.reduce((sum, item) => sum + (item.kind === 'fold' ? item.rows.length : 0), 0)

  const unfold = (run: MigrationRow[]) => {
    setOpened((before) => new Set([...before, ...run.map((row) => row.folder)]))
    const [first] = run
    if (first) setCursor(first.folder)
  }

  // The migrations either side of the open one, phantoms left out: they have nothing to show.
  const real = rows.filter((row) => !row.phantom).map((row) => row.folder)
  const position = selected === null ? -1 : real.indexOf(selected)

  const reveal = (key: string) => {
    // Going to a migration inside a folded run brings it out.
    if (!key.startsWith('fold:')) setOpened((before) => new Set([...before, key]))
    setCursor(key)
    // After the render that moves the cursor: the row may not be where it was.
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-folder="${CSS.escape(key)}"]`)
        ?.scrollIntoView({ block: 'nearest' })
    })
  }

  const open = (folder: string) => {
    setCheckOpen(false)
    setSelected(folder)
    reveal(folder)
  }

  /** Puts the cursor somewhere; a migration already open in the panel follows it. */
  const moveTo = (key: string) => {
    reveal(key)
    if (selected !== null && !checkOpen && !key.startsWith('fold:')) setSelected(key)
  }

  const closePanel = () => {
    setCheckOpen(false)
    setSelected(null)
  }

  const runCheck = () => {
    setSelected(null)
    setCheckOpen(true)
    check.mutate({})
  }

  const step = (delta: 1 | -1) => {
    const keys = items.map(keyOf)
    if (keys.length === 0) return
    const at = cursor === null ? -1 : keys.indexOf(cursor)
    const next = at === -1 ? (delta === 1 ? 0 : keys.length - 1) : at + delta
    const key = keys[Math.max(0, Math.min(keys.length - 1, next))]
    if (key !== undefined) moveTo(key)
  }

  /** The next row of a set after the cursor, going round: the next head, the next match. */
  const cycle = (folders: string[], delta: 1 | -1 = 1) => {
    if (folders.length === 0) return
    const order = rows.map((row) => row.folder).filter((folder) => folders.includes(folder))
    const at = cursor === null ? -1 : rows.findIndex((row) => row.folder === cursor)
    const ahead =
      delta === 1
        ? order.find((folder) => rows.findIndex((row) => row.folder === folder) > at)
        : [...order].reverse().find((folder) => rows.findIndex((row) => row.folder === folder) < at)
    const target = ahead ?? (delta === 1 ? order[0] : order[order.length - 1])
    if (target !== undefined) moveTo(target)
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    // A shortcut is a bare key: with a modifier it belongs to the browser.
    if (event.metaKey || event.ctrlKey || event.altKey) return

    if (event.key === 'Escape') {
      if (isTyping(event.target)) {
        // The narrow field closes itself; the wide one just gives the keyboard back.
        if (event.target instanceof HTMLElement) event.target.blur()
      } else if (panelOpen) closePanel()
      else if (filter) setFilter('')
      else setCursor(null)
      return
    }
    if (isTyping(event.target)) return
    // A focused button or link keeps Enter and Space for itself.
    const onControl =
      event.target instanceof HTMLElement && event.target.closest('button, a') !== null

    switch (event.key) {
      case 'ArrowDown':
      case 'j':
        event.preventDefault()
        step(1)
        break
      case 'ArrowUp':
      case 'k':
        event.preventDefault()
        step(-1)
        break
      case 'Enter': {
        if (onControl || cursor === null) return
        event.preventDefault()
        const run = items.find((item) => item.kind === 'fold' && keyOf(item) === cursor)
        if (run?.kind === 'fold') unfold(run.rows)
        else open(cursor)
        break
      }
      case '/':
        event.preventDefault()
        setFocusRequest((count) => count + 1)
        break
      case 'h':
        cycle(graph.data?.heads ?? [])
        break
      case 'c':
        if (!check.isPending) runCheck()
        break
    }
  })

  useEffect(() => {
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  // A link to a migration lands on it, wherever it is in the list.
  const loaded = graph.data !== undefined
  useEffect(() => {
    if (!loaded || !selected) return
    document
      .querySelector(`[data-folder="${CSS.escape(selected)}"]`)
      ?.scrollIntoView({ block: 'center' })
    // Only when the graph first arrives: after that the cursor does its own scrolling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  return (
    <div className="flex h-full min-w-0 flex-col">
      <Header
        graph={graph.data}
        dir={dir}
        filter={filter}
        onFilter={setFilter}
        matches={term ? matching.length : null}
        onNextMatch={(delta) =>
          cycle(
            matching.map((row) => row.folder),
            delta,
          )
        }
        focusRequest={focusRequest}
        onCheck={runCheck}
        onRescan={rescan}
        checking={check.isPending}
        rescanning={rescanning || graph.isFetching}
        watching={watching}
      />

      <StatusStrip graph={graph.data} error={graph.error} onJump={reveal} />

      <div className="flex min-h-0 min-w-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex min-h-0 min-w-0 flex-1 items-start overflow-auto px-3 pt-3 pb-15 sm:px-5">
            {graph.isPending && <p className="text-muted italic">{t.readingFolder}</p>}
            {graph.data && (
              <>
                <GraphLanes
                  items={items}
                  laneCount={graph.data.laneCount}
                  cursor={cursor}
                  isDimmed={isDimmed}
                  onSelect={open}
                  onUnfold={unfold}
                />
                <ol className="@container m-0 min-w-0 flex-1 list-none p-0">
                  {items.map((item) =>
                    item.kind === 'fold' ? (
                      <FoldedRunRow
                        key={keyOf(item)}
                        rows={item.rows}
                        cursor={cursor === keyOf(item)}
                        onUnfold={() => unfold(item.rows)}
                      />
                    ) : (
                      <MigrationListRow
                        key={item.row.folder}
                        row={item.row}
                        repoUrl={graph.data.repoUrl}
                        repoPath={graph.data.repoPath}
                        selected={item.row.folder === selected}
                        cursor={item.row.folder === cursor}
                        dimmed={isDimmed(item.row.folder)}
                        joins={item.row.parentFolders.map((folder) => nameOf.get(folder) ?? folder)}
                        flag={
                          involved.has(item.row.folder)
                            ? t.graph.namedByCheck
                            : flags.get(item.row.folder)
                        }
                        onSelect={open}
                      />
                    ),
                  )}
                </ol>
              </>
            )}
          </main>
        </div>

        {panelOpen && (
          <SidePanel
            title={
              checkOpen
                ? t.check.title
                : selectedRow?.phantom
                  ? t.graph.unknownParent
                  : (selected ?? '')
            }
            toolbar={
              !checkOpen &&
              selected !== null && (
                <MigrationToolbar
                  newer={position > 0 ? real[position - 1] : undefined}
                  older={position === -1 ? undefined : real[position + 1]}
                  onOpen={open}
                  link={() => `${window.location.origin}${withParams({ m: selected })}`}
                />
              )
            }
            onClose={closePanel}
          >
            {checkOpen ? (
              <CheckPanel
                payload={check.data}
                pending={check.isPending}
                error={check.error}
                graph={graph.data}
                onJump={reveal}
                onRunWithNpx={() => check.mutate({ npx: true })}
              />
            ) : selectedRow && graph.data ? (
              <MigrationDetails row={selectedRow} graph={graph.data} dir={dir} onOpen={open} />
            ) : graph.isPending ? (
              <p className="my-4 text-muted italic">{t.readingFolder}</p>
            ) : (
              <p className="my-4 text-muted italic">{t.graph.notInFolder(selected ?? '')}</p>
            )}
          </SidePanel>
        )}
      </div>

      {/* Under the panel too, so opening one does not squeeze it. Keys are for a keyboard: on a
          phone only the settings are left. */}
      <footer className="flex flex-none items-center gap-x-4 border-t border-line bg-panel px-3 py-1 text-[11px] text-muted sm:px-5">
        <span
          className={cx('hidden flex-none items-center gap-x-4', foldable ? 'lg:flex' : 'md:flex')}
        >
          {SHORTCUTS.map(([keys, what]) => (
            <span key={what} className="flex-none">
              <kbd className="mr-1 rounded border border-line bg-code-bg px-1 font-mono text-[10.5px] text-text">
                {keys}
              </kbd>
              {t.shortcuts[what]}
            </span>
          ))}
        </span>
        <span className="ml-auto" />
        {foldable && (
          <button
            type="button"
            className="min-w-0 cursor-pointer truncate border-0 bg-transparent p-0 text-muted underline decoration-line hover:text-accent"
            onClick={() => {
              setFoldRuns(folded === 0)
              setOpened(new Set())
            }}
          >
            <span className="lg:hidden">
              {folded > 0 ? t.graph.showAllShort(folded) : t.graph.foldShort}
            </span>
            <span className="hidden lg:inline">
              {folded > 0 ? t.graph.showAll(folded) : t.graph.fold}
            </span>
          </button>
        )}
        <Settings />
      </footer>
    </div>
  )
}
