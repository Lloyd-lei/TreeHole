import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { DiaryDatabase } from '../electron/services/database'
import type { StoryboardData, ScreenplayData } from '../shared/types'

let db: DiaryDatabase
let dbPath: string

beforeEach(() => {
  dbPath = path.join(os.tmpdir(), `treehole-slots-test-${Date.now()}.db`)
  db = new DiaryDatabase(dbPath)
})

afterEach(() => {
  db.close()
  try {
    fs.unlinkSync(dbPath)
    fs.unlinkSync(dbPath + '-wal')
    fs.unlinkSync(dbPath + '-shm')
  } catch { /* cleanup best-effort */ }
})

function createTestStoryAndChapter(orderIndex = 0) {
  const story = db.createStory({ title: '测试故事' })
  const chapter = db.createChapter({ storyId: story.id, title: `章节 ${orderIndex}` })
  return { story, chapter }
}

// ─── Slot CRUD ──────────────────────────────────────────

describe('Slots — CRUD', () => {
  it('creates a slot and retrieves it by id', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({
      chapterId: chapter.id,
      storyId: story.id,
      rawContent: '在 Denny\'s 写下第一行代码',
      rawContentHtml: '<p>在 Denny\'s 写下第一行代码</p>',
    })

    expect(slot.id).toBeDefined()
    expect(slot.chapterId).toBe(chapter.id)
    expect(slot.storyId).toBe(story.id)
    expect(slot.rawContent).toBe('在 Denny\'s 写下第一行代码')
    expect(slot.rawContentHtml).toContain('<p>')
    expect(slot.orderIndex).toBe(0)
    expect(slot.storyboardData).toBeNull()
    expect(slot.screenplayData).toBeNull()

    const fetched = db.getSlot(slot.id)
    expect(fetched).toEqual(slot)
  })

  it('auto-increments orderIndex within a chapter', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const s1 = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'slot 1' })
    const s2 = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'slot 2' })
    const s3 = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'slot 3' })

    expect(s1.orderIndex).toBe(0)
    expect(s2.orderIndex).toBe(1)
    expect(s3.orderIndex).toBe(2)
  })

  it('respects explicit orderIndex', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'explicit', orderIndex: 5 })
    expect(slot.orderIndex).toBe(5)
  })

  it('updates a slot rawContent', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'draft' })
    const updated = db.updateSlot({ id: slot.id, rawContent: '最终版本' })

    expect(updated!.rawContent).toBe('最终版本')
    expect(new Date(updated!.updatedAt).getTime()).toBeGreaterThanOrEqual(new Date(slot.updatedAt).getTime())
  })

  it('returns null when updating non-existent slot', () => {
    expect(db.updateSlot({ id: 'ghost' })).toBeNull()
  })

  it('deletes a slot', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'delete me' })
    expect(db.deleteSlot(slot.id)).toBe(true)
    expect(db.getSlot(slot.id)).toBeNull()
  })

  it('returns false when deleting non-existent slot', () => {
    expect(db.deleteSlot('ghost')).toBe(false)
  })

  it('gets all slots by chapter in order', () => {
    const { story, chapter } = createTestStoryAndChapter()
    db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'first' })
    db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'second' })
    db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'third' })

    const slots = db.getSlotsByChapter(chapter.id)
    expect(slots).toHaveLength(3)
    expect(slots[0].rawContent).toBe('first')
    expect(slots[1].rawContent).toBe('second')
    expect(slots[2].rawContent).toBe('third')
  })

  it('reorders slots within a chapter', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const s1 = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'A' })
    const s2 = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'B' })
    const s3 = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'C' })

    db.reorderSlots(chapter.id, [s3.id, s1.id, s2.id])
    const reordered = db.getSlotsByChapter(chapter.id)
    expect(reordered[0].rawContent).toBe('C')
    expect(reordered[1].rawContent).toBe('A')
    expect(reordered[2].rawContent).toBe('B')
  })
})

// ─── Cross-chapter ordering ─────────────────────────────

