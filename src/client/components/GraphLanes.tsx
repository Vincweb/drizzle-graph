import type { GraphItem } from '../../shared/fold'
import type { MigrationRow } from '../../shared/types'
import { cx } from '../cx'
import { ROW_HEIGHT, graphWidth, laneColor, laneCurve, laneX } from './lanes'

type Props = {
  items: GraphItem[]
  laneCount: number
  /** The row the keyboard is on, drawn with a ring. */
  cursor: string | null
  /** Rows to draw faded, lines included: the ones a filter or a check is not about. */
  isDimmed: (folder: string) => boolean
  onSelect: (folder: string) => void
  onUnfold: (run: MigrationRow[]) => void
}

const FADED = 0.18

/** The git-log-style lanes, rebuilt from each snapshot's prevIds. One line per item of the list. */
export const GraphLanes = ({ items, laneCount, cursor, isDimmed, onSelect, onUnfold }: Props) => {
  const width = graphWidth(laneCount)
  const height = items.length * ROW_HEIGHT

  const edges = items.flatMap((item, index) => {
    const top = index * ROW_HEIGHT
    const mid = top + ROW_HEIGHT / 2
    const bottom = top + ROW_HEIGHT

    if (item.kind === 'fold') {
      const [first] = item.rows
      const key = first?.folder ?? String(index)
      return [
        ...item.passThrough.map((lane) => ({
          key: `${key}-through-${lane}`,
          lane,
          faded: false,
          dashed: false,
          d: `M${laneX(lane)},${top}V${bottom}`,
        })),
        // The folded run itself: the same lane, dashed, since rows are missing from it.
        {
          key: `${key}-fold`,
          lane: item.lane,
          faded: false,
          dashed: true,
          d: `M${laneX(item.lane)},${top}V${bottom}`,
        },
      ]
    }

    const { row } = item
    const faded = isDimmed(row.folder)
    return [
      ...row.passThrough.map((lane) => ({
        key: `${row.folder}-through-${lane}`,
        lane,
        faded: false,
        dashed: false,
        d: `M${laneX(lane)},${top}V${bottom}`,
      })),
      ...row.incoming.map((lane) => ({
        key: `${row.folder}-in-${lane}`,
        lane,
        faded,
        dashed: false,
        d:
          lane === row.lane
            ? `M${laneX(lane)},${top}V${mid}`
            : laneCurve(lane, row.lane, top, mid, mid),
      })),
      ...row.outgoing.map((lane) => ({
        key: `${row.folder}-out-${lane}`,
        lane,
        faded,
        dashed: false,
        d:
          lane === row.lane
            ? `M${laneX(lane)},${mid}V${bottom}`
            : laneCurve(row.lane, lane, mid, bottom, mid),
      })),
    ]
  })

  return (
    <svg
      className="block flex-none"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      {edges.map((edge) => (
        <path
          key={edge.key}
          d={edge.d}
          fill="none"
          // The trunk reads as the main line because it is a little heavier than a branch.
          strokeWidth={edge.lane === 0 ? 2.4 : 1.7}
          strokeDasharray={edge.dashed ? '2 5' : undefined}
          strokeLinecap={edge.dashed ? 'round' : undefined}
          stroke={laneColor(edge.lane)}
          opacity={edge.faded ? FADED : 1}
        />
      ))}
      {items.map((item, index) => {
        const cy = index * ROW_HEIGHT + ROW_HEIGHT / 2
        if (item.kind === 'fold') {
          const [first] = item.rows
          if (!first) return null
          return (
            <rect
              key={`${first.folder}-fold`}
              className="cursor-pointer fill-bg"
              x={laneX(item.lane) - 7}
              y={cy - 7}
              width={14}
              height={14}
              rx={4}
              strokeWidth={1.5}
              stroke={laneColor(item.lane)}
              onClick={() => onUnfold(item.rows)}
            />
          )
        }
        const { row } = item
        return (
          <g key={row.folder} opacity={isDimmed(row.folder) ? FADED : 1}>
            {row.folder === cursor && (
              <circle
                cx={laneX(row.lane)}
                cy={cy}
                r={10}
                fill="none"
                strokeWidth={1.5}
                className="stroke-accent"
              />
            )}
            <circle
              className={cx(
                'cursor-pointer stroke-bg',
                row.isHead && 'stroke-text',
                row.phantom && 'fill-muted!',
              )}
              cx={laneX(row.lane)}
              cy={cy}
              r={row.isMerge ? 6 : 4.5}
              strokeWidth={2.5}
              fill={laneColor(row.lane)}
              onClick={() => onSelect(row.folder)}
            />
          </g>
        )
      })}
    </svg>
  )
}
