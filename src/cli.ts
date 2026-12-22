#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { closest, COMMANDS, DEFAULT_DIR, parseCli, USAGE } from './server/args'
import { checkMigrationHeads, EXIT } from './server/check'
import { configuredOut } from './server/discover'
import { logMigrationGraph } from './server/log'
import { serveMigrationGraph } from './server/server'

const readVersion = () => {
  const manifest = fileURLToPath(new URL('../package.json', import.meta.url))
  const raw: unknown = JSON.parse(fs.readFileSync(manifest, 'utf8'))
  return raw && typeof raw === 'object' && 'version' in raw && typeof raw.version === 'string'
    ? raw.version
    : '0.0.0'
}

/**
 * The folder to work on: the one named, else the `out` of the Drizzle config in the working
 * directory, else `./drizzle` — the order drizzle-kit itself goes by.
 */
const resolveDir = (asked: string | undefined) => {
  if (asked !== undefined) return path.resolve(asked)
  return configuredOut(process.cwd())?.dir ?? path.resolve(DEFAULT_DIR)
}

export const run = (argv = process.argv.slice(2)): number | null => {
  const invocation = parseCli(argv)

  if (invocation.kind === 'help') {
    console.log(USAGE)
    return 0
  }
  if (invocation.kind === 'version') {
    console.log(readVersion())
    return 0
  }
  if (invocation.kind === 'error') {
    console.error(`✗ ${invocation.message}`)
    if (invocation.hint) console.error(`  ${invocation.hint}`)
    return EXIT.unchecked
  }

  const { command, dir: asked } = invocation
  const migrationsDir = resolveDir(asked)

  if (command === 'check')
    return checkMigrationHeads({
      migrationsDir,
      allowEmpty: invocation.allowEmpty,
      strict: invocation.strict,
      base: invocation.base,
      json: invocation.json,
    })

  if (command === 'log')
    return logMigrationGraph({
      migrationsDir,
      all: invocation.all,
      base: invocation.base,
      json: invocation.json,
    })

  const exists = fs.existsSync(migrationsDir)
  // A folder named on the command line has to be there — a typo is an error, not a welcome screen.
  if (asked !== undefined && !exists) {
    const command = closest(asked, COMMANDS)
    console.error(`✗ no such folder: ${migrationsDir}`)
    console.error(
      command
        ? `  Did you mean the ${command} command?`
        : '  Name your Drizzle migrations folder: drizzle-graph <path>',
    )
    return EXIT.unchecked
  }

  serveMigrationGraph({
    // Without a folder the page opens on the welcome screen and offers what it finds here.
    dir: exists ? migrationsDir : null,
    port: invocation.port,
    host: invocation.host,
    root: process.cwd(),
    version: readVersion(),
    // The default port is only a preference; one named on the command line is a requirement.
    strictPort: invocation.strictPort,
    // A CI runner has no one to show a browser to.
    open: invocation.open && !process.env.CI,
  })
  return null
}

const code = run()
if (code !== null) process.exit(code)