describe('Slots — Cross-Chapter Ordering', () => {
  it('returns slots in chapter-order then slot-order for getSlotsByStory', () => {
    const story = db.createStory({ title: '多章节故事' })
    const ch1 = db.createChapter({ storyId: story.id, title: '第一章', orderIndex: 0 })
    const ch2 = db.createChapter({ storyId: story.id, title: '第二章', orderIndex: 1 })
    const ch3 = db.createChapter({ storyId: story.id, title: '第三章', orderIndex: 2 })

    db.createSlot({ chapterId: ch1.id, storyId: story.id, rawContent: 'ch1-slot0' })
    db.createSlot({ chapterId: ch1.id, storyId: story.id, rawContent: 'ch1-slot1' })
    db.createSlot({ chapterId: ch2.id, storyId: story.id, rawContent: 'ch2-slot0' })
    db.createSlot({ chapterId: ch2.id, storyId: story.id, rawContent: 'ch2-slot1' })
    db.createSlot({ chapterId: ch2.id, storyId: story.id, rawContent: 'ch2-slot2' })
    db.createSlot({ chapterId: ch3.id, storyId: story.id, rawContent: 'ch3-slot0' })

    const all = db.getSlotsByStory(story.id)
    expect(all).toHaveLength(6)
    expect(all.map((s) => s.rawContent)).toEqual([
      'ch1-slot0', 'ch1-slot1',
      'ch2-slot0', 'ch2-slot1', 'ch2-slot2',
      'ch3-slot0',
    ])
  })

  it('handles chapters with reversed order_index correctly', () => {
    const story = db.createStory({ title: '反序章节' })
    const chLast = db.createChapter({ storyId: story.id, title: '结局', orderIndex: 2 })
    const chFirst = db.createChapter({ storyId: story.id, title: '开头', orderIndex: 0 })

    db.createSlot({ chapterId: chLast.id, storyId: story.id, rawContent: 'ending' })
    db.createSlot({ chapterId: chFirst.id, storyId: story.id, rawContent: 'beginning' })

    const all = db.getSlotsByStory(story.id)
    expect(all[0].rawContent).toBe('beginning')
    expect(all[1].rawContent).toBe('ending')
  })
})

// ─── Storyboard data persistence ────────────────────────

describe('Slots — StoryboardData Persistence', () => {
  it('saves and retrieves storyboard data as JSON', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'scene text' })

    const sbData: StoryboardData = {
      sceneHeading: 'INT. GARAGE - NIGHT',
      visualDescription: 'A dark garage illuminated by a single monitor',
      mood: ['determined', 'anxious'],
      moodScore: 0.8,
      moodColor: '#c49a3a',
      cameraDirection: 'WIDE -> PUSH IN',
      musicCue: 'ambient',
      characters: ['narrator', 'Kevin'],
      estimatedDuration: 45,
      transitionIn: 'CUT FROM BLACK',
      transitionOut: 'DISSOLVE TO',
      confirmed: false,
    }

    const updated = db.updateSlot({ id: slot.id, storyboardData: sbData })
    expect(updated!.storyboardData).toEqual(sbData)

    const fetched = db.getSlot(slot.id)
    expect(fetched!.storyboardData!.sceneHeading).toBe('INT. GARAGE - NIGHT')
    expect(fetched!.storyboardData!.mood).toEqual(['determined', 'anxious'])
    expect(fetched!.storyboardData!.characters).toEqual(['narrator', 'Kevin'])
    expect(fetched!.storyboardData!.confirmed).toBe(false)
  })

  it('can set storyboardData to null to clear it', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'text' })
    db.updateSlot({ id: slot.id, storyboardData: { sceneHeading: 'test', visualDescription: '', mood: [], moodScore: 0, moodColor: '#000', cameraDirection: '', musicCue: '', characters: [], estimatedDuration: 0, transitionIn: '', transitionOut: '', confirmed: false } })
    db.updateSlot({ id: slot.id, storyboardData: null })
    const fetched = db.getSlot(slot.id)
    expect(fetched!.storyboardData).toBeNull()
  })

  it('updates confirmed flag independently', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'text' })
    const sbData: StoryboardData = {
      sceneHeading: 'EXT. FIELD', visualDescription: 'open field', mood: ['calm'], moodScore: 0.3,
      moodColor: '#4a8', cameraDirection: 'AERIAL', musicCue: 'folk', characters: [],
      estimatedDuration: 20, transitionIn: 'FADE IN', transitionOut: 'CUT', confirmed: false,
    }
    db.updateSlot({ id: slot.id, storyboardData: sbData })
    db.updateSlot({ id: slot.id, storyboardData: { ...sbData, confirmed: true } })

    const fetched = db.getSlot(slot.id)
    expect(fetched!.storyboardData!.confirmed).toBe(true)
  })
})

// ─── Screenplay data persistence ────────────────────────

