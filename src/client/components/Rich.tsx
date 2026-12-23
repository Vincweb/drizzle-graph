import { Fragment, type ReactNode } from 'react'

/** `code`, **bold**, and {slot} for what the page puts in the sentence. */
const MARKS = /(`[^`]+`|\*\*.+?\*\*|\{\w+\})/

/**
 * A sentence of the dictionary with its few marks drawn. The text stays one string per language,
 * so a translation can move a command or a link to where its own grammar wants it.
 */
export const Rich = ({
  text,
  code = 'font-mono',
  bold = 'font-semibold',
  slots = {},
}: {
  text: string
  /** The classes a `code` span gets where this sentence sits. */
  code?: string
  /** The same for what is **bold**. */
  bold?: string
  slots?: Record<string, ReactNode>
}) =>
  text.split(MARKS).map((part, index) => {
    if (part.startsWith('`'))
      return (
        <code key={index} className={code}>
          {part.slice(1, -1)}
        </code>
      )
    if (part.startsWith('**'))
      return (
        <b key={index} className={bold}>
          <Rich text={part.slice(2, -2)} code={code} slots={slots} />
        </b>
      )
    if (/^\{\w+\}$/.test(part)) return <Fragment key={index}>{slots[part.slice(1, -1)]}</Fragment>
    return part
  })
