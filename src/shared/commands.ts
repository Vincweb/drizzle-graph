/** The drizzle-kit commands the guard, the banners and the check panel suggest. */

/**
 * An empty migration whose `prevIds` are every open head. drizzle-kit refuses to write it while
 * `check` reports conflicts, so it only ever collapses branches that commute.
 */
export const MERGE_HEADS = 'drizzle-kit generate --custom --name merge_migration_heads'

/** Snapshots spell it `postgres`; the config and `check --output json` spell it `postgresql`. */
export const isPostgres = (dialect: string) => dialect === 'postgres' || dialect === 'postgresql'

/**
 * What to run when the branches conflict. Postgres rejects `--ignore-conflicts` since drizzle-kit
 * 1.0.0-rc.5: `--fix-conflicts` deletes the conflicting migrations on both branches, and their
 * children, then generates one migration from the schema. The other dialects still write the merge
 * migration anyway with `--ignore-conflicts`.
 */
export const resolveConflicts = (dialect: string) =>
  isPostgres(dialect) ? 'drizzle-kit generate --fix-conflicts' : `${MERGE_HEADS} --ignore-conflicts`
