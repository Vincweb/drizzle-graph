import { useEffect, useState } from 'react'
import { cx } from '../cx'
import { useT } from '../i18n'

/** Copies a string, and says so for a moment: a click that changes nothing looks like a miss. */
export const CopyButton = ({
  text,
  label,
  className,
}: {
  /** What to copy, or how to work it out at the moment of the click. */
  text: string | (() => string)
  /** What the button says; `Copy` when nothing is given. */
  label?: string
  className?: string
}) => {
  const t = useT()
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), 1600)
    return () => clearTimeout(timer)
  }, [state])

  return (
    <button
      type="button"
      className={cx(
        'flex-none cursor-pointer rounded-md border border-line bg-bg px-2 py-0.5 text-[11px] text-muted',
        'hover:border-accent hover:text-accent',
        className,
      )}
      onClick={(event) => {
        event.stopPropagation()
        // Refused outside a secure context, and on a page that lost focus: say so rather than
        // leave the clipboard holding something else.
        navigator.clipboard.writeText(typeof text === 'function' ? text() : text).then(
          () => setState('copied'),
          () => setState('failed'),
        )
      }}
    >
      {state === 'copied' ? t.copied : state === 'failed' ? t.copyFailed : (label ?? t.copy)}
    </button>
  )
}
