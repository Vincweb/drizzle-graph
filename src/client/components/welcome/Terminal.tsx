import { cx } from '../../cx'
import { laneColor } from '../lanes'

/** The glyphs the CLI draws lanes with. Anything else on a line is text. */
const LANE_GLYPHS = /^[ ●○│├─╯╮┼┆]*/

/**
 * One printed line. The lane glyphs each get a cell of exactly one character: a font that lacks
 * `●` borrows it from another one, of another width, and the drawing would stop lining up.
 */
const Line = ({ text }: { text: string }) => {
  if (text.startsWith('$ '))
    return (
      <div>
        <span className="text-[#8b93a1] select-none">$ </span>
        <span className="font-semibold">{text.slice(2)}</span>
      </div>
    )
  if (text.startsWith('✗ '))
    return (
      <div>
        <span className="text-[#f87171]">✗</span>
        <span className="font-semibold">{text.slice(1)}</span>
      </div>
    )

  const drawn = LANE_GLYPHS.exec(text)?.[0] ?? ''
  const indent = drawn.length - drawn.trimStart().length
  // Only a line that holds a glyph is a drawing; an indented sentence is just a sentence.
  const lanes = drawn.trim() ? drawn : ''
  const rest = text.slice(lanes.length)
  // A summary line under the graph, and the notes under a command, read as secondary.
  const secondary = !lanes && (/ · \d+ migrations? · /.test(text) || /^ {8,}\S/.test(text))

  return (
    <div className={cx(secondary && 'text-[#8b93a1]')}>
      {[...lanes].map((glyph, column) => (
        <span
          // The column is the identity here: a printed line never reorders.
          key={column}
          className="inline-block w-[1ch] text-center"
          style={
            glyph === ' ' ? undefined : { color: laneColor(Math.floor((column - indent) / 2)) }
          }
        >
          {glyph}
        </span>
      ))}
      {rest || (lanes ? '' : ' ')}
    </div>
  )
}

/**
 * What a command printed, on the dark ground a terminal has in either theme. `command` is shown
 * as the line that was typed.
 */
export const Terminal = ({
  command,
  output,
  className,
}: {
  command: string
  output: string
  className?: string
}) => (
  <pre
    className={cx(
      'm-0 overflow-x-auto rounded-xl border border-[#262b33] bg-[#0e1013] p-4',
      'font-mono text-[11px] leading-[1.5] text-[#e6e8ec]',
      className,
    )}
  >
    <Line text={`$ ${command}`} />
    {output.split('\n').map((line, index) => (
      // Same here: the output is a constant, printed in order.
      <Line key={index} text={line} />
    ))}
  </pre>
)
