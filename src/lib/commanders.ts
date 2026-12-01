import type { CloudUser } from './cloud.ts'
import { supabaseClient } from './cloud.ts'

export type CommanderStatus = 'pending' | 'approved' | 'rejected'
export type CommanderRequestResult = 'requested' | 'pending' | 'approved' | 'missing' | 'self'

export interface CommanderLink {
  id: string
  ownerId: string
  commanderId: string
  ownerEmail: string
  commanderEmail: string
  status: CommanderStatus
  createdAt: string
}

export interface WeekComment {
  id: string
  ownerId: string
  commanderId: string
  commanderEmail: string
  weekId: string
  body: string
  createdAt: string
}

const REQUEST_RESULTS: readonly CommanderRequestResult[] = ['requested', 'pending', 'approved', 'missing', 'self']
const STATUSES: readonly CommanderStatus[] = ['pending', 'approved', 'rejected']

const SCHEMA_MESSAGE = 'מפקדים עדיין לא זמינים. כדאי להריץ שוב את schema.sql ב-Supabase.'
const GENERIC_MESSAGE = 'לא הצלחנו להשלים את הפעולה. כדאי לנסות שוב.'

export function commanderError(error: unknown): Error {
  if (error instanceof Error && (error.message === SCHEMA_MESSAGE || error.message === GENERIC_MESSAGE)) return error
  const record = typeof error === 'object' && error !== null ? (error as { code?: unknown; message?: unknown }) : {}
  const code = typeof record.code === 'string' ? record.code : ''
  const message = typeof record.message === 'string' ? record.message : error instanceof Error ? error.message : ''
  const lower = message.toLowerCase()
  if (
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    code === '42P01' ||
    code === '42883' ||
    lower.includes('schema cache') ||
    lower.includes('does not exist') ||
    lower.includes('could not find the function')
  ) {
    return new Error(SCHEMA_MESSAGE)
  }
  if (code === '42501' || lower.includes('permission') || lower.includes('row-level') || lower.includes('not allowed')) {
    return new Error('אין עדיין הרשאה לצפות ברמזור הזה.')
  }
  return new Error(GENERIC_MESSAGE)
}

export function readRequestResult(value: unknown): CommanderRequestResult {
  if (typeof value === 'string' && REQUEST_RESULTS.includes(value as CommanderRequestResult)) {
    return value as CommanderRequestResult
  }
  throw new Error(GENERIC_MESSAGE)
}

export function readCommanderLinks(value: unknown): CommanderLink[] {
  if (!Array.isArray(value)) return []
  const links: CommanderLink[] = []
  for (const row of value) {
    if (typeof row !== 'object' || row === null) continue
    const item = row as Record<string, unknown>
    const status = item.status
    if (
      typeof item.id !== 'string' ||
      typeof item.owner_id !== 'string' ||
      typeof item.commander_id !== 'string' ||
      typeof item.owner_email !== 'string' ||
      typeof item.commander_email !== 'string' ||
      typeof status !== 'string' ||
      !STATUSES.includes(status as CommanderStatus)
    ) {
      continue
    }
    links.push({
      id: item.id,
      ownerId: item.owner_id,
      commanderId: item.commander_id,
      ownerEmail: item.owner_email,
      commanderEmail: item.commander_email,
      status: status as CommanderStatus,
      createdAt: typeof item.created_at === 'string' ? item.created_at : '',
    })
  }
  return links
}

export function readWeekComments(value: unknown): WeekComment[] {
  if (!Array.isArray(value)) return []
  const comments: WeekComment[] = []
  for (const row of value) {
    if (typeof row !== 'object' || row === null) continue
    const item = row as Record<string, unknown>
    const week = typeof item.week_id === 'string' ? item.week_id.slice(0, 10) : ''
    if (
      typeof item.id !== 'string' ||
      typeof item.owner_id !== 'string' ||
      typeof item.commander_id !== 'string' ||
      typeof item.body !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(week)
    ) {
      continue
    }
    comments.push({
      id: item.id,
      ownerId: item.owner_id,
      commanderId: item.commander_id,
      commanderEmail: typeof item.commander_email === 'string' ? item.commander_email : '',
      weekId: week,
      body: item.body,
      createdAt: typeof item.created_at === 'string' ? item.created_at : '',
    })
  }
  return comments
}

export async function ensureProfile(user: CloudUser): Promise<void> {
  if (!user.email) return
  const { error } = await supabaseClient()
    .from('profiles')
    .upsert({ id: user.id, email: user.email, updated_at: new Date().toISOString() }, { onConflict: 'id' })
  if (error) throw commanderError(error)
}

export async function requestCommanderAccess(email: string): Promise<CommanderRequestResult> {
  const { data, error } = await supabaseClient().rpc('request_commander', { owner_email: email.trim() })
  if (error) throw commanderError(error)
  return readRequestResult(data)
}

export async function respondToCommander(requestId: string, decision: 'approved' | 'rejected'): Promise<void> {
  const { error } = await supabaseClient().rpc('respond_commander', { request_id: requestId, decision })
  if (error) throw commanderError(error)
}

export async function listCommanderLinks(): Promise<CommanderLink[]> {
  const { data, error } = await supabaseClient().rpc('list_commander_links')
  if (error) throw commanderError(error)
  return readCommanderLinks(data)
}

export async function listWeekComments(ownerId: string): Promise<WeekComment[]> {
  const { data, error } = await supabaseClient().rpc('list_week_comments', { target_owner: ownerId })
  if (error) throw commanderError(error)
  return readWeekComments(data)
}

export async function insertWeekComment(input: {
  ownerId: string
  commanderId: string
  weekId: string
  body: string
}): Promise<void> {
  const body = input.body.trim()
  if (!body) throw new Error('ההערה ריקה.')
  if (body.length > 2000) throw new Error('ההערה ארוכה מדי.')
  const { error } = await supabaseClient().from('week_comments').insert({
    owner_id: input.ownerId,
    commander_id: input.commanderId,
    week_id: input.weekId,
    body,
  })
  if (error) throw commanderError(error)
}

export async function deleteWeekComment(commentId: string): Promise<void> {
  const { error } = await supabaseClient().from('week_comments').delete().eq('id', commentId)
  if (error) throw commanderError(error)
}
