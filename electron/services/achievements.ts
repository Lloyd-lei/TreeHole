import type { DiaryEntry, AchievementId, Achievement } from '../../shared/types'

/**
 * Achievement definition: what it takes to unlock each achievement.
 */
interface AchievementDef {
  id: AchievementId
  name: string
  description: string
  icon: string
  isHidden: boolean
  check: (context: AchievementContext) => boolean
}

export interface AchievementContext {
  currentEntry?: DiaryEntry
  allEntries: DiaryEntry[]
  writingStreak: number
  totalBalloonPops: number
  unlockedIds: Set<string>
}

const GIVE_UP_KEYWORDS = ['放弃', '不干了', '算了', '撑不下去', 'give up', 'quit', 'i quit']

const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: '3am-entrepreneur',
    name: '凌晨三点的创业者',
    description: '在凌晨3点之后写日记',
    icon: '🌙',
    isHidden: false,
    check: ({ currentEntry }) => {
      if (!currentEntry) return false
      const hour = new Date(currentEntry.createdAt).getHours()
      return hour >= 3 && hour < 5
    },
  },
  {
    id: '7-day-streak',
    name: '连续七天的坦诚',
    description: '连续7天写日记',
    icon: '🔥',
    isHidden: false,
    check: ({ writingStreak }) => writingStreak >= 7,
  },
  {
    id: '10k-words',
    name: '万字长文',
    description: '单篇日记超过10,000字',
    icon: '📜',
    isHidden: false,
    check: ({ currentEntry }) => (currentEntry?.wordCount ?? 0) >= 10000,
  },
  {
    id: 'mood-rollercoaster',
    name: '情绪过山车',
    description: '单篇日记中情绪剧烈波动',
    icon: '🎢',
    isHidden: true,
    check: ({ currentEntry }) => {
      if (!currentEntry?.content) return false
      const content = currentEntry.content
      const positiveWords = ['开心', '兴奋', '太好了', '成功', 'happy', 'excited', 'great']
      const negativeWords = ['难过', '焦虑', '失败', '崩溃', 'sad', 'anxious', 'failed']
      const hasPositive = positiveWords.some((w) => content.includes(w))
      const hasNegative = negativeWords.some((w) => content.includes(w))
      return hasPositive && hasNegative
    },
  },
  {
    id: 'first-give-up',
    name: '第一次说放弃',
    description: '首次在日记中提到放弃',
    icon: '🏳️',
    isHidden: true,
    check: ({ currentEntry, allEntries, unlockedIds }) => {
      if (unlockedIds.has('first-give-up')) return false
      if (!currentEntry?.content) return false
      const mentionsGiveUp = GIVE_UP_KEYWORDS.some((kw) =>
        currentEntry.content.toLowerCase().includes(kw)
      )
      if (!mentionsGiveUp) return false
      const previousMentions = allEntries
        .filter((e) => e.id !== currentEntry.id)
        .some((e) => GIVE_UP_KEYWORDS.some((kw) => e.content.toLowerCase().includes(kw)))
      return !previousMentions
    },
  },
  {
    id: 'but-you-didnt',
    name: '但你没有',
    description: '说过放弃之后，又回来写日记了',
    icon: '💪',
    isHidden: true,
    check: ({ currentEntry, allEntries, unlockedIds }) => {
      if (unlockedIds.has('but-you-didnt')) return false
      if (!currentEntry) return false
      const pastGiveUp = allEntries
        .filter((e) => e.id !== currentEntry.id)
        .some((e) => GIVE_UP_KEYWORDS.some((kw) => e.content.toLowerCase().includes(kw)))
      const currentNoGiveUp = !GIVE_UP_KEYWORDS.some((kw) =>
        currentEntry.content.toLowerCase().includes(kw)
      )
      return pastGiveUp && currentNoGiveUp
    },
  },
  {
    id: 'sv-survivor',
    name: '硅谷生存者',
    description: '累计写了100篇日记',
    icon: '🏆',
    isHidden: false,
    check: ({ allEntries }) => allEntries.length >= 100,
  },
  {
    id: 'balloon-master',
    name: '压力大师',
    description: '戳破100个压力气球',
    icon: '🎈',
    isHidden: true,
    check: ({ totalBalloonPops }) => totalBalloonPops >= 100,
  },
  {
    id: 'night-owl-30',
    name: '深夜猫头鹰',
    description: '30篇日记写于午夜之后',
    icon: '🦉',
    isHidden: true,
    check: ({ allEntries }) => {
      const lateNightCount = allEntries.filter((e) => {
        const hour = new Date(e.createdAt).getHours()
        return hour >= 0 && hour < 6
      }).length
      return lateNightCount >= 30
    },
  },
  {
    id: 'marathon-writer',
    name: '马拉松写手',
    description: '单篇日记持续编辑超过2小时',
    icon: '⏱️',
    isHidden: true,
    check: ({ currentEntry }) => {
      if (!currentEntry) return false
      const created = new Date(currentEntry.createdAt).getTime()
      const updated = new Date(currentEntry.updatedAt).getTime()
      const twoHours = 2 * 60 * 60 * 1000
      return updated - created >= twoHours
    },
  },
]

/**
 * Check all achievements against current context.
 * Returns newly unlocked achievements (ones not already in unlockedIds).
 */
export function checkAchievements(context: AchievementContext): Achievement[] {
  const newlyUnlocked: Achievement[] = []

  for (const def of ACHIEVEMENT_DEFS) {
    if (context.unlockedIds.has(def.id)) continue

    if (def.check(context)) {
      newlyUnlocked.push({
        id: def.id,
        name: def.name,
        description: def.description,
        icon: def.icon,
        isHidden: def.isHidden,
        unlockedAt: new Date().toISOString(),
      })
    }
  }

  return newlyUnlocked
}

/**
 * Get all achievement definitions (for display in UI).
 * Hidden achievements only show if they're unlocked.
 */
export function getAllAchievementDefs(unlockedIds: Set<string>): Omit<AchievementDef, 'check'>[] {
  return ACHIEVEMENT_DEFS.filter((def) => !def.isHidden || unlockedIds.has(def.id)).map(
    ({ check: _, ...rest }) => rest
  )
}
