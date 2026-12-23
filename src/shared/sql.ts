/** A piece of SQL and what it is, for the page to colour. */
export type SqlToken = {
  kind: 'plain' | 'keyword' | 'string' | 'identifier' | 'comment' | 'number' | 'breakpoint'
  text: string
}

/** The words worth setting apart in a migration: DDL first, then what a data migration uses. */
const KEYWORDS = new Set(
  `add all alter always and as asc authorization begin between by cache cascade case check
  collate column comment commit concurrently conflict constraint create cross current_date
  current_timestamp cycle data database default deferrable deferred definer delete desc distinct
  do domain drop else enable end enum except exclude execute exists extension false for foreign
  from full function generated grant group having identity if immediate in include increment
  index inherit initially inner insert instead intersect into is join key language left level
  like limit materialized maxvalue minvalue no not nothing notnull null nulls of offset on only
  option or order outer owned owner partition policy primary procedure references refresh rename
  replace restart restrict return returning returns revoke right role rollback row rows schema
  security select sequence set start statement stored table tablespace temp temporary then to
  transaction trigger true truncate type union unique unlogged update using validate value
  values view virtual when where with without`
    .split(/\s+/)
    .filter(Boolean),
)

/** drizzle-kit's separator between the statements of one migration file. */
const BREAKPOINT = '--> statement-breakpoint'

/**
 * Splits SQL into coloured pieces. It is a lexer, not a parser: it only has to know where a
 * string, a comment or a quoted name ends, so that a keyword inside one is left alone.
 */
export const tokenizeSql = (sql: string): SqlToken[] => {
  const tokens: SqlToken[] = []
  const push = (kind: SqlToken['kind'], text: string) => {
    const last = tokens[tokens.length - 1]
    if (last && last.kind === kind && kind === 'plain') last.text += text
    else if (text) tokens.push({ kind, text })
  }

  let at = 0
  while (at < sql.length) {
    const rest = sql.slice(at)
    const char = sql[at] ?? ''

    if (rest.startsWith(BREAKPOINT)) {
      push('breakpoint', BREAKPOINT)
      at += BREAKPOINT.length
      continue
    }
    if (rest.startsWith('--')) {
      const end = rest.indexOf('\n')
      const text = end === -1 ? rest : rest.slice(0, end)
      push('comment', text)
      at += text.length
      continue
    }
    if (rest.startsWith('/*')) {
      const end = rest.indexOf('*/', 2)
      const text = end === -1 ? rest : rest.slice(0, end + 2)
      push('comment', text)
      at += text.length
      continue
    }
    if (char === "'" || char === '"' || char === '`') {
      // A doubled quote is the quote itself, not the end.
      let end = at + 1
      while (end < sql.length) {
        if (sql[end] === char) {
          if (sql[end + 1] === char) end += 2
          else break
        } else end += 1
      }
      const text = sql.slice(at, Math.min(end + 1, sql.length))
      push(char === "'" ? 'string' : 'identifier', text)
      at += text.length
      continue
    }
    const dollar = /^\$[A-Za-z_]*\$/.exec(rest)?.[0]
    if (dollar) {
      // A dollar-quoted body: a function, with semicolons and keywords of its own.
      const end = rest.indexOf(dollar, dollar.length)
      const text = end === -1 ? rest : rest.slice(0, end + dollar.length)
      push('string', text)
      at += text.length
      continue
    }
    const word = /^[A-Za-z_][A-Za-z0-9_$]*/.exec(rest)?.[0]
    if (word) {
      push(KEYWORDS.has(word.toLowerCase()) ? 'keyword' : 'plain', word)
      at += word.length
      continue
    }
    const number = /^\d+(\.\d+)?/.exec(rest)?.[0]
    if (number) {
      push('number', number)
      at += number.length
      continue
    }
    push('plain', char)
    at += 1
  }
  return tokens
}
