import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drizzle } from 'drizzle-orm/pg-proxy'
import { tree } from '../models/tree.ts'

const cases = [
  { name: 'no tags', tags: [], required: undefined, excluded: undefined },
  {
    name: 'all required tags',
    tags: ['guide', 'setup'],
    required: ['guide', 'setup'],
    excluded: undefined
  },
  {
    name: 'none of the excluded tags',
    tags: ['!draft', '!archived'],
    required: undefined,
    excluded: ['draft', 'archived']
  },
  {
    name: 'required and excluded tags together',
    tags: ['guide', '!draft'],
    required: ['guide'],
    excluded: ['draft']
  }
]

for (const { name, tags, required, excluded } of cases) {
  test(`listPages filters for ${name}`, async () => {
    // Capture the SQL that Drizzle would send to Postgres without a database connection.
    let query: { sql: string; params: unknown[] } | undefined
    const db = drizzle(async (sql, params) => {
      query = { sql, params }
      return { rows: [] }
    })
    globalThis.WIKI = { db } as unknown as typeof WIKI

    await tree.listPages({
      siteId: '00000000-0000-4000-8000-000000000001',
      locale: 'en',
      tags,
      actor: { groupIds: [], permissions: [] }
    })

    assert.ok(query)
    const where = query.sql.split(' where ')[1].split(' order by ')[0]
    const requiredParam = where.match(/"tree"\."tags" @> \$(\d+)/)?.[1]
    const excludedParam = where.match(/not \("tree"\."tags" && \$(\d+)\)/)?.[1]
    assert.deepEqual(requiredParam && query.params[Number(requiredParam) - 1], required)
    assert.deepEqual(excludedParam && query.params[Number(excludedParam) - 1], excluded)
  })
}
