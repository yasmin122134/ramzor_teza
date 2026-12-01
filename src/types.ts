export type WorkType = 'builder' | 'drafting' | 'research' | 'maintenance'

export type WorkMix = Record<WorkType, number>

export type Light = 'green' | 'yellow' | 'red' | 'neutral'

export type WorkLocation = 'matlam_my_room' | 'lab' | 'other_room' | 'batza' | 'home_other'

export type SocialContext = 'alone' | 'body_doubling' | 'collaborative'

export interface DailyEntry {
  date: string
  isThesisDay: boolean
  workMix: WorkMix
  dailyGoal: string
  executionScore: number | null
  researchDriveScore: number | null
  outputScore: number | null
  effectiveHours: number
  qualityIdleHours: number
  badIdleHours: number
  balanceScore: number | null
  balanceTags: string[]
  notes: string
  nextStepBreadcrumb: string
  workLocation: WorkLocation
  socialContext: SocialContext
  sleepHours: number
  isSample?: boolean
}

export interface WeekRecord {
  weekId: string
  targetWeeklyHours: number
  topAchievement: string
  bottleneck: string
  nextFirstStep: string
}

export interface PersistedState {
  version: 3
  entries: Record<string, DailyEntry>
  weeks: Record<string, WeekRecord>
}

export type FlagId = 'padding' | 'passive' | 'burnout' | 'bottleneck' | 'writing' | 'sleep' | 'tunnel'

export interface RedFlag {
  id: FlagId
  message: string
}

export interface WeeklySummary {
  light: Light
  average: number | null
  rawAverage: number | null
  completionRatio: number | null
  thesisDaysCount: number
  averageBalance: number | null
  averageOutput: number | null
  averageResearch: number | null
  stuckOutputCount: number
  scheduledHours: number
  effectiveHours: number
  qualityIdleHours: number
  badIdleHours: number
  targetWeeklyHours: number
  schedulingCompletionPct: number | null
  workMix: WorkMix
  flags: RedFlag[]
}

export interface DraftEntry {
  isThesisDay: boolean
  workMix: WorkMix
  dailyGoal: string
  executionScore: number | null
  researchDriveScore: number | null
  outputScore: number | null
  effectiveHours: number
  qualityIdleHours: number
  badIdleHours: number
  balanceScore: number | null
  balanceTags: string[]
  notes: string
  nextStepBreadcrumb: string
  workLocation: WorkLocation
  socialContext: SocialContext
  sleepHours: number
}
