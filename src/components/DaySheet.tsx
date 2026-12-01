import { useState } from 'react'
import type { FormEvent } from 'react'
import { FULL_DAYS, formatDayMonth, parseDateKey, toDateKey } from '../lib/dates.ts'
import {
  BALANCE_OPTIONS,
  BALANCE_TAGS,
  DEFAULT_SLEEP_HOURS,
  DEFAULT_SOCIAL_CONTEXT,
  DEFAULT_WORK_LOCATION,
  EXECUTION_CAPTION,
  EXECUTION_OPTIONS,
  LOCATIONS,
  RESEARCH_CAPTION,
  RESEARCH_OPTIONS,
  SLEEP_MAX,
  SLEEP_MIN,
  SOCIAL_CONTEXTS,
  TIME_BUCKETS,
  formatHours,
  formatScore,
  formatSleep,
} from '../lib/labels.ts'
import { canDecreaseBucket, canIncreaseBucket, nudgeHours, SCHEDULED_MAX, setScheduledTotal } from '../lib/hours.ts'
import { defaultMix } from '../lib/mix.ts'
import { cn } from '../lib/cn.ts'
import { lightFromTotal, timeQualityScore } from '../lib/scoring.ts'
import { useThesis } from '../store/ThesisStore.tsx'
import type { DailyEntry, DraftEntry, Light } from '../types.ts'
import { Sheet } from './Sheet.tsx'
import { LIGHT_TONE, TrafficBadge } from './TrafficLight.tsx'
import { WorkMixEditor } from './WorkMixEditor.tsx'

