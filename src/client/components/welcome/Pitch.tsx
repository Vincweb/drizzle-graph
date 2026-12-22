import type { ReactNode } from 'react'
import { cx } from '../../cx'
import { CopyButton } from '../CopyButton'
import { SHORTCUTS } from '../shortcuts'
import { CHECK_OUTPUT, LOG_OUTPUT } from './sample'
import { Terminal } from './Terminal'

const CODE = 'rounded bg-code-bg px-[3px] py-px font-mono text-[0.92em] whitespace-nowrap text-text'
const Code = ({ children }: { children: ReactNode }) => <code className={CODE}>{children}</code>

const SECTION_TITLE = 'm-0 text-xl font-semibold tracking-tight'

/** The two situations the README opens on: what no other tool in the chain prints. */
export const Catches = () => (
  <section className="border-t border-line py-10" aria-labelledby="catches-title">
    <h2 id="catches-title" className={SECTION_TITLE}>
      Two things nothing else shows you
    </h2>
    <p className="mt-2 mb-6 max-w-2xl text-sm leading-relaxed text-muted">
      Drizzle Kit v1 keeps migrations as a graph: each <Code>snapshot.json</Code> names its parents
      in <Code>prevIds</Code>, so two branches can add migrations side by side. Nothing in the
      toolchain prints that graph.
    </p>
    <div className="grid gap-3 md:grid-cols-2">
      <article className="rounded-xl border border-line bg-panel p-5">
        <h3 className="m-0 flex items-center gap-2 text-sm font-semibold">
          <span className="size-2 flex-none rounded-full bg-[#f97316]" aria-hidden="true" />A fork
          that stays green
        </h3>
        <p className="mt-2 mb-0 leading-relaxed text-muted">
          <Code>drizzle-kit check</Code> exits 0 on several open heads as long as they commute. So a
          branch merges, leaves the target forked, and nothing says so. On some setups the next
          branch pays for it: <Code>check</Code> fails there, on objects it never touched.
        </p>
      </article>
      <article className="rounded-xl border border-line bg-panel p-5">
        <h3 className="m-0 flex items-center gap-2 text-sm font-semibold">
          <span className="size-2 flex-none rounded-full bg-muted" aria-hidden="true" />A parent
          that does not exist
        </h3>
        <p className="mt-2 mb-0 leading-relaxed text-muted">
          A <Code>prevIds</Code> entry no folder declares survives every check outside postgres.
          Here it is a greyed-out node in the graph and a warning from the guard, instead of an edge
          nobody sees is missing.
        </p>
      </article>
    </div>
  </section>
)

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

const Keys = () => (
  <div className="rounded-xl border border-line bg-panel p-5">
    <p className="mt-0 mb-3 text-xs font-medium text-muted">The keyboard, on a graph</p>
    <ul className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-2.5 p-0 sm:grid-cols-3">
      {SHORTCUTS.map(([keys, what]) => (
        <li key={what} className="flex items-center gap-2">
          <kbd className="min-w-7 rounded-md border border-line bg-code-bg px-1.5 py-0.5 text-center font-mono text-[11px] text-text">
            {keys}
          </kbd>
          <span className="text-muted">{what}</span>
        </li>
      ))}
    </ul>
    <p className="mt-4 mb-0 border-t border-line pt-3 text-xs leading-relaxed text-muted">
      The open migration and the filter live in the URL, so a link to one migration opens on it.
    </p>
  </div>
)

/** The three commands, each with what it looks like. */
export const Ways = () => (
  <section className="border-t border-line py-10" aria-labelledby="ways-title">
    <h2 id="ways-title" className={SECTION_TITLE}>
      Three ways in
    </h2>
    <div className="mt-8 grid gap-12">
      <Way
        number="01"
        command="drizzle-graph"
        title="The graph, as a page"
        figure={<Keys />}
        beside="lg"
      >
        <p className="m-0">
          Lanes rebuilt from <Code>prevIds</Code>, the way <Code>git log --graph</Code> draws
          commits. The trunk keeps the left lane; heads, forks and merges are tagged; every row sums
          up its SQL, <Code>+2 tables</Code>, <Code>−1 index</Code>, <Code>1 data stmt</Code>.
        </p>
        <p className="m-0">
          Open a migration for its parents and children, the commit that added it and the whole{' '}
          <Code>migration.sql</Code>. The page follows the folder: a migration you generate shows up
          on its own.
        </p>
      </Way>

      <Way
        number="02"
        command="drizzle-graph check"
        title="A guard for pull requests"
        figure={<Terminal command="drizzle-graph check" output={CHECK_OUTPUT} />}
        beside="xl"
      >
        <p className="m-0">
          Exits 1 when the graph has more than one head, draws where the branches parted, and prints
          the command that joins them.
        </p>
        <p className="m-0">
          Exits 2 when it could not look: no folder, no migration, a snapshot it cannot read, an
          option it does not know. A green job means a graph that was checked.
        </p>
        <p className="m-0 flex flex-wrap items-center gap-2">
          <code className="rounded-md border border-line bg-code-bg px-2 py-1 font-mono text-xs text-text">
            {CI_STEP}
          </code>
          <CopyButton text={CI_STEP} label="Copy the CI step" />
        </p>
      </Way>

      <Way
        number="03"
        command="drizzle-graph log"
        title="The same graph, in the terminal"
        figure={<Terminal command="drizzle-graph log" output={LOG_OUTPUT} />}
      >
        <p className="m-0">
          Newest first, with what each migration does and who committed it. Long linear runs fold on
          a large graph, <Code>--all</Code> prints every migration, and <Code>--json</Code> hands
          the graph to a script.
        </p>
      </Way>
    </div>
  </section>
)

const PROMISES = [
  'No runtime dependency',
  'Your Drizzle config is read as text, never executed',
  'No database, no .env',
  'Served on 127.0.0.1 unless you say otherwise',
  'drizzle-kit only runs when you ask',
]

/** What it does not do, which is most of why it can be run on any checkout. */
export const Promises = () => (
  <ul className="m-0 flex list-none flex-wrap justify-center gap-x-6 gap-y-2 border-t border-line px-0 py-7 text-muted">
    {PROMISES.map((promise) => (
      <li key={promise} className="flex items-center gap-2">
        <span className="size-1.5 flex-none rounded-full bg-[#10b981]" aria-hidden="true" />
        {promise}
      </li>
    ))}
  </ul>
)
