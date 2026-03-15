import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { DiaryDatabase } from '../electron/services/database'

let db: DiaryDatabase
let dbPath: string

beforeEach(() => {
  dbPath = path.join(os.tmpdir(), `treehole-test-${Date.now()}.db`)
  db = new DiaryDatabase(dbPath)
})

afterEach(() => {
  db.close()
  try {
    fs.unlinkSync(dbPath)
    fs.unlinkSync(dbPath + '-wal')
    fs.unlinkSync(dbPath + '-shm')
  } catch {
    // cleanup best-effort
  }
})

// ─── Entry CRUD ─────────────────────────────────────────────

describe('DiaryDatabase — Entry CRUD', () => {
  it('creates an entry and retrieves it by id', () => {
    const entry = db.createEntry({ content: '今天开始了新的创业旅程' })

    expect(entry.id).toBeDefined()
    expect(entry.content).toBe('今天开始了新的创业旅程')
    expect(entry.wordCount).toBeGreaterThan(0)
    expect(entry.isBurned).toBe(false)
    expect(entry.tags).toEqual([])
    expect(entry.createdAt).toBeDefined()

    const fetched = db.getEntry(entry.id)
    expect(fetched).toEqual(entry)
  })

  it('creates an entry with all optional fields', () => {
    const entry = db.createEntry({
      title: '融资日',
      content: 'Series A closed!',
      contentHtml: '<p>Series A closed!</p>',
      tags: ['funding', 'milestone'],
      isMilestone: true,
      milestoneType: 'funding',
    })

    expect(entry.title).toBe('融资日')
    expect(entry.tags).toEqual(['funding', 'milestone'])
    expect(entry.isMilestone).toBe(true)
    expect(entry.milestoneType).toBe('funding')
  })

  it('updates an entry', () => {
    const entry = db.createEntry({ content: 'draft' })
    const updated = db.updateEntry({
      id: entry.id,
      content: '今天和投资人聊了很久',
      tags: ['vc', 'meeting'],
    })

    expect(updated!.content).toBe('今天和投资人聊了很久')
    expect(updated!.tags).toEqual(['vc', 'meeting'])
    expect(new Date(updated!.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(entry.updatedAt).getTime()
    )
  })

  it('returns null when updating non-existent entry', () => {
    const result = db.updateEntry({ id: 'non-existent', content: 'nope' })
    expect(result).toBeNull()
  })

  it('deletes an entry', () => {
    const entry = db.createEntry({ content: 'to be deleted' })
    expect(db.deleteEntry(entry.id)).toBe(true)
    expect(db.getEntry(entry.id)).toBeNull()
  })

  it('returns false when deleting non-existent entry', () => {
    expect(db.deleteEntry('ghost')).toBe(false)
  })

  it('lists all non-burned entries in reverse chronological order', () => {
    db.createEntry({ content: 'first' })
    db.createEntry({ content: 'second' })
    db.createEntry({ content: 'third' })

    const all = db.getAllEntries()
    expect(all).toHaveLength(3)
    expect(all[0].content).toBe('third')
    expect(all[2].content).toBe('first')
  })

  it('excludes burned entries from getAllEntries', () => {
    const entry = db.createEntry({ content: 'burn me' })
    db.updateEntry({ id: entry.id, isBurned: true })

    expect(db.getAllEntries()).toHaveLength(0)
    expect(db.getBurnedEntries()).toHaveLength(1)
  })

  it('paginates with limit and offset', () => {
    for (let i = 0; i < 10; i++) {
      db.createEntry({ content: `entry ${i}` })
    }
    const page = db.getAllEntries(3, 2)
    expect(page).toHaveLength(3)
  })
})

// ─── Search ─────────────────────────────────────────────────

describe('DiaryDatabase — Search', () => {
  it('searches entries by content', () => {
    db.createEntry({ content: '今天和YC的合伙人聊了' })
    db.createEntry({ content: '去了一趟斯坦福' })
    db.createEntry({ content: '又见了YC的人' })

    const results = db.searchEntries('YC')
    expect(results).toHaveLength(2)
  })

  it('searches entries by title', () => {
    db.createEntry({ title: 'YC Interview', content: 'nervous' })
    db.createEntry({ title: 'Random day', content: 'nothing' })

    const results = db.searchEntries('YC')
    expect(results).toHaveLength(1)
  })

  it('excludes burned entries from search', () => {
    const entry = db.createEntry({ content: 'secret YC rejection' })
    db.updateEntry({ id: entry.id, isBurned: true })

    expect(db.searchEntries('YC')).toHaveLength(0)
  })

  it('returns empty array for no matches', () => {
    db.createEntry({ content: 'hello world' })
    expect(db.searchEntries('不存在的内容')).toHaveLength(0)
  })
})

// ─── Word Count ─────────────────────────────────────────────

describe('DiaryDatabase — Word Count', () => {
  it('counts Chinese characters correctly', () => {
    const entry = db.createEntry({ content: '今天是个好日子' })
    expect(entry.wordCount).toBe(7)
  })

  it('counts English words correctly', () => {
    const entry = db.createEntry({ content: 'Today is a great day' })
    expect(entry.wordCount).toBe(5)
  })

  it('counts mixed Chinese-English correctly', () => {
    const entry = db.createEntry({ content: '今天去了Stanford见了VC' })
    // 今天去了 = 4 CJK chars, Stanford = 1 word, 见了 = 2 CJK chars, VC = 1 word
    expect(entry.wordCount).toBe(8)
  })

  it('handles empty content', () => {
    const entry = db.createEntry({ content: '' })
    expect(entry.wordCount).toBe(0)
  })

  it('strips HTML tags before counting', () => {
    const entry = db.createEntry({ content: '<p>Hello <strong>world</strong></p>' })
    expect(entry.wordCount).toBe(2)
  })
})

// ─── Writing Streak ─────────────────────────────────────────

describe('DiaryDatabase — Writing Streak', () => {
  it('returns 0 when no entries', () => {
    expect(db.getWritingStreak()).toBe(0)
  })

  it('returns 1 for a single entry', () => {
    db.createEntry({ content: 'day one' })
    expect(db.getWritingStreak()).toBe(1)
  })
})

// ─── Achievements ───────────────────────────────────────────

describe('DiaryDatabase — Achievements', () => {
  it('unlocks and retrieves an achievement', () => {
    const ach = db.unlockAchievement('3am-entrepreneur', '凌晨三点的创业者', '在凌晨3点后写日记', '🌙', false)
    expect(ach.id).toBe('3am-entrepreneur')
    expect(ach.unlockedAt).toBeDefined()
    expect(db.isAchievementUnlocked('3am-entrepreneur')).toBe(true)
  })

  it('does not duplicate when unlocking twice', () => {
    db.unlockAchievement('test', 'Test', 'desc', '🎯', false)
    db.unlockAchievement('test', 'Test', 'desc', '🎯', false)
    expect(db.getAchievements()).toHaveLength(1)
  })

  it('returns false for non-existent achievement', () => {
    expect(db.isAchievementUnlocked('nope')).toBe(false)
  })
})

// ─── Future Letters ─────────────────────────────────────────

describe('DiaryDatabase — Future Letters', () => {
  it('creates and retrieves a future letter', () => {
    const letter = db.createFutureLetter(
      '给一年后的自己：你还在坚持吗？',
      '2027-03-14T00:00:00.000Z'
    )
    expect(letter.content).toBe('给一年后的自己：你还在坚持吗？')
    expect(letter.isOpened).toBe(false)
  })

  it('opens a future letter', () => {
    const letter = db.createFutureLetter('secret', '2020-01-01T00:00:00.000Z')
    const opened = db.openFutureLetter(letter.id)
    expect(opened!.isOpened).toBe(true)
  })

  it('finds unlockable letters based on current date', () => {
    db.createFutureLetter('past letter', '2020-01-01T00:00:00.000Z')
    db.createFutureLetter('future letter', '2099-01-01T00:00:00.000Z')

    const unlockable = db.getUnlockableLetters()
    expect(unlockable).toHaveLength(1)
    expect(unlockable[0].content).toBe('past letter')
  })

  it('excludes already opened letters from unlockable', () => {
    const letter = db.createFutureLetter('old one', '2020-01-01T00:00:00.000Z')
    db.openFutureLetter(letter.id)

    expect(db.getUnlockableLetters()).toHaveLength(0)
  })
})

// ─── Settings ───────────────────────────────────────────────

describe('DiaryDatabase — Settings', () => {
  it('stores and retrieves a setting', () => {
    db.setSetting('theme', 'midnight')
    expect(db.getSetting('theme')).toBe('midnight')
  })

  it('overwrites existing setting', () => {
    db.setSetting('language', 'zh')
    db.setSetting('language', 'en')
    expect(db.getSetting('language')).toBe('en')
  })

  it('returns null for non-existent setting', () => {
    expect(db.getSetting('nonexistent')).toBeNull()
  })
})

// ─── Entry Count ────────────────────────────────────────────

describe('DiaryDatabase — Entry Count', () => {
  it('counts all entries including burned', () => {
    db.createEntry({ content: 'one' })
    const two = db.createEntry({ content: 'two' })
    db.updateEntry({ id: two.id, isBurned: true })
    db.createEntry({ content: 'three' })

    expect(db.getEntryCount()).toBe(3)
  })
})
