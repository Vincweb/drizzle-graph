import { useMemo } from 'react'
import { tokenizeSql, type SqlToken } from '../../shared/sql'
import { useT } from '../i18n'
import { CopyButton } from './CopyButton'

const COLOR: Record<SqlToken['kind'], string | undefined> = {
  plain: undefined,
  keyword: 'text-sql-keyword',
  string: 'text-sql-string',
  identifier: 'text-sql-name',
  number: 'text-sql-number',
  comment: 'text-muted italic',
  // drizzle-kit's own separator: there, but not part of what the migration says.
  breakpoint: 'text-muted opacity-60',
}

/** A migration's SQL, coloured, with its size and a way to take it elsewhere. */
export const SqlBlock = ({ sql }: { sql: string }) => {
  const t = useT()
  const tokens = useMemo(() => tokenizeSql(sql), [sql])
  const lines = sql.split('\n').length

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-code-bg">
      <header className="flex items-center gap-2 border-b border-line px-3 py-1.5 text-xs text-muted">
        <span className="font-mono">migration.sql</span>
        <span>
          · {lines} {t.words.lines(lines)}
        </span>
        <CopyButton text={sql} label={t.migration.copySql} className="ml-auto" />
      </header>
      <pre className="m-0 overflow-auto p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {tokens.map((token, index) =>
          COLOR[token.kind] ? (
            <span key={index} className={COLOR[token.kind]}>
              {token.text}
            </span>
          ) : (
            token.text
          ),
        )}
      </pre>
    </section>
  )
}
