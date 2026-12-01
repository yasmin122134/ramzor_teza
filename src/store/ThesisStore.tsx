import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { dirtyWork, loadSync, mergeAccount, saveSync, withStamps, withoutSamples } from '../lib/account.ts'
import type { SyncMarks } from '../lib/account.ts'
import {
  cloudConfigured,
  fetchRemote,
  removeRemoteEntry,
  removeRemoteWeek,
  replaceRemote,
  sendMagicLink,
  signInWithGoogle,
  signOutCloud,
  subscribeUser,
  upsertRemoteEntry,
  upsertRemoteWeek,
} from '../lib/cloud.ts'
import type { CloudUser } from '../lib/cloud.ts'
import {
  commanderError,
  deleteWeekComment,
  ensureProfile,
  insertWeekComment,
  listCommanderLinks,
  listWeekComments,
  requestCommanderAccess,
  respondToCommander,
} from '../lib/commanders.ts'
import type { CommanderLink, CommanderRequestResult, WeekComment } from '../lib/commanders.ts'
import { DEFAULT_TARGET_HOURS } from '../lib/mix.ts'
import { emptyWeek, loadState, rememberAccount, saveState } from '../lib/storage.ts'
import type { DailyEntry, PersistedState, WeekRecord } from '../types.ts'

export type CloudMode = 'off' | 'checking' | 'signed-out' | 'syncing' | 'synced' | 'error'

export interface WatchedJournal {
  ownerId: string
  email: string
}

