import { describe, it, expect } from 'vitest'
import { checkAchievements, getAllAchievementDefs } from '../electron/services/achievements'
import type { DiaryEntry } from '../shared/types'
import type { AchievementContext } from '../electron/services/achievements'

function makeEntry(overrides: Partial<DiaryEntry> = {}): DiaryEntry {
  return {
    id: 'test-' + Math.random().toString(36).slice(2),
    title: '',
    content: '',
    contentHtml: '',
    moodColor: null,
    moodScore: null,
    wordCount: 0,
    isBurned: false,
    isMilestone: false,
    milestoneType: null,
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

function makeContext(overrides: Partial<AchievementContext> = {}): AchievementContext {
  return {
    allEntries: [],
    writingStreak: 0,
    totalBalloonPops: 0,
    unlockedIds: new Set(),
    ...overrides,
  }
}

// ─── 凌晨三点的创业者 ───────────────────────────────────────

describe('Achievement: 凌晨三点的创业者', () => {
  it('triggers when writing at 3:30 AM', () => {
    const entry = makeEntry({
      createdAt: new Date('2026-03-14T03:30:00').toISOString(),
    })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    const found = result.find((a) => a.id === '3am-entrepreneur')
    expect(found).toBeDefined()
    expect(found!.name).toBe('凌晨三点的创业者')
  })

  it('does NOT trigger at 2:59 AM', () => {
    const entry = makeEntry({
      createdAt: new Date('2026-03-14T02:59:00').toISOString(),
    })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === '3am-entrepreneur')).toBeUndefined()
  })

  it('does NOT trigger at 5:00 AM', () => {
    const entry = makeEntry({
      createdAt: new Date('2026-03-14T05:00:00').toISOString(),
    })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === '3am-entrepreneur')).toBeUndefined()
  })

  it('does NOT trigger if already unlocked', () => {
    const entry = makeEntry({
      createdAt: new Date('2026-03-14T03:30:00').toISOString(),
    })
    const result = checkAchievements(
      makeContext({
        currentEntry: entry,
        allEntries: [entry],
        unlockedIds: new Set(['3am-entrepreneur']),
      })
    )
    expect(result.find((a) => a.id === '3am-entrepreneur')).toBeUndefined()
  })
})

// ─── 连续七天的坦诚 ─────────────────────────────────────────

describe('Achievement: 连续七天的坦诚', () => {
  it('triggers at exactly 7-day streak', () => {
    const result = checkAchievements(makeContext({ writingStreak: 7 }))
    expect(result.find((a) => a.id === '7-day-streak')).toBeDefined()
  })

  it('does NOT trigger at 6-day streak', () => {
    const result = checkAchievements(makeContext({ writingStreak: 6 }))
    expect(result.find((a) => a.id === '7-day-streak')).toBeUndefined()
  })

  it('triggers at streak > 7', () => {
    const result = checkAchievements(makeContext({ writingStreak: 15 }))
    expect(result.find((a) => a.id === '7-day-streak')).toBeDefined()
  })
})

// ─── 万字长文 ────────────────────────────────────────────────

describe('Achievement: 万字长文', () => {
  it('triggers at exactly 10,000 words', () => {
    const entry = makeEntry({ wordCount: 10000 })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === '10k-words')).toBeDefined()
  })

  it('does NOT trigger at 9,999 words', () => {
    const entry = makeEntry({ wordCount: 9999 })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === '10k-words')).toBeUndefined()
  })
})

// ─── 情绪过山车 ──────────────────────────────────────────────

describe('Achievement: 情绪过山车', () => {
  it('triggers when content has both positive and negative emotions', () => {
    const entry = makeEntry({
      content: '今天真的太开心了！但后来收到拒信，瞬间崩溃了',
    })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === 'mood-rollercoaster')).toBeDefined()
  })

  it('does NOT trigger with only positive emotions', () => {
    const entry = makeEntry({ content: '今天真的太开心了，一切都很顺利' })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === 'mood-rollercoaster')).toBeUndefined()
  })
})

// ─── 第一次说放弃 ────────────────────────────────────────────

describe('Achievement: 第一次说放弃', () => {
  it('triggers on first mention of giving up', () => {
    const entry = makeEntry({ content: '我真的想放弃了' })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === 'first-give-up')).toBeDefined()
  })

  it('does NOT trigger if a previous entry already mentioned giving up', () => {
    const oldEntry = makeEntry({ content: '之前也想过放弃' })
    const newEntry = makeEntry({ content: '又想放弃了' })
    const result = checkAchievements(
      makeContext({ currentEntry: newEntry, allEntries: [oldEntry, newEntry] })
    )
    expect(result.find((a) => a.id === 'first-give-up')).toBeUndefined()
  })

  it('detects English "give up"', () => {
    const entry = makeEntry({ content: 'I want to give up this startup' })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === 'first-give-up')).toBeDefined()
  })

  it('does NOT trigger if already unlocked', () => {
    const entry = makeEntry({ content: '放弃吧' })
    const result = checkAchievements(
      makeContext({
        currentEntry: entry,
        allEntries: [entry],
        unlockedIds: new Set(['first-give-up']),
      })
    )
    expect(result.find((a) => a.id === 'first-give-up')).toBeUndefined()
  })
})

