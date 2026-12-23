<div align="center">

<img src="docs/media/banner.png" alt="Drizzle Graph" width="480">

# drizzle-graph

**Browse and guard a Drizzle migration graph.**

A git-log-style view of the Drizzle Kit v1 migration DAG, and a CI guard that fails
a pull request before it can leave your target branch forked.

[![npm](https://img.shields.io/npm/v/drizzle-graph?style=flat-square&label=npm&labelColor=08090b&color=3b82f6)](https://www.npmjs.com/package/drizzle-graph)
[![release](https://img.shields.io/github/v/release/Vincweb/drizzle-graph?style=flat-square&label=release&labelColor=08090b&color=3b82f6)](https://github.com/Vincweb/drizzle-graph/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/Vincweb/drizzle-graph/ci.yml?branch=main&style=flat-square&label=CI&labelColor=08090b&color=3b82f6)](https://github.com/Vincweb/drizzle-graph/actions/workflows/ci.yml)
[![node](https://img.shields.io/badge/node-%E2%89%A5%2020-3b82f6?style=flat-square&labelColor=08090b)](package.json)
[![runtime dependencies](https://img.shields.io/badge/runtime%20deps-0-3b82f6?style=flat-square&labelColor=08090b)](package.json)
[![license](https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square&labelColor=08090b)](LICENSE)

</div>

<br>

<div align="center">
<img src="docs/media/screenshot-graph.png" alt="The migration graph: the trunk on the left lane, two open heads named in one strip with the command that collapses them, fork points and a merge tagged, one row per migration with its SQL summary, the objects it touches, and the commit that added it" width="960">
</div>

<br>

```sh
drizzle-graph          # browse it — opens in your browser
drizzle-graph check    # fail CI when the graph has more than one head
drizzle-graph log      # print it in the terminal
```

## Why

Drizzle Kit v1 stores migration history as a DAG: each `snapshot.json` pins its parents in
`prevIds`, so two branches can add migrations independently and `drizzle-kit check` only complains
when they don't commute. Nothing in the toolchain prints that graph, which makes two situations
invisible until they hurt:

- **The graph is forked.** `drizzle-kit check` exits 0 on several open heads as long as they
  commute, so a branch can merge, leave the target forked, and say nothing. On postgres it adds at
  most a warning, and only when the schema differs from the heads' combined state. Before
  drizzle-kit 1.0.0-rc.5, and still on the other dialects, the next branch then absorbs the same
  fork independently, and _that_ is when `check` fails — reporting conflicts on objects neither
  branch ever touched.
- **A parent doesn't exist.** A `prevIds` entry no folder declares survives every check on the
  dialects other than postgres. On postgres, drizzle-kit 1.0.0-rc.5 onwards stops on it.

drizzle-graph reads migrations folders from any Drizzle Kit v1 release, up to 1.0.0-rc.6: only
`id` and `prevIds` are read from a snapshot, whether it holds the full schema or, on postgres since
1.0.0-rc.5, only the change it makes.

## Install

```sh
npm i -D drizzle-graph
pnpm add -D drizzle-graph
```

Or run it without installing anything:

```sh
npx drizzle-graph
```

Every [release](https://github.com/Vincweb/drizzle-graph/releases) also carries the built tarball,
if you would rather not go through a registry:

```sh
npm i -D https://github.com/Vincweb/drizzle-graph/releases/download/v0.4.0/drizzle-graph-0.4.0.tgz
```

Requires Node 20+. Works with any Drizzle Kit v1 migrations folder (one directory per migration,
each holding `migration.sql` and `snapshot.json`).

## Browse

```sh
drizzle-graph                       # the folder your drizzle.config declares, or ./drizzle
drizzle-graph packages/db/drizzle   # anywhere else (--dir packages/db/drizzle works too)
drizzle-graph --port 5000
drizzle-graph --no-open             # print the URL, open nothing
```

With no folder named, it is the `out` of the `drizzle.config.*` in the working directory, then
`./drizzle`; when neither is there, the page opens on the welcome page and its folder picker.

The page **opens in your default browser** as soon as the server is up, and the URL is printed
all the same. Nothing opens under `CI`, nor with `--no-open`. Without `--port`, a busy `4600` is no
reason to stop: a second drizzle-graph — on another checkout, say — takes the next free port and
says which.

**`/` is the welcome page.** It says what the tool is for, and the tool draws it: an example graph
through the same lanes as the real one, the two situations it exists to catch, and its three
commands with what each one prints. Nothing on it comes from anywhere but the server you started.

<div align="center">
<img src="docs/media/screenshot-welcome.png" alt="The welcome page: what the tool is for, the folder picker with the folders found and a path field, and an example graph with two open heads drawn through the real lanes" width="960">
</div>

**The folder picker comes first on it**, holding what it found under the working directory: the
folders a `drizzle.config.*` declares as its `out`, and the ones that simply look like a migrations
folder — each with how many migrations it holds, where it came from, and a flag when it has more
than one open head. Pick one and its graph opens at **`/graph?dir=packages/db/drizzle`**; the name
and the path in the header take you back to the welcome page, without restarting anything. Started
on a folder it can find, `drizzle-graph` still opens that folder's graph directly.

The folder is in the URL, not in the server, so a graph can be reloaded, bookmarked, opened in a
second tab beside another folder, or sent to someone with the same checkout — and ⌘-click on a
candidate opens it in a tab of its own. Starting with `--dir` opens that link directly.

There is also a path field, and it **completes as you type**, one directory at a time, the way a
shell does: what you typed before the last slash is listed, what follows filters it, `Tab` takes
the only match, and a folder holding migrations offers to open straight away. Clicking the field —
or the **Browse** button beside it — opens the same list without typing anything. A browser never hands
absolute paths to a page, so the listing comes from the server — directory names only.

A Drizzle config is **read as text** to find its `out` — never imported, never executed, so nothing
in your `.env` is read and no database is contacted. `node_modules` is never searched.

The page gives you, per migration:

- **git-log-style lanes** rebuilt from `prevIds` — merges drawn as merges, open heads flagged,
  fork points tagged, a `prevIds` entry with no folder drawn as a greyed-out phantom node rather
  than a dropped edge. **The trunk keeps the left lane**: the longest chain from a head down to the
  first migration, so the main line does not change place and colour with the name of the newest
  folder
- **a summary of the SQL** — `+2 tables`, `+12 cols`, `−1 index`, `2 matviews`, `1 data stmt`,
  `1 DO block` — from a statement splitter that respects `$$` blocks, quotes and comments
- **the objects touched**, the migration timestamp, and the commit, author and PR that added the
  folder (from a single `git log`)
- **a side panel** with its parents and children — each a button that opens it — its objects, and
  the full `migration.sql`, coloured, with a copy button

<div align="center">
<img src="docs/media/screenshot-migration.png" alt="One migration selected: its parent and child as buttons, its snapshot id, statement summary, objects, commit and PR, and the coloured migration.sql in the side panel" width="960">
</div>

**One strip says what is wrong with the folder**, when something is: the open heads, each a button
that goes to its row, the command that collapses them with a copy button, and under `Details` the
command for when drizzle-kit refuses and the warnings — a parent no folder declares, a snapshot
without its `migration.sql`, a folder that sorts before its parent.

**The page follows the folder.** The server watches it, so a migration you generate shows up on its
own, and so does a commit or a checkout. Where the folder cannot be watched the button reads
`Rescan` and does it on a click. Nothing is cached either way: no restart, no build step, no
generated file to clean up.

**The keyboard works**, and the keys are listed under the list:

| Key              | What it does                                     |
| ---------------- | ------------------------------------------------ |
| `↑` `↓`, `j` `k` | move through the migrations                      |
| `↵`              | open the migration, or a folded run              |
| `/`              | filter — `↵` in the field goes to the next match |
| `h`              | go to the next open head                         |
| `c`              | run the check                                    |
| `esc`            | close the panel, then clear the filter           |

The filter says how many migrations it matches and dims the others, lanes included. The open
migration and the filter are in the URL (`&m=`, `&q=`), so a link to one migration opens on it.

**A long history folds.** Past a couple of dozen migrations, a run of linear ones — one parent, one
child, nothing branching — becomes a single line, so the forks and merges fit on a screen together.
Click the line to open it; whatever you are looking at, searching for or warned about never folds.

**It works on a narrow window too.** A row is one lane tall, so it cannot wrap: it drops columns
instead — the objects and the author go first, then the links and the badges, leaving the name and
the date. A migration you open takes the whole screen rather than half of it, and the filter moves
behind a magnifier that opens a field of its own — closing it clears the filter, so no row stays
dimmed by a field you can no longer see.

**It is lit and worded your way.** The page follows the system's light or dark theme, and speaks
French to a browser set to French, English to any other. Two switches, at the top of the welcome
page and at the foot of a graph, choose otherwise: system, light or dark, `EN` or `FR`. The browser
remembers both, and the other tabs follow. The terminal speaks English only, and what a command
prints is quoted as it is.

### The check panel

The **Run drizzle-kit check** button runs the real `drizzle-kit check --output json` and reads its
report. The panel answers two questions one under the other — is the graph forked, which this page
reads from the folder, and do its branches agree, which only drizzle-kit can tell — because a green
check on a forked graph is exactly the case to catch. Every migration drizzle-kit names is a link
to its row, and those rows stay lit in the graph while the rest steps back.

It runs the `drizzle-kit` installed nearest the folder and says which: the command, its version,
where it ran, how long it took, the exit code. **With none installed, nothing runs**: the panel
says so and offers a button that downloads drizzle-kit through `npx` — only on that click.

On a conflict, it tells you which kind you have:

- **the same statement on both branches** — two branches merged the same fork independently, so
  nothing actually has to run: an empty merge migration collapses the graph
  (`drizzle-kit generate --custom --name merge_migration_heads --ignore-conflicts`)
- **different statements on the same object** — the branches genuinely disagree, and the merge
  needs real SQL

That distinction is the whole reason this panel exists: `check` gives you the same wall of text
either way.

On postgres, drizzle-kit 1.0.0-rc.5 onwards compares what each migration wrote rather than the
statements, so the first case no longer comes up, and it rejects `--ignore-conflicts`. The panel
then lists the folders `drizzle-kit generate --fix-conflicts` would delete, and warns when one holds
hand-written SQL. A passing check shows drizzle-kit's warnings, and a broken folder — a snapshot in
an older format, a missing parent, a folder that sorts before its parent — gets its fix in a
sentence rather than an exit code.

## Guard

```sh
drizzle-graph check
```

Exits 1 when the graph has more than one head, so a pull request cannot leave the target branch
forked. It draws the fork — the open heads down to the migration they parted at — then the two
commands to run:

```
✗ packages/db/drizzle has 2 open heads

  ●    20260213120000_add_users_avatar  head · new on this branch
  │ ●  20260212094500_add_orders_notes  head · already on origin/main
  ├─╯
  ●    20260210150000_add_invoices  fork point

  This branch adds 1 head beside the one already on origin/main.
  Merging this leaves the target branch forked, and drizzle-kit check stays green on a
  fork as long as its branches commute.

  Collapse them    drizzle-kit generate --custom --name merge_migration_heads
                   an empty migration whose prevIds are every open head
  If it refuses    drizzle-kit generate --fix-conflicts
                   the branches conflict: this deletes their migrations and generates one
                   from the schema — only when no shared database ran them
```

The first is an empty migration whose `prevIds` are every head, which drizzle-kit only writes while
the heads commute. When they conflict, it is `--fix-conflicts` on postgres, and `--ignore-conflicts`
with real SQL on the other dialects.

**A guard that says "all good" has to have looked**, so the exit code tells a verdict from the lack
of one:

| Exit | Meaning                                             |
| ---- | --------------------------------------------------- |
| `0`  | one head                                            |
| `1`  | more than one head — or a warning, under `--strict` |
| `2`  | nothing could be checked                            |

Exit 2 covers a folder that is not there, one holding no migration, a snapshot that cannot be read,
a cycle, two folders under one id, and an option it does not know.

- **No folder, or an empty one, is not a pass.** `--allow-empty` is for a project before its first
  migration.
- **An option it does not know stops it**, with the one that was probably meant. `--chek` does not
  quietly start a server in your CI job.
- **A broken folder is named in a sentence**: a snapshot git left conflict markers in, one that is
  not JSON, a cycle, two folders declaring the same snapshot id.
- **Warnings do not fail it** unless you pass `--strict`: a `prevIds` entry no folder declares
  (usually pre-existing), a snapshot without its `migration.sql`, a folder that sorts before its
  parent — which a migrator going by folder name would run first.

`--base <ref>` tells the heads already on a git ref from the ones the branch adds, as in the
drawing above. It only labels: the verdict is the same with or without it, and a ref git cannot
read — a shallow checkout — is a warning, not a failure.

```yaml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0 # only for --base: the target branch has to be there to be read
- run: npx drizzle-graph check packages/db/drizzle --base origin/${{ github.base_ref }}
```

Under GitHub Actions the guard also prints `::error` and `::warning` annotations, each pinned to
the `snapshot.json` it is about, so the verdict shows on the pull request's files. `--json` prints
it as one JSON document on stdout instead — `status`, `exitCode`, `heads`, `forkPoint`, `warnings`,
`error`, `commands` — for a script to read.

It reads only the filesystem and `git` — no database connection, and no `.env`: even a
`drizzle.config.ts` is only ever read as text. `--check` and `-c` are the same command, kept for
the scripts that already use them.

## In the terminal

```sh
drizzle-graph log
```

The graph, `git log --graph` style, newest first, with the summary of each migration and who
committed it:

```
●    20260213120000_add_users_avatar  head  +2 cols
│ ●  20260212094500_add_orders_notes  head  +1 col · Tomás Ibarra
├─╯
●    20260210150000_add_invoices  fork point  +1 table +1 constraint · Mara Lindqvist
●    20260206113000_merge_migration_heads  merge  Mara Lindqvist
├─╮
● │  20260205091000_backfill_slugs  1 data stmt 1 alter · Priya Raman
│ ●  20260204160000_add_users_phone  +1 col · Tomás Ibarra
● │  20260203101500_add_products_slug  +1 col +1 index · Priya Raman
├─╯
●    20260128100019_add_payments  fork  +1 table · Tomás Ibarra
┆    20 linear migrations, shown with --all
●    20260105093000_init  +2 tables · Mara Lindqvist

packages/db/drizzle · 29 migrations · 2 open heads · 1 merge
```

It is a view, not a guard: it exits 0 on a fork, and 2 only when there is no graph to print. Long
linear runs fold on a large graph; `--all` prints every migration. `--base <ref>` labels the heads
as it does for `check`, and `--json` prints the whole graph as JSON. Colour is used on a terminal
only — never in a pipe, and never under `NO_COLOR`.

## Options

```
drizzle-graph [folder] [options]          serve the page and open it
drizzle-graph check [folder] [options]    the guard
drizzle-graph log [folder] [options]      the graph in the terminal
```

| Option             | With           | What it does                                                    |
| ------------------ | -------------- | --------------------------------------------------------------- |
| `-d, --dir <path>` | all            | migrations folder — the same as naming it on its own            |
| `-p, --port <n>`   | serving        | port to serve on; left out, the next free one from `4600`       |
| `--host <host>`    | serving        | host to bind (default `127.0.0.1`)                              |
| `--no-open`        | serving        | print the URL without opening a browser                         |
| `--allow-empty`    | `check`        | pass on a folder that holds no migration yet                    |
| `--strict`         | `check`        | fail on warnings too                                            |
| `--base <ref>`     | `check`, `log` | tell the heads already on a git ref from the ones a branch adds |
| `--json`           | `check`, `log` | one JSON document on stdout instead of text                     |
| `--all`            | `log`          | every migration on a line of its own                            |
| `-c, --check`      |                | the same as the `check` command                                 |
| `-h, --help`       |                | show the usage                                                  |
| `-v, --version`    |                | show the version                                                |

An option typed where it does nothing — `--strict` with `log`, `--json` when serving — is refused
like one that does not exist.

## API

The same scan is available programmatically:

```ts
import { createScanner, inspectMigrations, serveMigrationGraph } from 'drizzle-graph'

const { buildGraph, readMigrationSql, runDrizzleCheck } = createScanner({
  migrationsDir: 'packages/db/drizzle',
})

const { rows, heads, warnings, laneCount } = buildGraph()

// The guard's verdict, without printing it: status, code, heads, forkPoint, warnings.
const verdict = inspectMigrations({ migrationsDir: 'packages/db/drizzle', base: 'origin/main' })
```

`buildGraph()` returns one row per migration — `folder`, `id`, `parents`, `parentFolders`,
`children`, `createdAt`, `badges`, `tables`, `statementCount`, `hasSql`, `commit`, plus the lane
geometry (`lane`, `incoming`, `outgoing`, `passThrough`, `onTrunk`, `isMerge`, `isFork`, `isHead`)
— with the `warnings`, and the repository URL and path so links can be built. It does **not**
include the SQL; `readMigrationSql(folder)` reads one on demand and returns `null` for anything
outside the migrations folder. A folder that cannot be read as a graph throws a `GraphError`,
whose `kind` is `conflict-markers`, `unreadable`, `duplicate-id` or `cycle`.

`checkMigrationHeads(options)` is the guard as the CLI runs it — it prints, and returns the exit
code — and `logMigrationGraph(options)` is `drizzle-graph log`.

## HTTP routes

Served for the page, and usable directly:

| Route                             | What it returns                                              |
| --------------------------------- | ------------------------------------------------------------ |
| `GET /api/graph?dir=`             | the whole graph, without the SQL                             |
| `GET /api/migration?dir=&folder=` | one `migration.sql`                                          |
| `GET /api/check?dir=`             | `drizzle-kit check --output json`, on demand, and what ran   |
| `GET /api/events?dir=`            | a `text/event-stream` of `change` events, one per burst      |
| `GET /api/dirs`                   | the folder `--dir` named, and the candidates found around it |
| `GET /api/browse?path=`           | one directory listing, for the path field                    |

`dir` is resolved against the working directory the server was started in, and falls back to the
one `--dir` named. Every read names its own folder, so the server holds no "current" one.

## Notes

**No runtime dependency.** The server is `node:http`, and React, TanStack Query and Tailwind are
bundled into the page at build time — so installing this pulls in nothing else, and the page
fetches nothing from a CDN. `drizzle-kit` is only invoked when you ask for a check, resolved from
the nearest `node_modules/.bin`. Without one, nothing is downloaded behind your back: `npx` is
only used when you click the button that says so.

`?dir=` takes a path from a URL, so it only accepts a directory that exists and holds at least one
`snapshot.json`; `GET /api/browse` answers directory **names** and never their contents. A check
starts the `drizzle-kit` nearest the folder it names, so it is refused unless `Sec-Fetch-Site` says
it came from the page itself — another page in the same browser cannot read these answers, and
cannot pick what runs either. The event stream is refused the same way. The server binds to `127.0.0.1` unless you pass `--host`, and no response carries an
`Access-Control-Allow-Origin` header — which is what stops another page in the same browser from
reading either of them, and the reason none should ever gain one.

The page carries a favicon and a web manifest, so it keeps its name and icon in a tab and can be
installed as an app. There is no service worker: this is a local devtool, and it has nothing to
say when the server it reads from is not running.

Drizzle Kit v0 (a single `meta/_journal.json`) has no DAG to draw and is not supported.

## Development

```sh
pnpm install
pnpm dev --dir test/fixtures/two-heads
```

`pnpm dev` starts both halves: the API server on `127.0.0.1:4600` — the CLI, from source, with
whatever arguments you passed, restarted whenever a server file changes — and the Vite dev server
on `localhost:4601`, which serves the page and proxies `/api` to it. **Open the Vite URL**,
`http://localhost:4601`: that is the one that hot-reloads. Opening `4600` in dev hands you a link
to the same route there, rather than the last build.

| Command           | What it does                                                       |
| ----------------- | ------------------------------------------------------------------ |
| `pnpm dev`        | API server and Vite dev server, side by side                       |
| `pnpm dev:api`    | the API server alone, from source                                  |
| `pnpm dev:web`    | the Vite dev server alone                                          |
| `pnpm test`       | `node:test` over the fixtures in `test/fixtures/`                  |
| `pnpm lint`       | ESLint over the repository                                         |
| `pnpm type-check` | `tsc` over the repository                                          |
| `pnpm format`     | Prettier, in place                                                 |
| `pnpm build`      | `tsup` → `dist/` (CLI and API), `vite` → `dist/client/` (the page) |
| `pnpm check`      | lint, types, tests and build, in one go                            |

Built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4** and **TanStack Query**, all
bundled at build time. Contributors want the Node in [.nvmrc](.nvmrc) — Vite asks for 20.19+ or
22.12+, while the published package itself still runs on Node 20.

### Layout

```
src/cli.ts        the command line, then the guard, the log or the server
src/index.ts      the public API
src/shared/       the shapes the server sends and the client reads, and what both sides run:
                  folding linear runs, the SQL lexer, placing a check's paths in the graph
src/server/       args.ts     the options, strictly
                  scan.ts     the DAG, its lanes, the SQL summary, the git history
                  discover.ts the migrations folders found around the working directory
                  check.ts    the CI guard: verdict, report, annotations
                  log.ts      the graph in the terminal
                  terminal.ts drawing lanes as text, and when to colour them
                  server.ts   the /api routes, each reading the folder its request names
                  static.ts   the built client, served from dist/client
                  browser.ts  the URL to print, and the browser it is handed to
src/client/       the page: App.tsx, router.ts (/ and /graph), queries.ts, components/
                  i18n/       every sentence of the page, in en.ts and fr.ts
                  settings.ts the theme and the language: what is stored, and what it means
                  components/welcome/  what `/` shows: the picker, the example graph, the pitch
                  public/     favicon, icons and the web manifest
```

Five fixtures cover the shapes that matter: `single-head`, `two-heads`, `unresolved-parent`,
`drizzle-kit-rc6` (a folder drizzle-kit 1.0.0-rc.6 wrote) and `discover` (a config declaring an
`out`, a folder that merely looks like one, and a `node_modules` decoy). The broken ones — conflict
markers, a cycle, a duplicate id — are built in a temp folder by the tests that need them, and so
is the stand-in for drizzle-kit: the tests never run, or download, the real one.
CI runs the same on Node 22, plus `format:check`, then smoke-tests the built CLI against them;
releases are published to npm from a `v*` tag, with provenance.

A sentence added to the page goes in both `en.ts` and `fr.ts`: the types refuse one that is missing,
and a test checks that both languages carry the same slots.

Issues and pull requests are welcome. Changes worth mentioning go in [CHANGELOG.md](CHANGELOG.md).

## License

MIT © [Vincent Caudron](https://github.com/Vincweb)

A community project, not affiliated with or endorsed by the Drizzle Team. The Drizzle mark in the
banner comes from [drizzle-team/drizzle-orm](https://github.com/drizzle-team/drizzle-orm) and
belongs to them.
