import { isPostgres, MERGE_HEADS, resolveConflicts } from '../shared/commands'
import { canonicalDir } from './discover'
import { createScanner } from './scan'

export const checkMigrationHeads = ({ migrationsDir }: { migrationsDir: string }) => {
  const scanner = createScanner({ migrationsDir })
  const { heads, unresolved, dialect } = scanner.buildGraph()
  // Relative when the folder is under the working directory, absolute when it is not: a trail of
  // `../../..` in a CI log helps nobody.
  const shown = canonicalDir(process.cwd(), scanner.migrationsDir)

  for (const id of unresolved)
    console.warn(`⚠ snapshot ${id} is listed in prevIds but no migration folder declares it`)

  if (heads.length > 1) {
    console.error(`✗ ${shown} has ${heads.length} open heads:`)
    for (const folder of heads) console.error(`    ${folder}`)
    console.error('')
    console.error(
      '  Merging this would leave the target branch forked, and drizzle-kit check stays',
    )
    console.error('  green on a fork as long as its branches commute. Collapse them first:')
    console.error('')
    console.error(`    ${MERGE_HEADS}`)
    console.error('')
    console.error('  That writes an empty migration whose prevIds are every current head.')
    console.error('  drizzle-kit refuses it while the branches conflict; then run')
    console.error('')
    console.error(`    ${resolveConflicts(dialect)}`)
    console.error('')
    console.error(
      isPostgres(dialect)
        ? '  which deletes the conflicting migrations and generates one from the schema. Only\n' +
            '  do that when no shared database ran them.'
        : '  and give the merge migration the SQL that reconciles the two branches.',
    )
    return 1
  }

  console.log(`✓ ${shown} has a single head: ${heads[0] ?? 'none'}`)
  return 0
}
