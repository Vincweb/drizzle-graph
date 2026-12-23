import { cx } from '../../cx'
import { useT } from '../../i18n'
import { GraphLanes } from '../GraphLanes'
import { TAG, badgeClass } from '../MigrationListRow'
import { SAMPLE_ITEMS, SAMPLE_JOINS, SAMPLE_ROWS } from './sample'

const CHIP = 'rounded-md border border-warn-line bg-bg px-2 py-0.5 font-mono text-[11px] text-text'

const nothing = () => {}
const never = () => false

/**
 * What the tool shows, drawn by the tool: the real lanes over an example folder, under the strip
 * a forked graph gets, and above the verdict the guard would print for it. A picture, so it takes
 * no click and is hidden from a screen reader, which has the same thing in words beside it.
 */
export const HeroGraph = () => {
  const t = useT()
  const heads = SAMPLE_ROWS.filter((row) => row.isHead)

  return (
    <figure className="m-0 min-w-0">
      <div
        aria-hidden="true"
        className="pointer-events-none overflow-hidden rounded-2xl border border-line bg-bg shadow-[0_24px_60px_-32px_rgb(0_0_0/0.45)] select-none"
      >
        <div className="flex items-center gap-3 border-b border-line bg-panel px-4 py-2.5 text-xs text-muted tabular-nums">
          <span className="font-mono text-text">drizzle</span>
          <span>
            <b className="font-semibold text-[#ea580c]">{heads.length}</b>{' '}
            {t.words.heads(heads.length)}
          </span>
          <span className="hidden sm:inline">
            <b className="font-semibold text-text">1</b> {t.words.merges(1)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-warn-line bg-warn-bg px-4 py-2 text-xs">
          <b className="font-semibold">
            {heads.length} {t.words.openHeads(heads.length)}
          </b>
          {heads.map((head) => (
            <span key={head.folder} className={CHIP}>
              {head.name}
            </span>
          ))}
        </div>

        <div className="flex px-1.5 py-2">
          <GraphLanes
            items={SAMPLE_ITEMS}
            laneCount={2}
            cursor={null}
            isDimmed={never}
            onSelect={nothing}
            onUnfold={nothing}
          />
          {/* The columns follow the width of the list, as they do on a real graph: the card is
              half the page on a wide screen and all of it on a phone. */}
          <ol className="@container m-0 min-w-0 flex-1 list-none p-0">
            {SAMPLE_ROWS.map((row) => (
              <li
                key={row.folder}
                className="flex h-[38px] items-center gap-2.5 px-2 whitespace-nowrap"
              >
                <span className="flex min-w-0 flex-1 items-center @sm:flex-none">
                  <span className="truncate font-medium">{row.name}</span>
                  {row.isMerge && (
                    <span className={cx(TAG, 'border-line bg-code-bg text-muted')}>merge</span>
                  )}
                  {row.isFork && (
                    <span className={cx(TAG, 'border-line bg-code-bg text-muted')}>fork</span>
                  )}
                  {row.isHead && (
                    <span className={cx(TAG, 'border-accent bg-code-bg text-accent')}>head</span>
                  )}
                </span>
                <span className="hidden min-w-0 flex-1 justify-end gap-[5px] overflow-hidden @sm:flex">
                  {row.badges.map((badge) => (
                    <span key={badge.kind} className={badgeClass(badge.kind)}>
                      {t.badge(badge)}
                    </span>
                  ))}
                  {row.isMerge && (
                    <span className="truncate text-xs text-muted">
                      {t.graph.joins(SAMPLE_JOINS.join(' + '))}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex items-center gap-3 border-t border-[#262b33] bg-[#0e1013] px-4 py-3 font-mono text-[11.5px] text-[#e6e8ec]">
          <span className="min-w-0 flex-1 truncate">
            <span className="text-[#8b93a1]">$ </span>drizzle-graph check
            <span className="mx-2 text-[#8b93a1]">→</span>
            <span className="text-[#f87171]">✗</span> drizzle has 2 open heads
          </span>
          <span className="flex-none rounded border border-[#7c4a12] bg-[#2a1c0c] px-1.5 py-px text-[10.5px]">
            exit 1
          </span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted">{t.welcome.example}</figcaption>
    </figure>
  )
}