export function DaySheet({ date, onClose }: { date: string; onClose: () => void }) {
  const { entries, saveEntry, deleteEntry, watching } = useThesis()
  const readOnly = Boolean(watching)
  const existing = date in entries ? entries[date] : undefined
  const [draft, setDraft] = useState<DraftEntry>(() => draftFromEntry(existing))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const parsed = parseDateKey(date)
  const subtitle = date === toDateKey(new Date()) ? `היום · ${formatDayMonth(parsed)}` : formatDayMonth(parsed)
  const missing = missingFields(draft)
  const total = scoreTotal(draft)
  const quality = timeQualityScore(draft.effectiveHours, draft.badIdleHours)
  const hours = {
    effectiveHours: draft.effectiveHours,
    qualityIdleHours: draft.qualityIdleHours,
    badIdleHours: draft.badIdleHours,
  }
  const scheduled = hours.effectiveHours + hours.qualityIdleHours + hours.badIdleHours
  const previewLight: Light = !draft.isThesisDay || total === null ? 'neutral' : lightFromTotal(total)

  function update(patch: Partial<DraftEntry>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (readOnly) return
    const saved: DailyEntry = {
      date,
      isThesisDay: draft.isThesisDay,
      workMix: draft.workMix,
      dailyGoal: draft.dailyGoal.trim(),
      executionScore: draft.executionScore,
      researchDriveScore: draft.researchDriveScore,
      outputScore:
        draft.executionScore === null || draft.researchDriveScore === null
          ? null
          : Math.round((draft.executionScore + draft.researchDriveScore) * 10) / 10,
      effectiveHours: draft.effectiveHours,
      qualityIdleHours: draft.qualityIdleHours,
      badIdleHours: draft.badIdleHours,
      balanceScore: draft.balanceScore,
      balanceTags: draft.balanceTags,
      notes: draft.notes.trim(),
      nextStepBreadcrumb: draft.nextStepBreadcrumb.trim(),
      workLocation: draft.workLocation,
      socialContext: draft.socialContext,
      sleepHours: draft.sleepHours,
    }
    saveEntry(saved)
    onClose()
  }

  return (
    <Sheet title={FULL_DAYS[parsed.getDay()] ?? 'יום'} subtitle={subtitle} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-6 overflow-x-hidden overflow-y-auto px-4 pt-2 pb-6">
          {readOnly ? (
            <p className="rounded-2xl bg-teal-50 px-3 py-3 text-sm leading-6 text-teal-950">
              לקריאה בלבד. אי אפשר לשנות את היומן הזה.
            </p>
          ) : null}
          <fieldset inert={readOnly} className="min-w-0 space-y-6 border-0 p-0">
          <button
            type="button"
            data-autofocus
            aria-pressed={draft.isThesisDay}
            onClick={() => update({ isThesisDay: !draft.isThesisDay })}
            className={cn(
              'flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 text-start',
              draft.isThesisDay ? 'border-teal-700 bg-teal-50' : 'border-stone-200 bg-stone-50',
            )}
          >
            <span>
              <span className="block font-medium text-ink">{draft.isThesisDay ? 'יום תזה' : 'יום ללא תזה'}</span>
              <span className="block text-sm text-stone-500">
                {draft.isThesisDay
                  ? total === null
                    ? 'נכנס לממוצע רק אחרי סיכום היום'
                    : 'נספר בממוצע השבועי'
                  : 'לא נספר בממוצע השבועי'}
              </span>
            </span>
            <span
              className={cn(
                'flex h-8 w-14 shrink-0 items-center rounded-full p-1',
                draft.isThesisDay ? 'justify-end bg-teal-700' : 'justify-start bg-stone-300',
              )}
              aria-hidden="true"
            >
              <span className="size-6 rounded-full bg-white shadow-sm" />
            </span>
          </button>

          {draft.isThesisDay ? (
            <>
              <section className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-ink">בבוקר</h3>
                  <p className="mt-1 text-sm leading-6 text-stone-500">יעד, שינה ומיקום. אפשר לשמור בלי לחכות לסוף היום.</p>
                </div>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-stone-800">יעד יומי</span>
                <input
                  value={draft.dailyGoal}
                  maxLength={140}
                  enterKeyHint="done"
                  onChange={(event) => update({ dailyGoal: event.target.value })}
                  placeholder="לדוגמה: טיוטה לפסקה הראשונה"
                  className="h-12 w-full rounded-xl border border-stone-200 bg-white px-3 text-base text-ink outline-none"
                />
              </label>

              <fieldset>
                <legend className="text-sm font-medium text-stone-800">שעות שינה בלילה הקודם</legend>
                <div className="mt-2 flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-3 py-2">
                  <p className="min-w-0 flex-1 text-sm text-stone-600">בקפיצות של חצי שעה, מ־0 עד 10</p>
                  <div dir="ltr" className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label="הקטנת שעות שינה"
                      disabled={draft.sleepHours <= SLEEP_MIN}
                      onClick={() => update({ sleepHours: Math.max(SLEEP_MIN, Math.round((draft.sleepHours - 0.5) * 2) / 2) })}
                      className="size-11 rounded-xl border border-stone-200 text-lg text-stone-800 disabled:opacity-40"
                    >
                      −
                    </button>
                    <span className="w-12 text-center text-sm font-semibold text-ink">{formatSleep(draft.sleepHours)}</span>
                    <button
                      type="button"
                      aria-label="הגדלת שעות שינה"
                      disabled={draft.sleepHours >= SLEEP_MAX}
                      onClick={() => update({ sleepHours: Math.min(SLEEP_MAX, Math.round((draft.sleepHours + 0.5) * 2) / 2) })}
                      className="size-11 rounded-xl border border-stone-200 text-lg text-stone-800 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
                {draft.sleepHours < 6 ? (
                  <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-3 text-sm leading-6 text-amber-950">
                    לילה קצר — כדאי להתמקד במשימות תחזוקה/בדיקות ולהימנע מהחלטות ארכיטקטורה כבדות
                  </p>
                ) : null}
              </fieldset>

              <fieldset>
                <legend className="text-sm font-medium text-stone-800">סביבת עבודה</legend>
                <p className="mt-1 mb-3 text-xs leading-5 text-stone-500">לא נכנס לציון. רק להשוואה בתובנות.</p>
                <p className="mb-2 text-sm font-medium text-stone-700">מיקום</p>
                <div className="flex flex-wrap gap-2">
                  {LOCATIONS.map((location) => {
                    const selected = draft.workLocation === location.id
                    return (
                      <button
                        key={location.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => update({ workLocation: location.id })}
                        className={cn(
                          'inline-flex min-h-11 max-w-full items-center rounded-full border px-3 text-sm leading-5 font-medium',
                          selected ? 'border-teal-800 bg-teal-800 text-white' : 'border-stone-200 bg-white text-stone-800',
                        )}
                      >
                        {location.full}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-4 mb-2 text-sm font-medium text-stone-700">חברה</p>
                <div className="flex flex-wrap gap-2">
                  {SOCIAL_CONTEXTS.map((context) => {
                    const selected = draft.socialContext === context.id
                    return (
                      <button
                        key={context.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => update({ socialContext: context.id })}
                        className={cn(
                          'inline-flex min-h-11 max-w-full items-center rounded-full border px-3 text-sm leading-5 font-medium',
                          selected ? 'border-teal-800 bg-teal-800 text-white' : 'border-stone-200 bg-white text-stone-800',
                        )}
                      >
                        {context.pill}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
              </section>

              <section className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-ink">בסוף היום</h3>
                  <p className="mt-1 text-sm leading-6 text-stone-500">תמהיל, ביצוע, דרייב, שעות ואיזון. משלימים כשהיום נגמר.</p>
                </div>

              <WorkMixEditor mix={draft.workMix} onChange={(workMix) => update({ workMix })} />

              <SegmentedScore
                legend="🎯 ביצוע היעד היומי"
                caption={EXECUTION_CAPTION}
                value={draft.executionScore}
                options={EXECUTION_OPTIONS}
                onChange={(executionScore) => update(withOutput({ ...draft, executionScore }))}
              />

              <SegmentedScore
                legend="🔭 דרייב מחקרי והרחבת אופקים"
                caption={RESEARCH_CAPTION}
                value={draft.researchDriveScore}
                options={RESEARCH_OPTIONS}
                onChange={(researchDriveScore) => update(withOutput({ ...draft, researchDriveScore }))}
              />

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-stone-800">שעות בסוף היום</legend>
                <div className="space-y-2">
                  <HourStepper
                    label="סך שעות בלו״ז"
                    hint="שלוש השורות הבאות מסתכמות אליו, בקפיצות של חצי שעה."
                    value={scheduled}
                    max={SCHEDULED_MAX}
                    onChange={(value) => update(setScheduledTotal(hours, value))}
                  />
                  {TIME_BUCKETS.map((bucket) => (
                    <HourStepper
                      key={bucket.key}
                      label={bucket.label}
                      hint={bucket.hint}
                      value={draft[bucket.key]}
                      decreaseDisabled={!canDecreaseBucket(hours, bucket.key)}
                      increaseDisabled={!canIncreaseBucket(hours, bucket.key)}
                      onChange={(value) => update(nudgeHours(hours, bucket.key, value - draft[bucket.key]))}
                    />
                  ))}
                </div>
                <div className="mt-3 rounded-2xl bg-stone-50 px-3 py-3 text-sm leading-6 text-stone-700">
                  <p>
                    איכות זמן{' '}
                    <bdi dir="ltr" className="font-semibold text-ink">
                      {quality} / 4
                    </bdi>
                  </p>
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-stone-800">איזון</legend>
                <div className="space-y-2">
                  {BALANCE_OPTIONS.map((option) => {
                    const selected = draft.balanceScore === option.score
                    return (
                      <button
                        key={option.score}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => update({ balanceScore: option.score })}
                        className={cn(
                          'flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3 text-start',
                          selected ? 'border-teal-800 bg-teal-800 text-white' : 'border-stone-200 bg-white text-stone-800',
                        )}
                      >
                        <span
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold',
                            selected ? 'bg-white/15 text-white' : 'bg-stone-100 text-stone-700',
                          )}
                        >
                          {option.score}
                        </span>
                        <span className="text-base font-medium">{option.label}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-stone-800">תגיות איזון</legend>
                <div className="flex flex-wrap gap-2">
                  {BALANCE_TAGS.map((tag) => {
                    const selected = draft.balanceTags.includes(tag)
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          update({
                            balanceTags: selected
                              ? draft.balanceTags.filter((item) => item !== tag)
                              : [...draft.balanceTags, tag],
                          })
                        }
                        className={cn(
                          'inline-flex h-11 items-center rounded-full border px-3 text-sm font-medium',
                          selected ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-stone-200 bg-white text-stone-700',
                        )}
                      >
                        {tag}
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-stone-800">חניה למחר: מה הצעד הטכני המדויק הבא?</span>
                <input
                  value={draft.nextStepBreadcrumb}
                  maxLength={180}
                  enterKeyHint="done"
                  onChange={(event) => update({ nextStepBreadcrumb: event.target.value })}
                  placeholder="הצעד הראשון שפותחים מחר"
                  className="h-12 w-full rounded-xl border border-stone-200 bg-white px-3 text-base text-ink outline-none"
                />
              </label>
              </section>
            </>
          ) : null}

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-stone-800">
              הערות <span className="font-normal text-stone-400">לא חובה</span>
            </span>
            <textarea
              value={draft.notes}
              rows={3}
              maxLength={2000}
              onChange={(event) => update({ notes: event.target.value })}
              placeholder="מה עזר, ומה הפריע"
              className="w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-base leading-6 text-ink outline-none"
            />
          </label>
          </fieldset>

          {existing && !readOnly ? (
            confirmDelete ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
                <p className="text-sm font-medium text-rose-950">למחוק את הרשומה של היום?</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      deleteEntry(date)
                      onClose()
                    }}
                    className="h-11 rounded-xl bg-rose-700 text-sm font-medium text-white"
                  >
                    מחיקה
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-11 rounded-xl border border-rose-200 bg-white text-sm font-medium text-rose-900"
                  >
                    ביטול
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="h-11 w-full text-sm font-medium text-rose-700">
                מחיקת הרשומה
              </button>
            )
          ) : null}
        </div>

        <footer
          className={cn(
            'shrink-0 border-t border-stone-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
            LIGHT_TONE[previewLight].soft,
          )}
          aria-live="polite"
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium">ציון יומי</p>
              {draft.isThesisDay ? (
                total === null ? (
                  <p className="mt-0.5 text-sm leading-5">אפשר לשמור עכשיו. בלי {missing.join(' ו')} אין עדיין ציון.</p>
                ) : (
                  <p className="text-2xl leading-none font-semibold">
                    <span dir="ltr" className="inline-block">
                      {formatScore(total)}
                      <span className="text-sm font-medium opacity-70"> / 10</span>
                    </span>
                  </p>
                )
              ) : (
                <p className="mt-0.5 text-sm leading-5">יום ללא תזה · לא נכלל בממוצע</p>
              )}
            </div>
            {draft.isThesisDay && total !== null ? <TrafficBadge light={previewLight} /> : null}
            {readOnly ? null : (
              <button
                type="submit"
                className="h-12 shrink-0 rounded-xl bg-teal-800 px-5 text-base font-semibold text-white"
              >
                שמירה
              </button>
            )}
          </div>
        </footer>
      </form>
    </Sheet>
  )
}

function HourStepper({
  label,
  hint,
  value,
  onChange,
  max = 16,
  decreaseDisabled = false,
  increaseDisabled = false,
}: {
  label: string
  hint: string
  value: number
  onChange: (value: number) => void
  max?: number
  decreaseDisabled?: boolean
  increaseDisabled?: boolean
}) {
  const atMin = decreaseDisabled || value <= 0
  const atMax = increaseDisabled || value >= max
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="text-xs leading-5 text-stone-500">{hint}</p>
      </div>
      <div dir="ltr" className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-label={`הקטנת ${label}`}
          disabled={atMin}
          onClick={() => onChange(Math.max(0, Math.round((value - 0.5) * 2) / 2))}
          className="size-11 rounded-xl border border-stone-200 text-lg text-stone-800 disabled:opacity-40"
        >
          −
        </button>
        <span className="w-10 text-center text-sm font-semibold text-ink">{formatHours(value)}</span>
        <button
          type="button"
          aria-label={`הגדלת ${label}`}
          disabled={atMax}
          onClick={() => onChange(Math.min(max, Math.round((value + 0.5) * 2) / 2))}
          className="size-11 rounded-xl border border-stone-200 text-lg text-stone-800 disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  )
}

function SegmentedScore({
  legend,
  caption,
  value,
  options,
  onChange,
}: {
  legend: string
  caption: string
  value: number | null
  options: readonly { score: number; label: string }[]
  onChange: (score: number) => void
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-stone-800">{legend}</legend>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((option) => {
          const selected = value === option.score
          return (
            <button
              key={option.score}
              type="button"
              aria-pressed={selected}
              aria-label={`${legend} ${formatScore(option.score)} ${option.label}`}
              onClick={() => onChange(option.score)}
              className={cn(
                'flex min-h-12 flex-col items-center justify-center rounded-xl border px-0.5 py-1.5',
                selected ? 'border-teal-800 bg-teal-800 text-white' : 'border-stone-200 bg-white text-stone-800',
              )}
            >
              <span dir="ltr" className="text-base leading-none font-semibold">
                {formatScore(option.score)}
              </span>
              <span className={cn('mt-1 text-[11px] leading-4', selected ? 'text-white' : 'text-stone-500')}>{option.label}</span>
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs leading-5 text-stone-500">{caption}</p>
    </fieldset>
  )
}

function withOutput(draft: DraftEntry): Pick<DraftEntry, 'executionScore' | 'researchDriveScore' | 'outputScore'> {
  const { executionScore, researchDriveScore } = draft
  return {
    executionScore,
    researchDriveScore,
    outputScore:
      executionScore === null || researchDriveScore === null
        ? null
        : Math.round((executionScore + researchDriveScore) * 10) / 10,
  }
}

function draftFromEntry(entry: DailyEntry | undefined): DraftEntry {
  if (!entry) {
    return {
      isThesisDay: true,
      workMix: defaultMix(),
      dailyGoal: '',
      executionScore: null,
      researchDriveScore: null,
      outputScore: null,
      effectiveHours: 0,
      qualityIdleHours: 0,
      badIdleHours: 0,
      balanceScore: null,
      balanceTags: [],
      notes: '',
      nextStepBreadcrumb: '',
      workLocation: DEFAULT_WORK_LOCATION,
      socialContext: DEFAULT_SOCIAL_CONTEXT,
      sleepHours: DEFAULT_SLEEP_HOURS,
    }
  }
  return {
    isThesisDay: entry.isThesisDay,
    workMix: { ...entry.workMix },
    dailyGoal: entry.dailyGoal,
    executionScore: entry.executionScore,
    researchDriveScore: entry.researchDriveScore,
    outputScore: entry.outputScore,
    effectiveHours: entry.effectiveHours,
    qualityIdleHours: entry.qualityIdleHours,
    badIdleHours: entry.badIdleHours,
    balanceScore: entry.balanceScore,
    balanceTags: [...entry.balanceTags],
    notes: entry.notes,
    nextStepBreadcrumb: entry.nextStepBreadcrumb,
    workLocation: entry.workLocation,
    socialContext: entry.socialContext,
    sleepHours: entry.sleepHours,
  }
}

function missingFields(draft: DraftEntry): string[] {
  if (!draft.isThesisDay) return []
  const missing: string[] = []
  if (draft.executionScore === null) missing.push('ביצוע')
  if (draft.researchDriveScore === null) missing.push('דרייב')
  if (draft.balanceScore === null) missing.push('איזון')
  return missing
}

function scoreTotal(draft: DraftEntry): number | null {
  if (draft.executionScore === null || draft.researchDriveScore === null || draft.balanceScore === null) return null
  return (
    draft.executionScore +
    draft.researchDriveScore +
    timeQualityScore(draft.effectiveHours, draft.badIdleHours) +
    draft.balanceScore
  )
}
