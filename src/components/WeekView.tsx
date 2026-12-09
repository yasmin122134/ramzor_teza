import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { DAY_LETTERS, formatWeekRange, startOfWeek, toDateKey, weekDates } from '../lib/dates.ts'
import {
  EXECUTION_OPTIONS,
  LIGHT_TEXT,
  RESEARCH_OPTIONS,
  environmentBadge,
  formatHours,
  formatScore,
  formatSleep,
  thesisDayLabel,
} from '../lib/labels.ts'
import { DEFAULT_TARGET_HOURS } from '../lib/mix.ts'
import { cn } from '../lib/cn.ts'
import { dailyLight, dailyTotal, isCompleteThesisDay, summarizeStoredWeek, timeQualityScore } from '../lib/scoring.ts'
import type { CompleteThesisDay } from '../lib/scoring.ts'
import { useThesis } from '../store/ThesisStore.tsx'
import type { DailyEntry } from '../types.ts'
import { MixPills, StackedMix } from './MixBar.tsx'
import { LIGHT_TONE, TrafficBadge } from './TrafficLight.tsx'

export function WeekView({
  weekStart,
  onPrev,
  onNext,
  onToday,
  onOpenDay,
}: {
  weekStart: Date
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onOpenDay: (date: string) => void
}) {
  const { entries, weeks, updateWeek, watching } = useThesis()
  const todayKey = toDateKey(new Date())
  const weekId = toDateKey(weekStart)
  const isCurrent = toDateKey(startOfWeek(new Date())) === weekId
  const days = weekDates(weekStart)
  const target = weeks[weekId]?.targetWeeklyHours ?? DEFAULT_TARGET_HOURS
  const summary = summarizeStoredWeek(Object.values(entries), weekStart, target)
  const crumb = latestBreadcrumb(entries, todayKey)
  const completion = summary.schedulingCompletionPct

  function changeTarget(delta: number) {
    const next = Math.round((target + delta) * 2) / 2
    updateWeek(weekId, { targetWeeklyHours: Math.min(60, Math.max(1, next)) })
  }

  return (
    <div className="space-y-3">
      {crumb ? (
        <section className="rounded-3xl border border-teal-200 bg-teal-50 px-4 py-3">
          <p className="text-xs font-medium text-teal-800">בוקר טוב – הצעד הבא שלך</p>
          <p className="mt-1 text-base leading-6 font-semibold break-words text-ink">{crumb}</p>
        </section>
      ) : null}

      <section className="rounded-3xl border border-stone-200 bg-white px-3 py-3 shadow-sm">
        <p className="text-center text-lg font-semibold tracking-tight text-ink">{formatWeekRange(weekStart)}</p>
        {isCurrent ? <p className="mt-0.5 text-center text-xs text-teal-700">השבוע הנוכחי</p> : null}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onPrev}
            className="inline-flex h-12 items-center justify-center gap-1 rounded-xl bg-stone-50 text-sm font-medium text-stone-800"
          >
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            <span>שבוע קודם</span>
          </button>
          <button
            type="button"
            onClick={onNext}
            className="inline-flex h-12 items-center justify-center gap-1 rounded-xl bg-stone-50 text-sm font-medium text-stone-800"
          >
            <span>שבוע הבא</span>
            <ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={onToday}
          className={cn(
            'mt-2 flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold',
            isCurrent ? 'bg-teal-50 text-teal-800' : 'bg-teal-800 text-white',
          )}
        >
          היום
        </button>
      </section>

      <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
        <div className={cn('h-1.5', LIGHT_TONE[summary.light].bar)} />
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-stone-500">ציון שבועי משוקלל</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight text-ink">
                <span dir="ltr" className="inline-block">
                  {summary.average === null ? '—' : formatScore(summary.average)}
                  <span className="text-base font-medium text-stone-400"> / 10</span>
                </span>
              </p>
              <p className="mt-1 text-sm text-stone-600">{thesisDayLabel(summary.thesisDaysCount)}</p>
            </div>
            <TrafficBadge light={summary.light} />
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm text-stone-500">ממוצע איכות יומי</p>
              <p className="text-sm font-semibold text-ink">
                <bdi dir="ltr">{summary.rawAverage === null ? '—' : `${formatScore(summary.rawAverage)} / 10`}</bdi>
              </p>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm text-stone-500">עמידה ביעד שעות</p>
              <p className="text-sm font-semibold text-ink">
                <bdi dir="ltr">
                  {formatHours(summary.scheduledHours)} / {formatHours(summary.targetWeeklyHours)}
                  {completion === null ? '' : ` · ${formatPercent(completion)}%`}
                </bdi>
              </p>
            </div>
          </div>
          <div className="mt-2">
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-100">
              <div
                className={cn(
                  'h-full rounded-full',
                  completion === null ? 'bg-stone-200' : completion >= 85 ? 'bg-teal-600' : completion >= 70 ? 'bg-amber-400' : 'bg-rose-500',
                )}
                style={{ width: `${completion === null ? 0 : Math.min(100, completion)}%` }}
              />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1 text-center">
              <HourStat label="אפקטיבי" value={summary.effectiveHours} tone="text-indigo-800" />
              <HourStat label="נבז איכותי" value={summary.qualityIdleHours} tone="text-teal-800" />
              <HourStat label="נבז לא טוב" value={summary.badIdleHours} tone="text-rose-800" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl bg-stone-50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">יעד שבועי</p>
              <p className="text-xs text-stone-500">שעות לשבוע</p>
            </div>
            {watching ? (
              <span className="text-sm font-semibold text-ink">{formatHours(target)}</span>
            ) : (
              <div dir="ltr" className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="הקטנת היעד השבועי"
                  onClick={() => changeTarget(-1)}
                  className="size-11 rounded-xl border border-stone-200 bg-white text-lg text-stone-800"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-semibold text-ink">{formatHours(target)}</span>
                <button
                  type="button"
                  aria-label="הגדלת היעד השבועי"
                  onClick={() => changeTarget(1)}
                  className="size-11 rounded-xl border border-stone-200 bg-white text-lg text-stone-800"
                >
                  +
                </button>
              </div>
            )}
          </div>

          {summary.thesisDaysCount > 0 ? (
            <div className="mt-4">
              <p className="mb-2 text-sm text-stone-500">תמהיל השבוע</p>
              <StackedMix mix={summary.workMix} />
              <div className="mt-2">
                <MixPills mix={summary.workMix} />
              </div>
            </div>
          ) : null}

          {summary.flags.length > 0 ? (
            <div className="mt-4 space-y-2">
              {summary.flags.map((flag) => (
                <p
                  key={flag.id}
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm leading-6 font-medium break-words text-rose-950"
                >
                  {flag.message}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      <section>
        <h2 className="mb-2 px-1 text-sm font-medium text-stone-500">ימי השבוע</h2>
        <div className="space-y-2">
          {days.map((day) => {
            const dateKey = toDateKey(day)
            const entry = dateKey in entries ? entries[dateKey] : undefined
            return (
              <DayCard
                key={dateKey}
                day={day}
                entry={entry}
                isToday={dateKey === todayKey}
                isFuture={dateKey > todayKey}
                onOpen={() => onOpenDay(dateKey)}
              />
            )
          })}
        </div>
      </section>

      <WeeklyReflection
        key={weekId}
        weekId={weekId}
        readOnly={Boolean(watching)}
        topAchievement={weeks[weekId]?.topAchievement ?? ''}
        bottleneck={weeks[weekId]?.bottleneck ?? ''}
        nextFirstStep={weeks[weekId]?.nextFirstStep ?? ''}
        onChange={(patch) => updateWeek(weekId, patch)}
      />
      <WeekComments weekId={weekId} />
    </div>
  )
}

function latestBreadcrumb(entries: Record<string, DailyEntry>, todayKey: string): string | null {
  const match = Object.values(entries)
    .filter((entry) => entry.isThesisDay && entry.nextStepBreadcrumb.trim() && entry.date <= todayKey)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0]
  return match ? match.nextStepBreadcrumb.trim() : null
}

function HourStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-stone-50 px-1 py-2">
      <p className="text-[11px] text-stone-500">{label}</p>
      <p className={cn('text-sm font-semibold', tone)}>
        <bdi dir="ltr">{formatHours(value)}</bdi>
      </p>
    </div>
  )
}

function DayCard({
  day,
  entry,
  isToday,
  isFuture,
  onOpen,
}: {
  day: Date
  entry: DailyEntry | undefined
  isToday: boolean
  isFuture: boolean
  onOpen: () => void
}) {
  const total = entry ? dailyTotal(entry) : null
  const light = entry ? dailyLight(entry) : 'neutral'
  const complete = Boolean(entry && isCompleteThesisDay(entry))
  const planned = Boolean(entry?.isThesisDay && !complete)
  const goal = entry?.dailyGoal || (entry ? 'בלי יעד רשום' : isFuture ? 'עדיין לא הגיע' : 'טרם מולא · הקש לדיווח')

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex w-full flex-col gap-2 overflow-hidden rounded-2xl border bg-white p-3 text-start shadow-sm',
        isToday ? 'border-teal-300 ring-2 ring-teal-600/15' : 'border-stone-200',
      )}
    >
      <span className="flex w-full items-center gap-3">
      <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-stone-50">
        <span className="text-[11px] text-stone-500">{DAY_LETTERS[day.getDay()]}</span>
        <span className="text-lg leading-none font-semibold text-ink">{day.getDate()}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1">
          {entry && !entry.isThesisDay ? (
            <span className="rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
              ללא תזה
            </span>
          ) : null}
          {planned ? (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-950">
              ממתין לסיכום
            </span>
          ) : null}
          {isToday ? <span className="text-[11px] font-medium text-teal-700">היום</span> : null}
        </span>
        {entry?.isThesisDay ? (
          <span className="mt-1 block">
            {planned ? null : (
              <>
                <MixPills mix={entry.workMix} />
                <StackedMix mix={entry.workMix} className="mt-1.5" />
              </>
            )}
            <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] leading-5">
              <span className="break-words text-stone-500">{environmentBadge(entry.workLocation, entry.socialContext)}</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5',
                  entry.sleepHours < 6 ? 'bg-amber-100 font-medium text-amber-950' : 'text-stone-500',
                )}
              >
                <span aria-hidden="true">😴</span>
                <bdi dir="ltr">{formatSleep(entry.sleepHours)}</bdi>
                <span>שע׳</span>
              </span>
            </span>
          </span>
        ) : null}
        <span className="mt-1 block truncate text-sm text-stone-600">{goal}</span>
      </span>
      <span className="flex shrink-0 flex-col items-center">
        {entry?.isThesisDay && total !== null ? (
          <span className={cn('flex size-11 items-center justify-center rounded-full text-sm font-bold', LIGHT_TONE[light].solid)}>
            <span dir="ltr">{formatScore(total)}</span>
          </span>
        ) : (
          <span className="flex size-11 items-center justify-center rounded-full bg-stone-100 text-sm text-stone-400">–</span>
        )}
        <span className="sr-only">{planned ? 'ממתין לסיכום' : entry ? LIGHT_TEXT[light] : 'אין דיווח'}</span>
      </span>
      </span>
      {entry && isCompleteThesisDay(entry) ? <DayScoreParts entry={entry} /> : null}
    </button>
  )
}