// ─── 但你没有 ────────────────────────────────────────────────

describe('Achievement: 但你没有', () => {
  it('triggers when writing again after a past entry mentioned giving up', () => {
    const pastEntry = makeEntry({ content: '我真的想放弃了' })
    const newEntry = makeEntry({ content: '新的一天，继续前进' })
    const result = checkAchievements(
      makeContext({ currentEntry: newEntry, allEntries: [pastEntry, newEntry] })
    )
    expect(result.find((a) => a.id === 'but-you-didnt')).toBeDefined()
  })

  it('does NOT trigger if current entry also mentions giving up', () => {
    const pastEntry = makeEntry({ content: '想放弃' })
    const newEntry = makeEntry({ content: '还是想放弃' })
    const result = checkAchievements(
      makeContext({ currentEntry: newEntry, allEntries: [pastEntry, newEntry] })
    )
    expect(result.find((a) => a.id === 'but-you-didnt')).toBeUndefined()
  })

  it('does NOT trigger if no past entries mentioned giving up', () => {
    const pastEntry = makeEntry({ content: '开心的一天' })
    const newEntry = makeEntry({ content: '继续努力' })
    const result = checkAchievements(
      makeContext({ currentEntry: newEntry, allEntries: [pastEntry, newEntry] })
    )
    expect(result.find((a) => a.id === 'but-you-didnt')).toBeUndefined()
  })
})

// ─── 硅谷生存者 ──────────────────────────────────────────────

describe('Achievement: 硅谷生存者', () => {
  it('triggers at exactly 100 entries', () => {
    const entries = Array.from({ length: 100 }, (_, i) => makeEntry({ content: `entry ${i}` }))
    const result = checkAchievements(
      makeContext({ currentEntry: entries[99], allEntries: entries })
    )
    expect(result.find((a) => a.id === 'sv-survivor')).toBeDefined()
  })

  it('does NOT trigger at 99 entries', () => {
    const entries = Array.from({ length: 99 }, (_, i) => makeEntry({ content: `entry ${i}` }))
    const result = checkAchievements(
      makeContext({ currentEntry: entries[98], allEntries: entries })
    )
    expect(result.find((a) => a.id === 'sv-survivor')).toBeUndefined()
  })
})

// ─── 压力大师 ────────────────────────────────────────────────

describe('Achievement: 压力大师', () => {
  it('triggers at 100 balloon pops', () => {
    const result = checkAchievements(makeContext({ totalBalloonPops: 100 }))
    expect(result.find((a) => a.id === 'balloon-master')).toBeDefined()
  })

  it('does NOT trigger at 99 pops', () => {
    const result = checkAchievements(makeContext({ totalBalloonPops: 99 }))
    expect(result.find((a) => a.id === 'balloon-master')).toBeUndefined()
  })
})

// ─── 马拉松写手 ──────────────────────────────────────────────

describe('Achievement: 马拉松写手', () => {
  it('triggers when editing spans 2+ hours', () => {
    const created = new Date('2026-03-14T10:00:00')
    const updated = new Date('2026-03-14T12:00:00')
    const entry = makeEntry({
      createdAt: created.toISOString(),
      updatedAt: updated.toISOString(),
    })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === 'marathon-writer')).toBeDefined()
  })

  it('does NOT trigger under 2 hours', () => {
    const created = new Date('2026-03-14T10:00:00')
    const updated = new Date('2026-03-14T11:59:00')
    const entry = makeEntry({
      createdAt: created.toISOString(),
      updatedAt: updated.toISOString(),
    })
    const result = checkAchievements(makeContext({ currentEntry: entry, allEntries: [entry] }))
    expect(result.find((a) => a.id === 'marathon-writer')).toBeUndefined()
  })
})

// ─── getAllAchievementDefs ────────────────────────────────────

describe('getAllAchievementDefs', () => {
  it('hides hidden achievements that are not unlocked', () => {
    const defs = getAllAchievementDefs(new Set())
    const hiddenIds = ['mood-rollercoaster', 'first-give-up', 'but-you-didnt', 'balloon-master', 'night-owl-30', 'marathon-writer']
    for (const id of hiddenIds) {
      expect(defs.find((d) => d.id === id)).toBeUndefined()
    }
  })

  it('shows hidden achievements once unlocked', () => {
    const defs = getAllAchievementDefs(new Set(['mood-rollercoaster', 'balloon-master']))
    expect(defs.find((d) => d.id === 'mood-rollercoaster')).toBeDefined()
    expect(defs.find((d) => d.id === 'balloon-master')).toBeDefined()
  })

  it('always shows non-hidden achievements', () => {
    const defs = getAllAchievementDefs(new Set())
    expect(defs.find((d) => d.id === '3am-entrepreneur')).toBeDefined()
    expect(defs.find((d) => d.id === '7-day-streak')).toBeDefined()
    expect(defs.find((d) => d.id === '10k-words')).toBeDefined()
    expect(defs.find((d) => d.id === 'sv-survivor')).toBeDefined()
  })
})
