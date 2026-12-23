import type { GraphItem } from '../../../shared/fold'
import type { MigrationRow } from '../../../shared/types'

/**
 * The example the welcome page draws: a small shop's migrations, with two branches that each
 * added one. It goes through the real lanes component, so the picture is the product.
 */

type Shape = Pick<MigrationRow, 'lane' | 'incoming' | 'outgoing' | 'passThrough'>
type Marks = Partial<Pick<MigrationRow, 'isHead' | 'isMerge' | 'isFork'>>

const row = (
  folder: string,
  shape: Shape,
  badges: [kind: string, count: number, label: string][],
  marks: Marks = {},
): MigrationRow => ({
  folder,
  id: folder,
  name: folder.replace(/^\d+_/, '').replace(/_/g, ' '),
  parents: [],
  parentFolders: [],
  children: [],
  createdAt: '',
  phantom: false,
  hasSql: true,
  statementCount: badges.length,
  badges: badges.map(([kind, count, label]) => ({ kind, count, label })),
  tables: [],
  commit: null,
  onTrunk: shape.lane === 0,
  isMerge: false,
  isFork: false,
  isHead: false,
  ...shape,
  ...marks,
})

const trunk: Shape = { lane: 0, incoming: [0], outgoing: [0], passThrough: [] }

export const SAMPLE_ROWS: MigrationRow[] = [
  row(
    '20260220161500_drop_legacy_wishlist',
    { lane: 0, incoming: [], outgoing: [0], passThrough: [] },
    [
      ['table-', 1, '−1 table'],
      ['column-', 1, '−1 col'],
    ],
    { isHead: true },
  ),
  row(
    '20260219093000_add_customer_notes',
    { lane: 1, incoming: [], outgoing: [0], passThrough: [0] },
    [
      ['table', 1, '+1 table'],
      ['index+', 1, '+1 index'],
    ],
    { isHead: true },
  ),
  row(
    '20260216110000_reviews_rename_body',
    trunk,
    [
      ['rename', 1, '1 rename'],
      ['trigger', 1, '1 trigger'],
    ],
    { isFork: true },
  ),
  row('20260209150000_backfill_customer_names', trunk, [
    ['column+', 1, '+1 col'],
    ['data', 1, '1 data stmt'],
  ]),
  row(
    '20260202113000_merge_migration_heads',
    { lane: 0, incoming: [0], outgoing: [0, 1], passThrough: [] },
    [],
    { isMerge: true },
  ),
  row('20260130175000_billing_invoices', { ...trunk, passThrough: [1] }, [
    ['table', 2, '+2 tables'],
    ['index+', 1, '+1 index'],
  ]),
  row('20260129144500_add_inventory', { lane: 1, incoming: [1], outgoing: [0], passThrough: [0] }, [
    ['table', 1, '+1 table'],
    ['column+', 1, '+1 col'],
  ]),
  row(
    '20260127090000_product_search_index',
    trunk,
    [
      ['extension', 1, '1 extension'],
      ['index+', 1, '+1 index'],
    ],
    { isFork: true },
  ),
  row('20260112094500_init', { lane: 0, incoming: [0], outgoing: [], passThrough: [] }, [
    ['table', 4, '+4 tables'],
    ['index+', 2, '+2 indexes'],
  ]),
]

export const SAMPLE_ITEMS: GraphItem[] = SAMPLE_ROWS.map((sample) => ({
  kind: 'row',
  row: sample,
}))

/** What the merge row says in place of badges. */
export const SAMPLE_JOINS = ['billing invoices', 'add inventory']

/** `drizzle-graph check` on a folder with two heads, as the command prints it. */
export const CHECK_OUTPUT = `✗ drizzle has 2 open heads

  ●    20260220161500_drop_legacy_wishlist  head
  │ ●  20260219093000_add_customer_notes  head
  ├─╯
  ●    20260216110000_reviews_rename_body  fork point

  Merging this leaves the target branch forked, and drizzle-kit check stays green on a
  fork as long as its branches commute.

  Collapse them    drizzle-kit generate --custom --name merge_migration_heads
                   an empty migration whose prevIds are every open head
  If it refuses    drizzle-kit generate --fix-conflicts
                   the branches conflict: this deletes their migrations and generates one
                   from the schema — only when no shared database ran them`

/** `drizzle-graph log` on the same folder. */
export const LOG_OUTPUT = `●    20260220161500_drop_legacy_wishlist  head  −1 index −1 table −1 col · Sam Okafor
│ ●  20260219093000_add_customer_notes  head  +1 table +1 constraint +1 index · Noor Haddad
├─╯
●    20260216110000_reviews_rename_body  fork point  1 rename 1 alter 1 trigger · Léa Moreau
●    20260212084500_add_shipping_zones  +1 table 1 data stmt +1 index · Priya Raman
●    20260209150000_backfill_customer_names  +1 col 1 data stmt 1 DO block · Sam Okafor
●    20260205120000_order_totals_matview  +1 matview +1 index 1 refresh · Léa Moreau
●    20260202113000_merge_migration_heads  merge  Noor Haddad
├─╮
● │  20260130175000_billing_invoices  +2 tables +1 constraint +1 index · Priya Raman
│ ●  20260129144500_add_inventory  +1 table +1 col +1 index · Sam Okafor
├─╯
●    20260127090000_product_search_index  fork  1 extension +1 index · Léa Moreau
●    20260123101500_add_reviews  +1 table +1 constraint +1 index · Priya Raman
●    20260120153000_order_status_enum  1 enum +1 col +1 constraint · Sam Okafor
●    20260116112000_add_product_slug  +2 cols +1 index · Léa Moreau
●    20260112094500_init  1 extension +4 tables +2 indexes · Noor Haddad

drizzle · 14 migrations · 2 open heads · 1 merge`
