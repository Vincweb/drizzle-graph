import type { GraphItem } from '../shared/fold'
import type { MigrationRow } from '../shared/types'

type Env = Record<string, string | undefined>

/**
 * Whether to colour what goes to a stream: `NO_COLOR` and `FORCE_COLOR` as their conventions say,
 * otherwise only when a person is reading it — a terminal, not a pipe or a CI log.
 */
export const wantsColor = (
  stream: { isTTY?: boolean } = process.stdout,
  env: Env = process.env,
) => {
  if (env.NO_COLOR) return false
  if (env.FORCE_COLOR !== undefined) return env.FORCE_COLOR !== '0'
  return stream.isTTY === true && env.TERM !== 'dumb'
}

const LANE_CODES = [34, 33, 32, 35, 31, 36]

/** The few styles the terminal output uses, as plain escape codes — or as nothing at all. */
export const painter = (enabled: boolean) => {
  const wrap = (code: number) => (text: string) =>
    enabled && text ? `\u001b[${code}m${text}\u001b[0m` : text
  return {
    bold: wrap(1),
    dim: wrap(2),
    red: wrap(31),
    green: wrap(32),
    yellow: wrap(33),
    cyan: wrap(36),
    /** The colour of a lane, the same from one row to the next. */
    lane: (lane: number) => wrap(LANE_CODES[lane % LANE_CODES.length] ?? 34),
  }
}

export type Paint = ReturnType<typeof painter>

type Joint = { up?: boolean; down?: boolean; left?: boolean; right?: boolean }

/** The box-drawing character that connects exactly these sides. */
const glyph = ({ up, down, left, right }: Joint) => {
  const key = `${up ? 'u' : ''}${down ? 'd' : ''}${left ? 'l' : ''}${right ? 'r' : ''}`
  const glyphs: Record<string, string> = {
    '': ' ',
    u: '│',
    d: '│',
    ud: '│',
    l: '─',
    r: '─',
    lr: '─',
    ur: '╰',
    ul: '╯',
    dr: '╭',
    dl: '╮',
    udr: '├',
    udl: '┤',
    ulr: '┴',
    dlr: '┬',
    udlr: '┼',
  }
  return glyphs[key] ?? ' '
}

/**
 * The line between a node and the lanes it connects to: above it when lanes run into it, below
 * when it sends edges to other lanes. `open` is the side of the node's own lane that keeps going.
 */
const connector = (
  row: MigrationRow,
  others: number[],
  side: 'above' | 'below',
  width: number,
  paint: Paint,
) => {
  const own = side === 'above' ? row.incoming.includes(row.lane) : row.outgoing.includes(row.lane)
  const from = Math.min(row.lane, ...others)
  const to = Math.max(row.lane, ...others)
  let line = ''

  for (let lane = 0; lane < width; lane++) {
    const through = row.passThrough.includes(lane)
    const within = lane >= from && lane <= to
    const joint: Joint = { left: within && lane > from, right: within && lane < to }

    if (lane === row.lane) {
      // The node is on the other side of this line from the lanes that keep going.
      joint.up = side === 'below' || own
      joint.down = side === 'above' || own
    } else if (others.includes(lane)) {
      // A lane that ends at the node, or starts from it — unless it was there already.
      joint.up = side === 'above' || through
      joint.down = side === 'below' || through
    } else if (through) {
      joint.up = true
      joint.down = true
    }

    const colour = others.includes(lane) || lane === row.lane || through ? lane : row.lane
    const drawn = glyph(joint)
    line += drawn === ' ' ? drawn : paint.lane(colour)(drawn)
    if (lane < width - 1) line += lane >= from && lane < to ? paint.lane(row.lane)('─') : ' '
  }
  return line.trimEnd()
}

/** One row of lanes: `mark` on the lane given, a bar on each lane passing by. */
const laneCells = (
  lane: number,
  passThrough: number[],
  mark: string,
  width: number,
  paint: Paint,
) => {
  let line = ''
  for (let index = 0; index < width; index++) {
    if (index === lane) line += paint.lane(index)(mark)
    else line += passThrough.includes(index) ? paint.lane(index)('│') : ' '
    if (index < width - 1) line += ' '
  }
  return line
}

/**
 * The graph as lines of text, `git log --graph` style: one line per migration, plus a connector
 * line wherever lanes part or meet. `label` writes what follows the lanes on each line.
 */
export const renderGraph = (
  items: GraphItem[],
  {
    laneCount,
    paint,
    label,
    foldLabel,
  }: {
    laneCount: number
    paint: Paint
    label: (row: MigrationRow) => string
    foldLabel: (rows: MigrationRow[]) => string
  },
) => {
  const lines: string[] = []
  for (const item of items) {
    if (item.kind === 'fold') {
      const cells = laneCells(item.lane, item.passThrough, '┆', laneCount, paint)
      lines.push(`${cells}  ${paint.dim(foldLabel(item.rows))}`)
      continue
    }
    const { row } = item
    const sources = row.incoming.filter((lane) => lane !== row.lane)
    const targets = row.outgoing.filter((lane) => lane !== row.lane)
    if (sources.length) lines.push(connector(row, sources, 'above', laneCount, paint))
    const mark = row.phantom ? '○' : '●'
    lines.push(`${laneCells(row.lane, row.passThrough, mark, laneCount, paint)}  ${label(row)}`)
    if (targets.length) lines.push(connector(row, targets, 'below', laneCount, paint))
  }
  return lines
}
