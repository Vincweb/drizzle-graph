import type { ReactNode } from 'react'
import { cx } from '../../cx'
import { useT } from '../../i18n'
import { CopyButton } from '../CopyButton'
import { Rich } from '../Rich'
import { SHORTCUTS } from '../shortcuts'
import { CHECK_OUTPUT, LOG_OUTPUT } from './sample'
import { Terminal } from './Terminal'

const CODE = 'rounded bg-code-bg px-[3px] py-px font-mono text-[0.92em] whitespace-nowrap text-text'
const Text = ({ text }: { text: string }) => <Rich text={text} code={CODE} />

const SECTION_TITLE = 'm-0 text-xl font-semibold tracking-tight'

/** One of the two situations, with the dot the graph would draw it as. */
const Catch = ({ dot, title, text }: { dot: string; title: string; text: string }) => (
  <article className="rounded-xl border border-line bg-panel p-5">
    <h3 className="m-0 flex items-center gap-2 text-sm font-semibold">
      <span className={cx('size-2 flex-none rounded-full', dot)} aria-hidden="true" />
      {title}
    </h3>
    <p className="mt-2 mb-0 leading-relaxed text-muted">
      <Text text={text} />
    </p>
  </article>
)

/** The two situations the README opens on: what no other tool in the chain prints. */
export const Catches = () => {
  const { catches } = useT().welcome
  return (
    <section className="border-t border-line py-10" aria-labelledby="catches-title">
      <h2 id="catches-title" className={SECTION_TITLE}>
        {catches.title}
      </h2>
      <p className="mt-2 mb-6 max-w-2xl text-sm leading-relaxed text-muted">
        <Text text={catches.intro} />
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <Catch dot="bg-[#f97316]" title={catches.forkTitle} text={catches.fork} />
        <Catch dot="bg-muted" title={catches.parentTitle} text={catches.parent} />
      </div>
    </section>
  )
}

/** One way in: its number and command, a title, what it does, and what it looks like. */
const Way = ({
  number,
  command,
  title,
  children,
  figure,
  beside = 'never',
}: {
  number: string
  command: string
  title: string
  children: ReactNode
  figure: ReactNode
  /**
   * From which width the figure sits beside the text instead of under it. Printed output is as
   * wide as the command made it, so it only moves beside once it fits there without scrolling.
   */
  beside?: 'lg' | 'xl' | 'never'
}) => (
  <section
    className={cx(
      'grid gap-6',
      beside === 'lg' && 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center',
      beside === 'xl' && 'xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:items-center',
    )}
  >
    <div className="max-w-2xl min-w-0">
      <p className="m-0 flex items-center gap-2.5 font-mono text-xs">
        <span className="text-accent">{number}</span>
        <span className="rounded-md border border-line bg-code-bg px-2 py-0.5 text-text">
          {command}
        </span>
      </p>
      <h3 className="mt-2.5 mb-0 text-lg font-semibold tracking-tight">{title}</h3>
      <div className="mt-2.5 grid gap-2.5 text-sm leading-relaxed text-muted">{children}</div>
    </div>
    <div className="min-w-0">{figure}</div>
  </section>
)

const CI_STEP = '- run: npx drizzle-graph check'

const Keys = () => {
  const t = useT()
  return (
    <div className="rounded-xl border border-line bg-panel p-5">
      <p className="mt-0 mb-3 text-xs font-medium text-muted">{t.welcome.ways.keyboard}</p>
      <ul className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-2.5 p-0 sm:grid-cols-3">
        {SHORTCUTS.map(([keys, what]) => (
          <li key={what} className="flex items-center gap-2">
            <kbd className="min-w-7 rounded-md border border-line bg-code-bg px-1.5 py-0.5 text-center font-mono text-[11px] text-text">
              {keys}
            </kbd>
            <span className="text-muted">{t.shortcuts[what]}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 mb-0 border-t border-line pt-3 text-xs leading-relaxed text-muted">
        {t.welcome.ways.keyboardNote}
      </p>
    </div>
  )
}

const Paragraphs = ({ texts }: { texts: string[] }) =>
  texts.map((text) => (
    <p key={text} className="m-0">
      <Text text={text} />
    </p>
  ))

/** The three commands, each with what it looks like: what they print is quoted, in English. */
export const Ways = () => {
  const { ways } = useT().welcome
  return (
    <section className="border-t border-line py-10" aria-labelledby="ways-title">
      <h2 id="ways-title" className={SECTION_TITLE}>
        {ways.title}
      </h2>
      <div className="mt-8 grid gap-12">
        <Way
          number="01"
          command="drizzle-graph"
          title={ways.pageTitle}
          figure={<Keys />}
          beside="lg"
        >
          <Paragraphs texts={ways.page} />
        </Way>

        <Way
          number="02"
          command="drizzle-graph check"
          title={ways.checkTitle}
          figure={<Terminal command="drizzle-graph check" output={CHECK_OUTPUT} />}
          beside="xl"
        >
          <Paragraphs texts={ways.check} />
          <p className="m-0 flex flex-wrap items-center gap-2">
            <code className="rounded-md border border-line bg-code-bg px-2 py-1 font-mono text-xs text-text">
              {CI_STEP}
            </code>
            <CopyButton text={CI_STEP} label={ways.copyStep} />
          </p>
        </Way>

        <Way
          number="03"
          command="drizzle-graph log"
          title={ways.logTitle}
          figure={<Terminal command="drizzle-graph log" output={LOG_OUTPUT} />}
        >
          <Paragraphs texts={ways.log} />
        </Way>
      </div>
    </section>
  )
}

/** What it does not do, which is most of why it can be run on any checkout. */
export const Promises = () => (
  <ul className="m-0 flex list-none flex-wrap justify-center gap-x-6 gap-y-2 border-t border-line px-0 py-7 text-muted">
    {useT().welcome.promises.map((promise) => (
      <li key={promise} className="flex items-center gap-2">
        <span className="size-1.5 flex-none rounded-full bg-[#10b981]" aria-hidden="true" />
        {promise}
      </li>
    ))}
  </ul>
)
