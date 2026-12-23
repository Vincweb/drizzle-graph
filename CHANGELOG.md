# Changelog

## 0.5.0

The page in light, dark or the system's theme, and in English or French.

- **The page has a light, a dark and a system theme.** It followed the system and nothing else. A
  switch now forces one or the other, set before the first paint so the page never flashes.
- **The page speaks French.** It starts in French in a browser set to French, in English
  in any other, and a switch changes it. The terminal, and what the page quotes from it, stay in
  English.
- Both switches are at the top of the welcome page and at the foot of a graph. The browser
  remembers them, and the tabs already open follow.
- The bar at the foot of a graph runs under the side panel, so opening a migration no longer
  squeezes it, and a narrow window has it too.
- When the server has stopped, the page says so instead of the browser's `Failed to fetch`.
- `buildGraph()` and `GET /api/graph` say a little more: each badge carries its `count`, and a
  warning about a parent names it in `parent`. A refused request carries a `kind`.

## 0.4.0

A guard that cannot pass without having looked, the graph in the terminal, and a page that is
easier to read.

**Before upgrading a CI job.** `--check` still works. A folder that is missing or holds no
migration now exits 2, and so does an option it does not know: 0.3.0 passed on an empty folder and
ignored the option. `--allow-empty` is for a project before its first migration. In the page, the
check no longer downloads drizzle-kit through `npx` on its own.

### The welcome page

- **`/` presents the tool, not just a list of folders.** A headline and what it is for, then an
  example graph drawn through the real lanes component, with the strip a forked graph gets and
  the verdict the guard prints for it.
- The folder picker is still the first thing on the page, beside that example: nothing about
  finding and opening a folder changed.
- Under it: the two situations nothing else in the toolchain shows (a fork that stays green, a
  parent no folder declares), then the three commands — the page with its keyboard, `check` and
  `log` with their real output, and a CI step to copy.
- The page fetches nothing from outside the server, and says who makes it: a community project,
  not affiliated with the Drizzle Team.

### Comfort

- **The page follows the folder.** The server watches it (`GET /api/events?dir=`, a stream of
  `change` events), so a generated migration, a commit or a checkout shows up without a click.
  The button reads `Watching the folder`; where watching is not possible it is `Rescan` again.
- Long linear runs fold into one line on a graph of more than two dozen migrations. Whatever is
  open, matched by the filter, named by a check or warned about never folds.
- The picker flags a folder with more than one open head, or with a snapshot it cannot read.
  Candidates carry `heads`.
- The header stays on one line on a narrow screen, and the mark sits on a dark chip, so it no
  longer disappears on the light theme.
- Ctrl-C ends open event streams instead of waiting on them.
- A row drops its columns by the width of the list, not of the window, so nothing is cut when the
  side panel takes half of it.

### A migration, and the check

- The panel of a migration shows its parents and children as buttons that open them, steps to the
  newer and the older one, copies a link to it, and lists its objects. The SQL is coloured and has
  a copy button. A merge with no SQL, an empty file and a missing `migration.sql` each say which
  they are.
- The check panel answers two questions together: is the graph forked, and do its branches agree.
  A green `drizzle-kit check` on a forked graph is said to be exactly that.
- A check says what ran: which `drizzle-kit`, its version, from where, how long, the exit code.
- **A check no longer downloads anything on its own.** With no drizzle-kit installed near the
  folder it used to run `npx -y drizzle-kit` silently; it now runs nothing, says so, and offers a
  button that names the download. `CheckPayload` carries `runner` and `needsNpx`.
- The migrations a check names are links to their rows, and stay lit in the graph while the rest
  steps back.

### The terminal

- `drizzle-graph check` draws the fork it found, from the open heads down to the migration they
  parted at, then the two commands to run: the one that collapses them and the one for when
  drizzle-kit refuses.
- `drizzle-graph check --base <ref>` says which heads are already on that git ref and which this
  branch adds. A ref git cannot read — a shallow checkout — is a warning, and never changes the
  verdict.
- `drizzle-graph log` prints the graph, `git log --graph` style, with the summary of each
  migration. Long linear runs fold into one line on a large graph; `--all` opens them.
- `--json` prints the verdict (`check`) or the graph (`log`) as one JSON document on stdout.
- Under GitHub Actions the guard also prints `::error` and `::warning` annotations, each pinned
  to the `snapshot.json` it is about.
- Colour only where a person reads it: a terminal, never a pipe, and never under `NO_COLOR`.
- An option that does nothing where it is typed — `--strict` with `log`, `--json` when serving —
  is refused like one that does not exist.
- `logMigrationGraph()` and `guardReport()` are exported.

### The graph

- The trunk keeps lane 0. It is the longest chain from a head down to a first migration, and it
  no longer changes lane and colour with the name of the newest folder: every other line is a
  branch off it or a merge into it. A branch drawn before the trunk has reached its parent keeps a
  lane of its own down to that parent, instead of running into whatever sat above it. Rows carry
  `onTrunk`.