const BALANCE_CARD_LABEL = ['מרוח', 'הפסקה', 'אימון'] as const

function DayScoreParts({ entry }: { entry: CompleteThesisDay }) {
  const quality = timeQualityScore(entry.effectiveHours, entry.badIdleHours)
  const parts = [
    { label: 'ביצוע', value: `${formatScore(entry.executionScore)}/3`, hint: choiceLabel(EXECUTION_OPTIONS, entry.executionScore) },
    { label: 'דרייב', value: `${formatScore(entry.researchDriveScore)}/1`, hint: choiceLabel(RESEARCH_OPTIONS, entry.researchDriveScore) },
    { label: 'איכות', value: `${formatScore(quality)}/4`, hint: 'ניצולת' },
    { label: 'איזון', value: `${formatScore(entry.balanceScore)}/2`, hint: BALANCE_CARD_LABEL[entry.balanceScore] ?? '' },
  ]
  return (
    <span className="grid grid-cols-4 gap-1">
      {parts.map((part) => (
        <span key={part.label} className="min-w-0 rounded-lg bg-stone-50 px-1 py-1 text-center">
          <span className="block truncate text-[10px] leading-4 text-stone-500">{part.label}</span>
          <span dir="ltr" className="block text-sm leading-5 font-semibold text-ink">
            {part.value}
          </span>
          <span className="block truncate text-[10px] leading-4 text-stone-600">{part.hint}</span>
        </span>
      ))}
    </span>
  )
}