describe('Slots — ScreenplayData Persistence', () => {
  it('saves and retrieves screenplay data as JSON', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'dialogue scene' })

    const spData: ScreenplayData = {
      sceneNumber: 1,
      actNumber: 1,
      formattedScript: 'INT. GARAGE - NIGHT\n\nKevin types furiously.',
      dialogues: [
        { character: 'KEVIN', line: '如果明天就死了，至少我们试过了。', parenthetical: '头也不抬' },
      ],
      actionLines: ['Kevin types on his laptop', 'The screen glow illuminates his face'],
      confirmed: false,
      revision: 1,
    }

    db.updateSlot({ id: slot.id, screenplayData: spData })
    const fetched = db.getSlot(slot.id)

    expect(fetched!.screenplayData!.sceneNumber).toBe(1)
    expect(fetched!.screenplayData!.dialogues).toHaveLength(1)
    expect(fetched!.screenplayData!.dialogues[0].character).toBe('KEVIN')
    expect(fetched!.screenplayData!.dialogues[0].parenthetical).toBe('头也不抬')
    expect(fetched!.screenplayData!.actionLines).toHaveLength(2)
    expect(fetched!.screenplayData!.revision).toBe(1)
  })

  it('increments revision on copilot edit', () => {
    const { story, chapter } = createTestStoryAndChapter()
    const slot = db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'text' })

    const v1: ScreenplayData = {
      sceneNumber: 1, actNumber: 1, formattedScript: 'v1', dialogues: [], actionLines: ['action v1'], confirmed: false, revision: 1,
    }
    db.updateSlot({ id: slot.id, screenplayData: v1 })

    const v2: ScreenplayData = { ...v1, formattedScript: 'v2', actionLines: ['action v2'], revision: 2 }
    db.updateSlot({ id: slot.id, screenplayData: v2 })

    const fetched = db.getSlot(slot.id)
    expect(fetched!.screenplayData!.revision).toBe(2)
    expect(fetched!.screenplayData!.formattedScript).toBe('v2')
  })
})

// ─── Pipeline state ─────────────────────────────────────

describe('Story — Pipeline State', () => {
  it('creates story with default pipeline state "draft"', () => {
    const story = db.createStory({ title: '新作品' })
    expect(story.pipelineState).toBe('draft')
  })

  it('updates pipeline state to storyboarding', () => {
    const story = db.createStory({ title: '测试' })
    const updated = db.updateStory({ id: story.id, pipelineState: 'storyboarding' })
    expect(updated!.pipelineState).toBe('storyboarding')
  })

  it('updates pipeline state through full progression', () => {
    const story = db.createStory({ title: '全流程' })

    db.updateStory({ id: story.id, pipelineState: 'storyboarding' })
    expect(db.getStory(story.id)!.pipelineState).toBe('storyboarding')

    db.updateStory({ id: story.id, pipelineState: 'screenplay' })
    expect(db.getStory(story.id)!.pipelineState).toBe('screenplay')

    db.updateStory({ id: story.id, pipelineState: 'complete' })
    expect(db.getStory(story.id)!.pipelineState).toBe('complete')
  })
})

// ─── Migration: chapter content → slot ──────────────────

describe('Slots — Migration from Chapter Content', () => {
  it('new chapters start with no slots (v5 schema — content managed via slots API)', () => {
    const story = db.createStory({ title: '新故事' })
    const chapter = db.createChapter({ storyId: story.id, title: '新章节' })
    db.updateChapter({ id: chapter.id, content: '内容通过旧API写入', contentHtml: '<p>内容通过旧API写入</p>' })

    const slots = db.getSlotsByChapter(chapter.id)
    // In v5, chapters created via the slot API don't auto-generate slots from chapter.content.
    // Migration only applies to pre-existing v4 data. Since this is a fresh v5 db, no migration needed.
    // Slots are created explicitly via createSlot.
    expect(slots.length).toBe(0)
  })

  it('explicitly created slots persist alongside chapter', () => {
    const story = db.createStory({ title: '故事' })
    const chapter = db.createChapter({ storyId: story.id, title: '章节' })
    db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: '手动创建的slot' })

    const slots = db.getSlotsByChapter(chapter.id)
    expect(slots).toHaveLength(1)
    expect(slots[0].rawContent).toBe('手动创建的slot')
  })

  it('reopening database does not create duplicate slots', () => {
    const story = db.createStory({ title: '故事' })
    const chapter = db.createChapter({ storyId: story.id, title: '章节' })
    db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: '内容' })

    const before = db.getSlotsByChapter(chapter.id)
    const db2 = new DiaryDatabase(dbPath)
    const after = db2.getSlotsByChapter(chapter.id)
    db2.close()

    expect(after.length).toBe(before.length)
  })
})

// ─── Cascade delete ─────────────────────────────────────

describe('Slots — Cascade Delete', () => {
  it('deletes slots when chapter is deleted', () => {
    const { story, chapter } = createTestStoryAndChapter()
    db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'will be deleted' })
    db.createSlot({ chapterId: chapter.id, storyId: story.id, rawContent: 'also deleted' })

    expect(db.getSlotsByChapter(chapter.id)).toHaveLength(2)
    db.deleteChapter(chapter.id)
    expect(db.getSlotsByChapter(chapter.id)).toHaveLength(0)
  })

  it('deletes slots when story is deleted', () => {
    const story = db.createStory({ title: '即将删除' })
    const ch = db.createChapter({ storyId: story.id })
    db.createSlot({ chapterId: ch.id, storyId: story.id, rawContent: 'gone' })

    db.deleteStory(story.id)
    expect(db.getSlotsByStory(story.id)).toHaveLength(0)
  })
})