- One status strip replaces the stack of banners. It names the open heads — click one to go to
  it — and copies the command that collapses them; `Details` opens the explanation, the command
  for when drizzle-kit refuses, and the warnings, each a link to its migration.
- The keyboard works: `↑` `↓` (or `j` `k`) move, `↵` opens, `/` filters, `h` goes to the next
  head, `c` runs the check, `esc` closes. The keys are listed under the list.
- The filter says how many migrations it matches, `↵` goes to the next one, and the lanes dim
  with their rows. It matches the author too.
- The open migration and the filter are in the URL (`&m=`, `&q=`): a link to one migration opens
  on it.
- The name column is wider and shows the full folder name on hover. A fork point is tagged
  `fork`, and a merge says which branches it joins.

### The guard

A guard that says "all good" has to have looked. Three things that used to pass now fail.

- Options are strict. One it does not know stops the command with exit 2 and the option that was
  probably meant — `--chek` used to be ignored, which started the server in a CI job and left it
  hanging. `--dir=<path>` and a bare `drizzle-graph <path>` name the folder too, where both used to
  fall back to `./drizzle` without a word.
- `drizzle-graph check` is the guard as a command; `--check` and `-c` still work.
- Exit codes tell a verdict from the lack of one: `0` one head, `1` more than one, `2` nothing
  could be checked. A folder holding no migration exits 2 — it printed `✓ … single head: none`
  and exited 0, so a wrong path passed. `--allow-empty` is for a project before its first
  migration.
- Without `--dir`, the folder is the `out` of the `drizzle.config.*` in the working directory,
  read as text, before `./drizzle`.
- A snapshot git left conflict markers in, one that is not JSON, and a cycle are each named in a
  sentence, where there was a stack trace. Two folders declaring the same snapshot id are refused.
  The page gets the same sentence, on a `422`.
- New warnings: a snapshot without its `migration.sql`, and a folder that sorts before its parent.
  Like a parent no folder declares, they do not fail the guard unless `--strict` is passed.
- A migration whose second parent is one no folder declares is no longer tagged `merge`.
- `inspectMigrations()` returns the verdict without printing it, and `GraphError` is what a folder
  that cannot be read throws. Rows carry `children`, `isFork` and `hasSql`, the graph `warnings`.

## 0.3.0

Caught up with drizzle-kit 1.0.0-rc.5 and rc.6.

- A first migration written by rc.5 onwards lists the nil UUID as its parent. It no longer shows
  as an unknown parent snapshot, nor makes `--check` warn about it.
- `--check` and the forked-graph banner suggest
  `drizzle-kit generate --custom --name merge_migration_heads`, without `--ignore-conflicts`:
  postgres rejects that flag since rc.5. When the heads conflict, `--check` points to
  `drizzle-kit generate --fix-conflicts` on postgres.
- The check panel shows the warnings of a passing check, lists the folders `--fix-conflicts` would
  delete, and explains the folder errors drizzle-kit now reports — an older snapshot format, a
  missing parent, a second first migration, a folder that sorts before its parent.

## 0.2.0

- The page opens in the default browser once the server is up. `--no-open` prints the URL
  alone, and nothing opens under `CI`.
- Without `--port`, a busy `4600` falls through to the next free port instead of exiting, so a
  second drizzle-graph can run beside the first. A port named with `--port` is still required.
- The printed URL is one a browser can visit: `--host 0.0.0.0` prints `localhost`, and an IPv6
  host gets its brackets.

## 0.1.1

- Published to npm: `npm i -D drizzle-graph`, or `npx drizzle-graph` with nothing installed. Every
  release still carries the built tarball for installs that skip the registry.

## 0.1.0

First release.

- `drizzle-graph` serves the migration DAG as a git-log-style graph on `http://127.0.0.1:4600`,
  rescanning the migrations folder on every request.
- `/` is a picker listing the migrations folders found under the working directory — those a
  `drizzle.config.*` declares as its `out`, read as text and never executed, and those that look
  like one on disk — and each opens its own graph at `/graph?dir=<path>`. The folder lives in the
  URL rather than in the server, so a graph can be reloaded, bookmarked, sent to someone with the
  same checkout, or opened in a second tab beside another folder.
- `drizzle-graph --check` exits 1 when the graph has more than one open head, and warns about
  `prevIds` entries no folder declares.
- The check panel runs `drizzle-kit check --output json` on demand and states whether the reported
  conflicts are the same statement on both branches or different statements on the same object. It
  starts the `drizzle-kit` nearest the folder in the URL, so a request another page in the browser
  fired is refused.
- The page holds up in a narrow window: rows drop columns rather than wrap, an open migration
  takes the whole screen, and the filter sits behind a magnifier. It carries a favicon, icons and a web manifest, so it can be installed
  as an app.
- The welcome screen carries the Drizzle mark, the version it is running, and a path field that
  completes against the directories the server can see, one at a time.
- No runtime dependency: the server is `node:http`, and the page — React 19, TanStack Query and
  Tailwind CSS v4 — is bundled at build time, so nothing is fetched from a CDN.