interface ThesisStoreValue {
  entries: Record<string, DailyEntry>
  weeks: Record<string, WeekRecord>
  ownEntries: Record<string, DailyEntry>
  ownWeeks: Record<string, WeekRecord>
  sampleCount: number
  cloudMode: CloudMode
  cloudEmail: string | null
  cloudUserId: string | null
  cloudNotice: string | null
  watching: WatchedJournal | null
  commanderLinks: CommanderLink[]
  weekComments: WeekComment[]
  commanderNotice: string | null
  saveEntry: (entry: DailyEntry) => void
  deleteEntry: (date: string) => void
  updateWeek: (weekId: string, patch: Partial<Omit<WeekRecord, 'weekId'>>) => void
  replaceAll: (next: PersistedState) => void
  clearSamples: () => void
  sendSignInLink: (email: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  requestCommander: (email: string) => Promise<CommanderRequestResult>
  respondCommander: (requestId: string, decision: 'approved' | 'rejected') => Promise<void>
  watchJournal: (ownerId: string, email: string) => Promise<void>
  stopWatching: () => void
  addWeekComment: (weekId: string, body: string) => Promise<void>
  removeWeekComment: (commentId: string) => Promise<void>
}

const EMPTY_JOURNAL: PersistedState = { version: 3, entries: {}, weeks: {} }

const ThesisContext = createContext<ThesisStoreValue | null>(null)
const WRITE_ERROR = 'הנתונים נשמרו במכשיר. השמירה בענן לא הצליחה.'
const READ_ERROR = 'הנתונים נשמרו במכשיר. לא הצלחנו לקרוא את הענן.'

function omitStamp(map: Record<string, string>, key: string): Record<string, string> {
  if (!(key in map)) return map
  const next = { ...map }
  delete next[key]
  return next
}

export function ThesisProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadState)
  const [cloudMode, setCloudMode] = useState<CloudMode>(cloudConfigured() ? 'checking' : 'off')
  const [cloudNotice, setCloudNotice] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [watching, setWatching] = useState<WatchedJournal | null>(null)
  const [watched, setWatched] = useState<PersistedState>(EMPTY_JOURNAL)
  const [links, setLinks] = useState<CommanderLink[]>([])
  const [comments, setComments] = useState<WeekComment[]>([])
  const [commanderNotice, setCommanderNotice] = useState<string | null>(null)
  const stateRef = useRef(state)
  const syncRef = useRef<SyncMarks>(loadSync())
  const sessionRef = useRef<CloudUser | null>(null)
  const watchingRef = useRef<WatchedJournal | null>(null)
  watchingRef.current = watching
  const revision = useRef(0)
  const chain = useRef(Promise.resolve())
  const kickTimer = useRef<number | null>(null)
  stateRef.current = state

  useEffect(() => {
    saveState(state)
  }, [state])

  const noteMarks = useCallback((marks: SyncMarks) => {
    revision.current += 1
    syncRef.current = marks
    saveSync(marks)
  }, [])

  const enqueue = useCallback((task: () => Promise<void>) => {
    chain.current = chain.current.then(task, task)
  }, [])

  const flushBody = useCallback(async (userId: string) => {
    setCloudMode('syncing')
    setCloudNotice(null)
    try {
      for (let pass = 0; pass < 4; pass += 1) {
        const stamped = withStamps(stateRef.current, syncRef.current, new Date().toISOString())
        if (stamped !== syncRef.current) noteMarks(stamped)
        const start = revision.current
        const marks = syncRef.current
        const snapshot = withoutSamples(stateRef.current)
        if (marks.replaceAll) {
          await replaceRemote(userId, snapshot, marks)
          if (revision.current !== start) continue
          const ackedEntries: Record<string, string> = {}
          const ackedWeeks: Record<string, string> = {}
          for (const date of Object.keys(snapshot.entries)) ackedEntries[date] = marks.entries[date] ?? ''
          for (const weekId of Object.keys(snapshot.weeks)) ackedWeeks[weekId] = marks.weeks[weekId] ?? ''
          noteMarks({
            entries: { ...marks.entries },
            weeks: { ...marks.weeks },
            ackedEntries,
            ackedWeeks,
            deletedEntries: {},
            deletedWeeks: {},
            replaceAll: false,
          })
          setCloudMode('synced')
          setCloudNotice(null)
          return
        }

        const work = dirtyWork(snapshot, marks)
        if (
          work.uploadEntries.length === 0 &&
          work.uploadWeeks.length === 0 &&
          work.deleteEntries.length === 0 &&
          work.deleteWeeks.length === 0
        ) {
          setCloudMode('synced')
          setCloudNotice(null)
          return
        }
        for (const entry of work.uploadEntries) {
          await upsertRemoteEntry(userId, entry, marks.entries[entry.date] ?? new Date().toISOString())
        }
        for (const week of work.uploadWeeks) {
          await upsertRemoteWeek(userId, week, marks.weeks[week.weekId] ?? new Date().toISOString())
        }
        for (const date of work.deleteEntries) await removeRemoteEntry(userId, date)
        for (const weekId of work.deleteWeeks) await removeRemoteWeek(userId, weekId)
        if (revision.current !== start) continue

        const ackedEntries = { ...marks.ackedEntries }
        const ackedWeeks = { ...marks.ackedWeeks }
        let deletedEntries = { ...marks.deletedEntries }
        let deletedWeeks = { ...marks.deletedWeeks }
        for (const entry of work.uploadEntries) {
          const stamp = marks.entries[entry.date]
          if (stamp && syncRef.current.entries[entry.date] === stamp) ackedEntries[entry.date] = stamp
        }
        for (const week of work.uploadWeeks) {
          const stamp = marks.weeks[week.weekId]
          if (stamp && syncRef.current.weeks[week.weekId] === stamp) ackedWeeks[week.weekId] = stamp
        }
        for (const date of work.deleteEntries) {
          if (syncRef.current.deletedEntries[date] === marks.deletedEntries[date]) deletedEntries = omitStamp(deletedEntries, date)
        }
        for (const weekId of work.deleteWeeks) {
          if (syncRef.current.deletedWeeks[weekId] === marks.deletedWeeks[weekId]) deletedWeeks = omitStamp(deletedWeeks, weekId)
        }
        noteMarks({ ...syncRef.current, ackedEntries, ackedWeeks, deletedEntries, deletedWeeks })
        setCloudMode('synced')
        setCloudNotice(null)
        return
      }
      setCloudMode('error')
      setCloudNotice(WRITE_ERROR)
    } catch {
      setCloudMode('error')
      setCloudNotice(WRITE_ERROR)
    }
  }, [noteMarks])

  const pull = useCallback(
    async (userId: string) => {
      setCloudMode('syncing')
      try {
        const remote = await fetchRemote(userId)
        let mergedMarks = syncRef.current
        setState((prev) => {
          const merged = mergeAccount(
            prev,
            remote.state,
            syncRef.current,
            remote.entryStamps,
            remote.weekStamps,
            new Date().toISOString(),
          )
          mergedMarks = merged.marks
          const next = merged.state
          stateRef.current = next
          return next
        })
        noteMarks(mergedMarks)
        await flushBody(userId)
      } catch {
        setCloudMode('error')
        setCloudNotice(READ_ERROR)
      }
    },
    [flushBody, noteMarks],
  )

  const kick = useCallback(() => {
    const user = sessionRef.current
    if (!user) return
    if (kickTimer.current !== null) window.clearTimeout(kickTimer.current)
    kickTimer.current = window.setTimeout(() => {
      kickTimer.current = null
      const current = sessionRef.current
      if (!current) return
      enqueue(() => flushBody(current.id))
    }, 400)
  }, [enqueue, flushBody])

  const refreshCommanders = useCallback(async () => {
    const user = sessionRef.current
    if (!user) return
    try {
      await ensureProfile(user)
      setLinks(await listCommanderLinks())
      setCommanderNotice(null)
    } catch (caught) {
      setCommanderNotice(caught instanceof Error ? caught.message : 'מפקדים עדיין לא זמינים. כדאי להריץ שוב את schema.sql ב-Supabase.')
    }
  }, [])

  const loadComments = useCallback(async (ownerId: string) => {
    try {
      setComments(await listWeekComments(ownerId))
    } catch (caught) {
      setComments([])
      setCommanderNotice(caught instanceof Error ? caught.message : 'לא הצלחנו לטעון הערות.')
    }
  }, [])

  useEffect(() => {
    if (!cloudConfigured()) return
    let unsubscribe = () => {}
    try {
      unsubscribe = subscribeUser((user) => {
        const previous = sessionRef.current
        sessionRef.current = user
        setEmail(user?.email ?? null)
        setUserId(user?.id ?? null)
        if (!user) {
          setCloudMode('signed-out')
          watchingRef.current = null
          setWatching(null)
          setWatched(EMPTY_JOURNAL)
          setLinks([])
          setComments([])
          setCommanderNotice(null)
          return
        }
        if (previous && previous.id !== user.id) {
          watchingRef.current = null
          setWatching(null)
          setWatched(EMPTY_JOURNAL)
        }
        rememberAccount()
        enqueue(async () => {
          await pull(user.id)
          await refreshCommanders()
        })
      })
    } catch {
      setCloudMode('error')
      setCloudNotice('לא הצלחנו להתחבר לענן.')
    }
    return () => {
      unsubscribe()
      if (kickTimer.current !== null) window.clearTimeout(kickTimer.current)
    }
  }, [enqueue, pull, refreshCommanders])

  useEffect(() => {
    if (!userId) return
    const ownerId = watching?.ownerId ?? userId
    let cancel = false
    void listWeekComments(ownerId)
      .then((rows) => {
        if (!cancel) setComments(rows)
      })
      .catch((caught: unknown) => {
        if (cancel) return
        setComments([])
        setCommanderNotice(caught instanceof Error ? caught.message : 'לא הצלחנו לטעון הערות.')
      })
    return () => {
      cancel = true
    }
  }, [userId, watching])

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState !== 'visible') return
      const user = sessionRef.current
      if (!user) return
      enqueue(async () => {
        await pull(user.id)
        await refreshCommanders()
        const ownerId = watchingRef.current?.ownerId ?? user.id
        try {
          setComments(await listWeekComments(ownerId))
        } catch {
          setComments([])
        }
      })
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [enqueue, pull, refreshCommanders])

  const saveEntry = useCallback(
    (entry: DailyEntry) => {
      if (watchingRef.current) return
      const stored: DailyEntry = { ...entry }
      delete stored.isSample
      setState((prev) => {
        const next = { ...prev, entries: { ...prev.entries, [entry.date]: stored } }
        stateRef.current = next
        return next
      })
      const stamp = new Date().toISOString()
      const marks = syncRef.current
      noteMarks({
        ...marks,
        entries: { ...marks.entries, [entry.date]: stamp },
        deletedEntries: omitStamp(marks.deletedEntries, entry.date),
      })
      kick()
    },
    [kick, noteMarks],
  )

  const deleteEntry = useCallback(
    (date: string) => {
      if (watchingRef.current) return
      const existing = stateRef.current.entries[date]
      setState((prev) => {
        const entries = { ...prev.entries }
        delete entries[date]
        const next = { ...prev, entries }
        stateRef.current = next
        return next
      })
      const marks = syncRef.current
      const stamp = new Date().toISOString()
      noteMarks({
        ...marks,
        entries: omitStamp(marks.entries, date),
        ackedEntries: omitStamp(marks.ackedEntries, date),
        deletedEntries:
          existing && !existing.isSample ? { ...marks.deletedEntries, [date]: stamp } : omitStamp(marks.deletedEntries, date),
      })
      kick()
    },
    [kick, noteMarks],
  )

  const updateWeek = useCallback(
    (weekId: string, patch: Partial<Omit<WeekRecord, 'weekId'>>) => {
      if (watchingRef.current) return
      const prev = stateRef.current
      const current = prev.weeks[weekId] ?? emptyWeek(weekId)
      const nextWeek = { ...current, ...patch, weekId }
      const pristine =
        nextWeek.targetWeeklyHours === DEFAULT_TARGET_HOURS &&
        !nextWeek.topAchievement &&
        !nextWeek.bottleneck &&
        !nextWeek.nextFirstStep
      const weeks = { ...prev.weeks }
      if (pristine) delete weeks[weekId]
      else weeks[weekId] = nextWeek
      const next = { ...prev, weeks }
      stateRef.current = next
      setState(next)
      const marks = syncRef.current
      const stamp = new Date().toISOString()
      if (pristine) {
        const deletedWeeks = { ...marks.deletedWeeks }
        if (prev.weeks[weekId] || marks.ackedWeeks[weekId]) deletedWeeks[weekId] = stamp
        noteMarks({
          ...marks,
          weeks: omitStamp(marks.weeks, weekId),
          ackedWeeks: omitStamp(marks.ackedWeeks, weekId),
          deletedWeeks,
        })
      } else {
        noteMarks({
          ...marks,
          weeks: { ...marks.weeks, [weekId]: stamp },
          deletedWeeks: omitStamp(marks.deletedWeeks, weekId),
        })
      }
      kick()
    },
    [kick, noteMarks],
  )

  const replaceAll = useCallback(
    (next: PersistedState) => {
      const cleaned = { version: 3 as const, entries: next.entries, weeks: next.weeks }
      stateRef.current = cleaned
      setState(cleaned)
      const stamp = new Date().toISOString()
      const entries: Record<string, string> = {}
      const weeks: Record<string, string> = {}
      for (const date of Object.keys(withoutSamples(cleaned).entries)) entries[date] = stamp
      for (const weekId of Object.keys(cleaned.weeks)) weeks[weekId] = stamp
      noteMarks({
        entries,
        weeks,
        ackedEntries: {},
        ackedWeeks: {},
        deletedEntries: {},
        deletedWeeks: {},
        replaceAll: true,
      })
      kick()
    },
    [kick, noteMarks],
  )

  const clearSamples = useCallback(() => {
    setState((prev) => {
      const entries: Record<string, DailyEntry> = {}
      for (const [date, entry] of Object.entries(prev.entries)) {
        if (!entry.isSample) entries[date] = entry
      }
      const next = { ...prev, entries }
      stateRef.current = next
      return next
    })
  }, [])

  const sendSignInLink = useCallback(async (address: string) => {
    await sendMagicLink(address)
  }, [])

  const signInGoogle = useCallback(async () => {
    await signInWithGoogle()
  }, [])

  const signOut = useCallback(async () => {
    await signOutCloud()
  }, [])

  const requestCommander = useCallback(
    async (address: string) => {
      const result = await requestCommanderAccess(address)
      await refreshCommanders()
      return result
    },
    [refreshCommanders],
  )

  const respondCommander = useCallback(
    async (requestId: string, decision: 'approved' | 'rejected') => {
      await respondToCommander(requestId, decision)
      await refreshCommanders()
    },
    [refreshCommanders],
  )

  const watchJournal = useCallback(async (ownerId: string, ownerEmail: string) => {
    let remote
    try {
      remote = await fetchRemote(ownerId)
    } catch (caught) {
      throw commanderError(caught)
    }
    setWatched(remote.state)
    const next = { ownerId, email: ownerEmail }
    watchingRef.current = next
    setWatching(next)
  }, [])

  const stopWatching = useCallback(() => {
    watchingRef.current = null
    setWatching(null)
    setWatched(EMPTY_JOURNAL)
  }, [])

  const addWeekComment = useCallback(
    async (weekId: string, body: string) => {
      const user = sessionRef.current
      const current = watchingRef.current
      if (!user || !current) throw new Error('אפשר לכתוב הערה רק בזמן צפייה כמפקד.')
      await insertWeekComment({ ownerId: current.ownerId, commanderId: user.id, weekId, body })
      await loadComments(current.ownerId)
    },
    [loadComments],
  )

  const removeWeekComment = useCallback(
    async (commentId: string) => {
      const current = watchingRef.current
      const user = sessionRef.current
      if (!current || !user) return
      await deleteWeekComment(commentId)
      await loadComments(current.ownerId)
    },
    [loadComments],
  )

  const sampleCount = useMemo(
    () => Object.values(state.entries).filter((entry) => entry.isSample).length,
    [state.entries],
  )

  const value = useMemo<ThesisStoreValue>(
    () => ({
      entries: watching ? watched.entries : state.entries,
      weeks: watching ? watched.weeks : state.weeks,
      ownEntries: state.entries,
      ownWeeks: state.weeks,
      sampleCount,
      cloudMode,
      cloudEmail: email,
      cloudUserId: userId,
      cloudNotice,
      watching,
      commanderLinks: links,
      weekComments: comments,
      commanderNotice,
      saveEntry,
      deleteEntry,
      updateWeek,
      replaceAll,
      clearSamples,
      sendSignInLink,
      signInWithGoogle: signInGoogle,
      signOut,
      requestCommander,
      respondCommander,
      watchJournal,
      stopWatching,
      addWeekComment,
      removeWeekComment,
    }),
    [
      watching,
      watched.entries,
      watched.weeks,
      state.entries,
      state.weeks,
      sampleCount,
      cloudMode,
      email,
      userId,
      cloudNotice,
      links,
      comments,
      commanderNotice,
      saveEntry,
      deleteEntry,
      updateWeek,
      replaceAll,
      clearSamples,
      sendSignInLink,
      signInGoogle,
      signOut,
      requestCommander,
      respondCommander,
      watchJournal,
      stopWatching,
      addWeekComment,
      removeWeekComment,
    ],
  )

  return <ThesisContext.Provider value={value}>{children}</ThesisContext.Provider>
}

export function useThesis(): ThesisStoreValue {
  const context = useContext(ThesisContext)
  if (!context) throw new Error('useThesis must be used within ThesisProvider')
  return context
}