function choiceLabel(options: readonly { score: number; label: string }[], score: number): string {
  return options.find((item) => item.score === score)?.label ?? ''
}

function WeeklyReflection({
  weekId,
  readOnly,
  topAchievement,
  bottleneck,
  nextFirstStep,
  onChange,
}: {
  weekId: string
  readOnly: boolean
  topAchievement: string
  bottleneck: string
  nextFirstStep: string
  onChange: (patch: { topAchievement?: string; bottleneck?: string; nextFirstStep?: string }) => void
}) {
  const [open, setOpen] = useState(Boolean(topAchievement || bottleneck || nextFirstStep))
  const fields = [
    {
      key: 'topAchievement' as const,
      label: 'מה התוצר הכי משמעותי שיצא השבוע?',
      value: topAchievement,
    },
    {
      key: 'bottleneck' as const,
      label: 'איפה נתקעתי ולמה?',
      value: bottleneck,
    },
    {
      key: 'nextFirstStep' as const,
      label: 'מה הדבר הראשון שעושים בשבוע הבא?',
      value: nextFirstStep,
    },
  ]

  return (
    <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`reflection-${weekId}`}
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-start"
      >
        <span>
          <span className="block font-medium text-ink">סיכום שבועי</span>
          <span className="block text-xs text-stone-500">שלוש שאלות לסוף השבוע</span>
        </span>
        <ChevronDown className={cn('size-5 shrink-0 text-stone-500 transition-transform', open && 'rotate-180')} />
      </button>
      {open ? (
        <div id={`reflection-${weekId}`} className="space-y-4 px-4 pb-4">
          {fields.map((field) => (
            <label key={field.key} className="block">
              <span className="mb-1.5 block text-sm leading-6 font-medium text-stone-800">{field.label}</span>
              <textarea
                value={field.value}
                rows={3}
                maxLength={2000}
                readOnly={readOnly}
                onChange={(event) => onChange({ [field.key]: event.target.value })}
                className="w-full resize-none rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-base leading-6 text-ink outline-none read-only:bg-white"
                placeholder={readOnly ? '' : 'כמה מילים מספיקות'}
              />
            </label>
          ))}
        </div>
      ) : null}
    </section>
  )
}

