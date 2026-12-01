import { useState } from 'react'
import type { CommanderRequestResult } from '../lib/commanders.ts'
import { useThesis } from '../store/ThesisStore.tsx'

const RESULT_TEXT: Record<CommanderRequestResult, string> = {
  requested: 'הבקשה נשלחה וממתינה לאישור.',
  pending: 'הבקשה כבר ממתינה לאישור.',
  approved: 'המינוי כבר מאושר. אפשר לצפות ברמזור.',
  missing: 'לא מצאנו חשבון עם המייל הזה. הוא צריך להיכנס לפחות פעם אחת.',
  self: 'אי אפשר לבקש מינוי על היומן של עצמך.',
}

export function CommanderSection({ onWatch }: { onWatch: () => void }) {
  const {
    cloudMode,
    cloudEmail,
    cloudUserId,
    commanderLinks,
    commanderNotice,
    requestCommander,
    respondCommander,
    watchJournal,
  } = useThesis()
  const [address, setAddress] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  if (!cloudEmail || !cloudUserId) {
    return (
      <section className="rounded-2xl border border-stone-200 bg-white p-3">
        <h2 className="text-sm font-medium text-stone-800">מפקדים</h2>
        <p className="mt-1 text-sm leading-6 text-stone-600">
          {cloudMode === 'off'
            ? 'מפקד רואה את הרמזור וכותב הערות על השבוע, בלי לשנות אותו. צריך חשבון בענן כדי לבקש מינוי או לאשר אחד.'
            : 'אחרי כניסה אפשר לבקש מינוי כמפקד. הבקשה מחכה לאישור, ורק אחריו נפתח הרמזור לצפייה ולהערות.'}
        </p>
      </section>
    )
  }

  const incoming = commanderLinks.filter((link) => link.ownerId === cloudUserId && link.status === 'pending')
  const outgoing = commanderLinks.filter((link) => link.commanderId === cloudUserId && link.status === 'pending')
  const supervising = commanderLinks.filter((link) => link.commanderId === cloudUserId && link.status === 'approved')
  const commanders = commanderLinks.filter((link) => link.ownerId === cloudUserId && link.status === 'approved')

  async function submit(event: { preventDefault: () => void }) {
    event.preventDefault()
    const email = address.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('המייל לא נראה תקין.')
      setResult(null)
      return
    }
    setSending(true)
    setError(null)
    setResult(null)
    try {
      const next = await requestCommander(email)
      setResult(RESULT_TEXT[next])
      if (next === 'requested' || next === 'approved') setAddress('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'לא הצלחנו לשלוח את הבקשה. כדאי לנסות שוב.')
    } finally {
      setSending(false)
    }
  }

  async function respond(id: string, decision: 'approved' | 'rejected') {
    setBusyId(id)
    setError(null)
    try {
      await respondCommander(id, decision)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'לא הצלחנו לעדכן את הבקשה.')
    } finally {
      setBusyId(null)
    }
  }

  async function openJournal(ownerId: string, email: string) {
    setBusyId(ownerId)
    setError(null)
    try {
      await watchJournal(ownerId, email)
      onWatch()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'לא הצלחנו לפתוח את הרמזור.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-3">
      <h2 className="text-sm font-medium text-stone-800">מפקדים</h2>
      <p className="mt-1 text-sm leading-6 text-stone-600">
        מפקד רואה את הרמזור וכותב הערות על השבוע. הוא לא משנה את היומן. המינוי נפתח רק אחרי אישור.
      </p>
      {commanderNotice ? <p className="mt-2 text-sm leading-6 text-rose-800">{commanderNotice}</p> : null}

      <form onSubmit={(event) => void submit(event)} className="mt-3 space-y-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-stone-800">בקשה להיות מפקד של</span>
          <input
            type="email"
            dir="ltr"
            autoComplete="email"
            inputMode="email"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="name@example.com"
            className="h-12 w-full rounded-xl border border-stone-200 bg-white px-3 text-left text-base text-ink outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={sending}
          className="h-12 w-full rounded-xl bg-teal-800 text-sm font-medium text-white disabled:opacity-60"
        >
          {sending ? 'שולחים בקשה…' : 'שליחת בקשה לאישור'}
        </button>
        {result ? (
          <p className="text-sm leading-6 text-emerald-900" aria-live="polite">
            {result}
          </p>
        ) : null}
        {error ? (
          <p className="text-sm leading-6 text-rose-800" aria-live="polite">
            {error}
          </p>
        ) : null}
      </form>

      {incoming.length > 0 ? (
        <div className="mt-4 space-y-2">
          <h3 className="text-sm font-medium text-stone-800">בקשות לאישור</h3>
          <ul className="space-y-2">
            {incoming.map((link) => (
              <li key={link.id} className="rounded-xl bg-stone-50 p-3">
                <p dir="ltr" className="truncate text-left text-sm text-ink">
                  {link.commanderEmail}
                </p>
                <p className="text-xs leading-5 text-stone-500">מבקש להיות מפקד</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busyId === link.id}
                    onClick={() => void respond(link.id, 'approved')}
                    className="h-11 rounded-xl bg-teal-800 text-sm font-medium text-white disabled:opacity-60"
                  >
                    אישור
                  </button>
                  <button
                    type="button"
                    disabled={busyId === link.id}
                    onClick={() => void respond(link.id, 'rejected')}
                    className="h-11 rounded-xl border border-stone-200 bg-white text-sm font-medium text-stone-800 disabled:opacity-60"
                  >
                    דחייה
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {outgoing.length > 0 ? (
        <div className="mt-4 space-y-2">
          <h3 className="text-sm font-medium text-stone-800">בקשות ששלחתי</h3>
          <ul className="space-y-2">
            {outgoing.map((link) => (
              <li key={link.id} className="rounded-xl bg-stone-50 px-3 py-3">
                <p dir="ltr" className="truncate text-left text-sm text-ink">
                  {link.ownerEmail}
                </p>
                <p className="text-xs leading-5 text-stone-500">ממתין לאישור</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {supervising.length > 0 ? (
        <div className="mt-4 space-y-2">
          <h3 className="text-sm font-medium text-stone-800">רמזורים שאני מפקד עליהם</h3>
          <ul className="space-y-2">
            {supervising.map((link) => (
              <li key={link.id} className="rounded-xl bg-stone-50 p-3">
                <p dir="ltr" className="truncate text-left text-sm text-ink">
                  {link.ownerEmail}
                </p>
                <button
                  type="button"
                  disabled={busyId === link.ownerId}
                  onClick={() => void openJournal(link.ownerId, link.ownerEmail)}
                  className="mt-2 h-11 w-full rounded-xl bg-teal-800 text-sm font-medium text-white disabled:opacity-60"
                >
                  {busyId === link.ownerId ? 'פותחים…' : 'צפייה'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {commanders.length > 0 ? (
        <div className="mt-4 space-y-2">
          <h3 className="text-sm font-medium text-stone-800">המפקדים שלי</h3>
          <ul className="space-y-2">
            {commanders.map((link) => (
              <li key={link.id} className="rounded-xl bg-stone-50 p-3">
                <p dir="ltr" className="truncate text-left text-sm text-ink">
                  {link.commanderEmail}
                </p>
                <button
                  type="button"
                  disabled={busyId === link.id}
                  onClick={() => void respond(link.id, 'rejected')}
                  className="mt-2 h-11 w-full rounded-xl border border-rose-200 bg-white text-sm font-medium text-rose-800 disabled:opacity-60"
                >
                  הסרת מינוי
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}
