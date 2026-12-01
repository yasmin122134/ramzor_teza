import assert from 'node:assert/strict'
import { commanderError, readCommanderLinks, readRequestResult, readWeekComments } from '../src/lib/commanders.ts'

const links = readCommanderLinks([
  {
    id: 'link-1',
    owner_id: 'owner',
    commander_id: 'commander',
    owner_email: 'owner@example.com',
    commander_email: 'commander@example.com',
    status: 'approved',
    created_at: '2026-12-01T08:00:00.000Z',
  },
  { id: 'bad', status: 'nope' },
  null,
])
assert.equal(links.length, 1)
assert.equal(links[0]?.ownerEmail, 'owner@example.com')
assert.equal(links[0]?.status, 'approved')

const comments = readWeekComments([
  {
    id: 'comment-1',
    owner_id: 'owner',
    commander_id: 'commander',
    commander_email: 'commander@example.com',
    week_id: '2026-11-29T00:00:00.000Z',
    body: 'שבוע יציב',
    created_at: '2026-12-01T08:00:00.000Z',
  },
  { id: 'skip', body: '' },
])
assert.equal(comments.length, 1)
assert.equal(comments[0]?.weekId, '2026-11-29')
assert.equal(comments[0]?.body, 'שבוע יציב')

assert.equal(readRequestResult('requested'), 'requested')
assert.equal(readRequestResult('self'), 'self')
assert.throws(() => readRequestResult('other'))

assert.equal(
  commanderError({ code: 'PGRST202', message: 'Could not find the function public.request_commander' }).message,
  'מפקדים עדיין לא זמינים. כדאי להריץ שוב את schema.sql ב-Supabase.',
)
assert.equal(commanderError({ code: '42501', message: 'permission denied' }).message, 'אין עדיין הרשאה לצפות ברמזור הזה.')
assert.equal(readCommanderLinks({}).length, 0)

console.log('commander checks passed')