function WeekComments({ weekId }: { weekId: string }) {
  const { watching, cloudUserId, weekComments, addWeekComment, removeWeekComment } = useThesis()
  const notes = weekComments.filter((comment) => comment.weekId === weekId)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  if (!watching && notes.length === 0) return null

  async function submit(event: { preventDefault: () => void }) {
    event.preventDefault()
    const text = body.trim()
    if (!text) {
      setError('ההערה ריקה.')
      return
    }
    setSending(true)
    setError(null)
    try {
      await addWeekComment(weekId, text)
      setBody('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'לא הצלחנו לשלוח את ההערה.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="mt-4 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-medium text-ink">הערות מפקדים</h2>
      {notes.length > 0 ? (
        <ul className="mt-3 space-y-3">
          {notes.map((comment) => (
            <li key={comment.id} className="rounded-2xl bg-stone-50 px-3 py-3">
              <p dir="ltr" className="truncate text-left text-xs text-stone-500">
                {comment.commanderEmail}
                {comment.createdAt ? ` · ${formatCommentDate(comment.createdAt)}` : ''}
              </p>
              <p className="mt-1 text-sm leading-6 break-words whitespace-pre-wrap text-ink">{comment.body}</p>
              {watching && cloudUserId === comment.commanderId ? (
                pendingId === comment.id ? (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null)
                        void removeWeekComment(comment.id)
                          .then(() => setPendingId(null))
                          .catch((caught: unknown) => {
                            setError(caught instanceof Error ? caught.message : 'לא הצלחנו למחוק את ההערה.')
                          })
                      }}
                      className="h-11 rounded-xl bg-rose-700 text-sm font-medium text-white"
                    >
                      מחיקה
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingId(null)}
                      className="h-11 rounded-xl border border-stone-200 bg-white text-sm font-medium text-stone-800"
                    >
                      ביטול
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingId(comment.id)}
                    className="mt-2 h-11 text-sm font-medium text-rose-700"
                  >
                    מחיקת ההערה
                  </button>
                )
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm leading-6 text-stone-500">עדיין אין הערות על השבוע הזה.</p>
      )}
      {watching ? (
        <form onSubmit={(event) => void submit(event)} className="mt-3 space-y-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-stone-800">הערה על השבוע</span>
            <textarea
              value={body}
              rows={3}
              maxLength={2000}
              onChange={(event) => setBody(event.target.value)}
              placeholder="מה רואים השבוע, ומה כדאי לשים לב אליו"
              className="w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-base leading-6 text-ink outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={sending}
            className="h-12 w-full rounded-xl bg-teal-800 text-sm font-medium text-white disabled:opacity-60"
          >
            {sending ? 'שולחים…' : 'שליחת הערה'}
          </button>
        </form>
      ) : null}
      {error ? <p className="mt-2 text-sm leading-6 text-rose-800">{error}</p> : null}
    </section>
  )
}

function formatPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function formatCommentDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })
}
