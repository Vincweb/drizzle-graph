import { WELCOME_PATH } from '../../shared/routes'
import { Link } from './Link'
import { LogoMark } from './Logo'
import { HeroGraph } from './welcome/HeroGraph'
import { Picker, type PickerProps } from './welcome/Picker'
import { Catches, Promises, Ways } from './welcome/Pitch'

const LINK = 'text-muted underline decoration-line hover:text-accent hover:decoration-accent'
const REPOSITORY = 'https://github.com/Vincweb/drizzle-graph'

/**
 * What `/` shows: what the tool is, drawn by the tool, with the folder picker beside it — then the
 * two things it exists to catch, its three commands, and what it leaves alone. The picker comes
 * first in the page, since choosing a folder is what someone coming back is here to do.
 */
export const Welcome = (props: PickerProps) => {
  const version = props.dirs?.version

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1120px] flex-col px-5 sm:px-8">
      <header className="flex items-center gap-2.5 py-5">
        <Link
          to={WELCOME_PATH}
          className="flex items-center gap-2.5 text-text no-underline"
          aria-label="drizzle-graph"
        >
          <LogoMark />
          <span className="text-[15px] font-semibold">drizzle-graph</span>
        </Link>
        <span className="ml-auto flex items-center gap-4 text-xs text-muted">
          {version && <span className="font-mono">v{version}</span>}
          <a className={LINK} href={REPOSITORY} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </span>
      </header>

      <main>
        <div className="grid items-start gap-x-12 gap-y-10 pt-4 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.04fr)] lg:pt-8">
          <div className="min-w-0">
            <p className="m-0 w-fit rounded-full border border-line bg-panel px-3 py-1 text-xs text-muted">
              For Drizzle Kit v1 migrations
            </p>
            <h1 className="mt-5 mb-0 text-[32px] leading-[1.12] font-semibold tracking-tight sm:text-[40px]">
              See your migration graph.{' '}
              <span className="block text-accent">Keep it from forking.</span>
            </h1>
            <p className="mt-4 mb-8 max-w-xl text-[15px] leading-relaxed text-muted">
              Two branches can each add a migration, and Drizzle Kit takes both as long as they
              commute. drizzle-graph draws what that leaves you with, like a{' '}
              <code className="font-mono">git log</code> of your schema, and fails the pull request
              that would leave your target branch with two heads.
            </p>
            <Picker {...props} />
          </div>
          <HeroGraph />
        </div>

        <Catches />
        <Ways />
        <Promises />
      </main>

      <footer className="mt-auto flex flex-col items-center gap-2 border-t border-line py-7 text-center text-xs text-muted">
        <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="font-mono">drizzle-graph{version ? ` v${version}` : ''}</span>
          <span aria-hidden="true">·</span>
          <a className={LINK} href={REPOSITORY} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <span aria-hidden="true">·</span>
          <a
            className={LINK}
            href={`${REPOSITORY}/blob/main/CHANGELOG.md`}
            target="_blank"
            rel="noreferrer"
          >
            Changelog
          </a>
          <span aria-hidden="true">·</span>
          <a
            className={LINK}
            href="https://orm.drizzle.team/docs/migrations"
            target="_blank"
            rel="noreferrer"
          >
            Drizzle migrations
          </a>
        </span>
        <p className="m-0 max-w-xl leading-relaxed">
          A community project, not affiliated with or endorsed by the Drizzle Team. The page is
          served from your machine and fetches nothing from anywhere else.
        </p>
      </footer>
    </div>
  )
}
