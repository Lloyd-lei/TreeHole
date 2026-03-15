import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import { v4 as uuidv4 } from 'uuid'
import type {
  DiaryEntry,
  CreateEntryInput,
  UpdateEntryInput,
  FutureLetter,
  Achievement,
  Story,
  Chapter,
  Slot,
  CreateStoryInput,
  UpdateStoryInput,
  CreateChapterInput,
  UpdateChapterInput,
  CreateSlotInput,
  UpdateSlotInput,
  EntryMedia,
  PipelineState,
  StoryboardData,
  ScreenplayData,
} from '../../shared/types'
import { encrypt, decrypt, isEncryptionReady } from './crypto'

const SCHEMA_VERSION = 5

const DEFAULT_MEDIA = JSON.stringify({ images: [], audio: [], journalCard: null, journalBook: null })

function enc(text: string): string { return isEncryptionReady() ? encrypt(text) : text }
function dec(text: string): string { return isEncryptionReady() ? decrypt(text) : text }

export class DiaryDatabase {
  private db: Database.Database

  constructor(dbPath?: string) {
    const resolvedPath = dbPath ?? path.join(app.getPath('userData'), 'treehole.db')
    this.db = new Database(resolvedPath)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    this.init()
  }

  private init(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS entries (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL,
        content_html TEXT NOT NULL DEFAULT '',
        mood_color TEXT,
        mood_score REAL,
        word_count INTEGER NOT NULL DEFAULT 0,
        is_burned INTEGER NOT NULL DEFAULT 0,
        is_milestone INTEGER NOT NULL DEFAULT 0,
        milestone_type TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS achievements (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT '',
        is_hidden INTEGER NOT NULL DEFAULT 0,
        unlocked_at TEXT
      );

      CREATE TABLE IF NOT EXISTS future_letters (
        id TEXT PRIMARY KEY,
        content TEXT NOT NULL,
        unlock_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        is_opened INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS stories (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        cover_image_url TEXT,
        book_data TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chapters (
        id TEXT PRIMARY KEY,
        story_id TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        content TEXT NOT NULL DEFAULT '',
        content_html TEXT NOT NULL DEFAULT '',
        order_index INTEGER NOT NULL DEFAULT 0,
        media TEXT NOT NULL DEFAULT '${DEFAULT_MEDIA}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS slots (
        id TEXT PRIMARY KEY,
        chapter_id TEXT NOT NULL,
        story_id TEXT NOT NULL,
        raw_content TEXT NOT NULL DEFAULT '',
        raw_content_html TEXT NOT NULL DEFAULT '',
        storyboard_data TEXT,
        screenplay_data TEXT,
        order_index INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE,
        FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS schema_version (
        version INTEGER NOT NULL
      );
    `)

    const versionRow = this.db.prepare('SELECT version FROM schema_version').get() as
      | { version: number }
      | undefined
    if (!versionRow) {
      this.db.prepare('INSERT INTO schema_version (version) VALUES (?)').run(SCHEMA_VERSION)
    }

    this.migrate(versionRow?.version ?? 0)
  }

  private migrate(currentVersion: number): void {
    const hasColumn = (table: string, col: string) => {
      const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
      return cols.some((c) => c.name === col)
    }

    const tableExists = (name: string) => {
      const row = this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name) as any
      return !!row
    }

    if (!hasColumn('entries', 'media')) {
      this.db.exec(`ALTER TABLE entries ADD COLUMN media TEXT NOT NULL DEFAULT '${DEFAULT_MEDIA}'`)
    }

    if (!tableExists('stories')) {
      this.db.exec(`
        CREATE TABLE stories (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL DEFAULT '',
          description TEXT NOT NULL DEFAULT '',
          cover_image_url TEXT,
          book_data TEXT,
          pipeline_state TEXT NOT NULL DEFAULT 'draft',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `)
    }
    if (!tableExists('chapters')) {
      this.db.exec(`
        CREATE TABLE chapters (
          id TEXT PRIMARY KEY,
          story_id TEXT NOT NULL,
          title TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL DEFAULT '',
          content_html TEXT NOT NULL DEFAULT '',
          order_index INTEGER NOT NULL DEFAULT 0,
          media TEXT NOT NULL DEFAULT '${DEFAULT_MEDIA}',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
        );
      `)
    }

    if (!hasColumn('stories', 'book_data')) {
      this.db.exec('ALTER TABLE stories ADD COLUMN book_data TEXT')
    }

    if (!hasColumn('stories', 'pipeline_state')) {
      this.db.exec("ALTER TABLE stories ADD COLUMN pipeline_state TEXT NOT NULL DEFAULT 'draft'")
    }

    if (!tableExists('slots')) {
      this.db.exec(`
        CREATE TABLE slots (
          id TEXT PRIMARY KEY,
          chapter_id TEXT NOT NULL,
          story_id TEXT NOT NULL,
          raw_content TEXT NOT NULL DEFAULT '',
          raw_content_html TEXT NOT NULL DEFAULT '',
          storyboard_data TEXT,
          screenplay_data TEXT,
          order_index INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE,
          FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
        );
      `)
    }

    // v4→v5: migrate existing chapter content into slots
    if (currentVersion < 5) {
      const chaptersWithContent = this.db.prepare(
        "SELECT id, story_id, content, content_html FROM chapters WHERE content != '' AND content IS NOT NULL"
      ).all() as any[]
      const insertSlot = this.db.prepare(
        'INSERT OR IGNORE INTO slots (id, chapter_id, story_id, raw_content, raw_content_html, order_index, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)'
      )
      const now = new Date().toISOString()
      for (const ch of chaptersWithContent) {
        const existingSlot = this.db.prepare('SELECT id FROM slots WHERE chapter_id = ?').get(ch.id) as any
        if (!existingSlot) {
          insertSlot.run(uuidv4(), ch.id, ch.story_id, ch.content, ch.content_html || '', 0, now, now)
        }
      }
    }

    if (currentVersion < SCHEMA_VERSION) {
      this.db.prepare('UPDATE schema_version SET version = ?').run(SCHEMA_VERSION)
    }
  }

  migrateEncryption(): void {
    if (!isEncryptionReady()) return
    const entries = this.db.prepare('SELECT id, title, content, content_html, media FROM entries').all() as any[]
    const encUpdate = this.db.prepare('UPDATE entries SET title = ?, content = ?, content_html = ?, media = ? WHERE id = ?')
    for (const r of entries) {
      if (r.content && !r.content.startsWith('enc:')) {
        encUpdate.run(enc(r.title), enc(r.content), enc(r.content_html), enc(r.media || DEFAULT_MEDIA), r.id)
      }
    }
    const letters = this.db.prepare('SELECT id, content FROM future_letters').all() as any[]
    const letterUpdate = this.db.prepare('UPDATE future_letters SET content = ? WHERE id = ?')
    for (const r of letters) {
      if (r.content && !r.content.startsWith('enc:')) {
        letterUpdate.run(enc(r.content), r.id)
      }
    }
  }

  // ─── Entries ─────────────────────────────────────────

  createEntry(input: CreateEntryInput): DiaryEntry {
    const now = new Date().toISOString()
    const id = uuidv4()
    const wordCount = this.countWords(input.content)

    this.db
      .prepare(
        `INSERT INTO entries (id, title, content, content_html, word_count, tags, is_milestone, milestone_type, media, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        enc(input.title ?? ''),
        enc(input.content),
        enc(input.contentHtml ?? ''),
        wordCount,
        JSON.stringify(input.tags ?? []),
        input.isMilestone ? 1 : 0,
        input.milestoneType ?? null,
        enc(DEFAULT_MEDIA),
        now,
        now
      )

    return this.getEntry(id)!
  }

  getEntry(id: string): DiaryEntry | null {
    const row = this.db.prepare('SELECT * FROM entries WHERE id = ?').get(id) as any
    return row ? this.rowToEntry(row) : null
  }

  getAllEntries(limit = 100, offset = 0): DiaryEntry[] {
    const rows = this.db
      .prepare('SELECT * FROM entries WHERE is_burned = 0 ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?')
      .all(limit, offset) as any[]
    return rows.map((r) => this.rowToEntry(r))
  }

  getBurnedEntries(): DiaryEntry[] {
    const rows = this.db
      .prepare('SELECT * FROM entries WHERE is_burned = 1 ORDER BY created_at DESC, rowid DESC')
      .all() as any[]
    return rows.map((r) => this.rowToEntry(r))
  }

  updateEntry(input: UpdateEntryInput): DiaryEntry | null {
    const existing = this.getEntry(input.id)
    if (!existing) return null

    const now = new Date().toISOString()
    const content = input.content ?? existing.content
    const wordCount = input.content !== undefined ? this.countWords(content) : existing.wordCount

    let media: EntryMedia = existing.media
    if (input.media) {
      media = {
        images: input.media.images ?? existing.media.images,
        audio: input.media.audio ?? existing.media.audio,
        journalCard: input.media.journalCard !== undefined ? input.media.journalCard : existing.media.journalCard,
        journalBook: input.media.journalBook !== undefined ? input.media.journalBook : existing.media.journalBook,
      }
    }

    this.db
      .prepare(
        `UPDATE entries SET
          title = ?, content = ?, content_html = ?, mood_color = ?, mood_score = ?,
          word_count = ?, is_burned = ?, is_milestone = ?, milestone_type = ?,
          tags = ?, media = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        enc(input.title ?? existing.title),
        enc(content),
        enc(input.contentHtml ?? existing.contentHtml),
        input.moodColor !== undefined ? input.moodColor : existing.moodColor,
        input.moodScore !== undefined ? input.moodScore : existing.moodScore,
        wordCount,
        input.isBurned !== undefined ? (input.isBurned ? 1 : 0) : existing.isBurned ? 1 : 0,
        input.isMilestone !== undefined
          ? input.isMilestone
            ? 1
            : 0
          : existing.isMilestone
            ? 1
            : 0,
        input.milestoneType !== undefined ? input.milestoneType : existing.milestoneType,
        input.tags !== undefined ? JSON.stringify(input.tags) : JSON.stringify(existing.tags),
        enc(JSON.stringify(media)),
        now,
        input.id
      )

    return this.getEntry(input.id)
  }

  deleteEntry(id: string): boolean {
    const result = this.db.prepare('DELETE FROM entries WHERE id = ?').run(id)
    return result.changes > 0
  }

  searchEntries(query: string): DiaryEntry[] {
    const pattern = `%${query}%`
    const rows = this.db
      .prepare(
        `SELECT * FROM entries WHERE (content LIKE ? OR title LIKE ?) AND is_burned = 0
         ORDER BY created_at DESC, rowid DESC`
      )
      .all(pattern, pattern) as any[]
    return rows.map((r) => this.rowToEntry(r))
  }

  getEntryCount(): number {
    const row = this.db.prepare('SELECT COUNT(*) as count FROM entries').get() as any
    return row.count
  }

  getEntriesForDateRange(startDate: string, endDate: string): DiaryEntry[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM entries WHERE created_at >= ? AND created_at <= ? AND is_burned = 0
         ORDER BY created_at DESC, rowid DESC`
      )
      .all(startDate, endDate) as any[]
    return rows.map((r) => this.rowToEntry(r))
  }

  getWritingStreak(): number {
    const rows = this.db
      .prepare(
        `SELECT DISTINCT DATE(created_at) as day FROM entries
         WHERE is_burned = 0 ORDER BY day DESC`
      )
      .all() as { day: string }[]

    if (rows.length === 0) return 0

    let streak = 1
    for (let i = 1; i < rows.length; i++) {
      const prev = new Date(rows[i - 1].day)
      const curr = new Date(rows[i].day)
      const diffDays = (prev.getTime() - curr.getTime()) / (1000 * 60 * 60 * 24)
      if (diffDays === 1) {
        streak++
      } else {
        break
      }
    }
    return streak
  }

  // ─── Achievements ────────────────────────────────────

  getAchievements(): Achievement[] {
    const rows = this.db.prepare('SELECT * FROM achievements ORDER BY unlocked_at DESC').all() as any[]
    return rows.map((r) => this.rowToAchievement(r))
  }

  getAchievement(id: string): Achievement | null {
    const row = this.db.prepare('SELECT * FROM achievements WHERE id = ?').get(id) as any
    return row ? this.rowToAchievement(row) : null
  }

  unlockAchievement(
    id: string,
    name: string,
    description: string,
    icon: string,
    isHidden: boolean
  ): Achievement {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT OR IGNORE INTO achievements (id, name, description, icon, is_hidden, unlocked_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, name, description, icon, isHidden ? 1 : 0, now)
    return this.getAchievement(id)!
  }

  isAchievementUnlocked(id: string): boolean {
    const row = this.db
      .prepare('SELECT unlocked_at FROM achievements WHERE id = ?')
      .get(id) as any
    return row?.unlocked_at != null
  }

  // ─── Future Letters ──────────────────────────────────

  createFutureLetter(content: string, unlockDate: string): FutureLetter {
    const id = uuidv4()
    const now = new Date().toISOString()
    this.db
      .prepare(
        'INSERT INTO future_letters (id, content, unlock_date, created_at) VALUES (?, ?, ?, ?)'
      )
      .run(id, enc(content), unlockDate, now)
    return this.getFutureLetter(id)!
  }

  getFutureLetter(id: string): FutureLetter | null {
    const row = this.db.prepare('SELECT * FROM future_letters WHERE id = ?').get(id) as any
    return row ? this.rowToFutureLetter(row) : null
  }

  getAllFutureLetters(): FutureLetter[] {
    const rows = this.db
      .prepare('SELECT * FROM future_letters ORDER BY unlock_date ASC')
      .all() as any[]
    return rows.map((r) => this.rowToFutureLetter(r))
  }

  openFutureLetter(id: string): FutureLetter | null {
    this.db.prepare('UPDATE future_letters SET is_opened = 1 WHERE id = ?').run(id)
    return this.getFutureLetter(id)
  }

  getUnlockableLetters(): FutureLetter[] {
    const now = new Date().toISOString()
    const rows = this.db
      .prepare(
        'SELECT * FROM future_letters WHERE unlock_date <= ? AND is_opened = 0 ORDER BY unlock_date ASC'
      )
      .all(now) as any[]
    return rows.map((r) => this.rowToFutureLetter(r))
  }

  // ─── Settings ────────────────────────────────────────

  getSetting(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as any
    return row?.value ?? null
  }

  setSetting(key: string, value: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
      .run(key, value)
  }

  // ─── Helpers ─────────────────────────────────────────

  private countWords(text: string): number {
    const cleaned = text.replace(/<[^>]*>/g, '').trim()
    if (!cleaned) return 0
    const cjkChars = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g)?.length ?? 0
    const latinWords = cleaned
      .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 0).length
    return cjkChars + latinWords
  }

  private rowToEntry(row: any): DiaryEntry {
    let media: EntryMedia = { images: [], audio: [], journalCard: null, journalBook: null }
    try {
      const raw = dec(row.media || DEFAULT_MEDIA)
      media = JSON.parse(raw)
      if (!media.journalBook) media.journalBook = null
    } catch { /* use default */ }

    return {
      id: row.id,
      title: dec(row.title),
      content: dec(row.content),
      contentHtml: dec(row.content_html),
      moodColor: row.mood_color,
      moodScore: row.mood_score,
      wordCount: row.word_count,
      isBurned: row.is_burned === 1,
      isMilestone: row.is_milestone === 1,
      milestoneType: row.milestone_type,
      tags: JSON.parse(row.tags),
      media,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  private rowToAchievement(row: any): Achievement {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      icon: row.icon,
      isHidden: row.is_hidden === 1,
      unlockedAt: row.unlocked_at,
    }
  }

  private rowToFutureLetter(row: any): FutureLetter {
    return {
      id: row.id,
      content: dec(row.content),
      unlockDate: row.unlock_date,
      createdAt: row.created_at,
      isOpened: row.is_opened === 1,
    }
  }

  // ─── Stories ─────────────────────────────────────────

  createStory(input: CreateStoryInput): Story {
    const id = uuidv4()
    const now = new Date().toISOString()
    this.db.prepare(
      'INSERT INTO stories (id, title, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, enc(input.title), enc(input.description ?? ''), now, now)
    return this.getStory(id)!
  }

  getStory(id: string): Story | null {
    const row = this.db.prepare('SELECT * FROM stories WHERE id = ?').get(id) as any
    return row ? this.rowToStory(row) : null
  }

  getAllStories(): Story[] {
    const rows = this.db.prepare('SELECT * FROM stories ORDER BY updated_at DESC').all() as any[]
    return rows.map((r) => this.rowToStory(r))
  }

  updateStory(input: UpdateStoryInput): Story | null {
    const existing = this.getStory(input.id)
    if (!existing) return null
    const now = new Date().toISOString()
    const bookData = input.bookData !== undefined ? input.bookData : existing.bookData
    this.db.prepare(
      'UPDATE stories SET title = ?, description = ?, cover_image_url = ?, book_data = ?, pipeline_state = ?, updated_at = ? WHERE id = ?'
    ).run(
      enc(input.title ?? existing.title),
      enc(input.description ?? existing.description),
      input.coverImageUrl !== undefined ? input.coverImageUrl : existing.coverImageUrl,
      bookData ? enc(JSON.stringify(bookData)) : null,
      input.pipelineState ?? existing.pipelineState,
      now,
      input.id
    )
    return this.getStory(input.id)
  }

  deleteStory(id: string): boolean {
    const result = this.db.prepare('DELETE FROM stories WHERE id = ?').run(id)
    return result.changes > 0
  }

  // ─── Chapters ───────────────────────────────────────

  createChapter(input: CreateChapterInput): Chapter {
    const id = uuidv4()
    const now = new Date().toISOString()
    const maxOrder = (this.db.prepare(
      'SELECT MAX(order_index) as mx FROM chapters WHERE story_id = ?'
    ).get(input.storyId) as any)?.mx ?? -1
    const orderIndex = input.orderIndex ?? (maxOrder + 1)
    this.db.prepare(
      'INSERT INTO chapters (id, story_id, title, content, content_html, order_index, media, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, input.storyId, enc(input.title ?? ''), enc(input.content ?? ''), enc(''), orderIndex, enc(DEFAULT_MEDIA), now, now)
    this.db.prepare('UPDATE stories SET updated_at = ? WHERE id = ?').run(now, input.storyId)
    return this.getChapter(id)!
  }

  getChapter(id: string): Chapter | null {
    const row = this.db.prepare('SELECT * FROM chapters WHERE id = ?').get(id) as any
    return row ? this.rowToChapter(row) : null
  }

  getChaptersByStory(storyId: string): Chapter[] {
    const rows = this.db.prepare(
      'SELECT * FROM chapters WHERE story_id = ? ORDER BY order_index ASC'
    ).all(storyId) as any[]
    return rows.map((r) => this.rowToChapter(r))
  }

  updateChapter(input: UpdateChapterInput): Chapter | null {
    const existing = this.getChapter(input.id)
    if (!existing) return null
    const now = new Date().toISOString()
    const content = input.content ?? existing.content

    let media: EntryMedia = existing.media
    if (input.media) {
      media = {
        images: input.media.images ?? existing.media.images,
        audio: input.media.audio ?? existing.media.audio,
        journalCard: input.media.journalCard !== undefined ? input.media.journalCard : existing.media.journalCard,
        journalBook: input.media.journalBook !== undefined ? input.media.journalBook : existing.media.journalBook,
      }
    }

    this.db.prepare(
      `UPDATE chapters SET title = ?, content = ?, content_html = ?, order_index = ?, media = ?, updated_at = ? WHERE id = ?`
    ).run(
      enc(input.title ?? existing.title),
      enc(content),
      enc(input.contentHtml ?? existing.contentHtml),
      input.orderIndex ?? existing.orderIndex,
      enc(JSON.stringify(media)),
      now,
      input.id
    )
    this.db.prepare('UPDATE stories SET updated_at = ? WHERE id = ?').run(now, existing.storyId)
    return this.getChapter(input.id)
  }

  deleteChapter(id: string): boolean {
    const ch = this.getChapter(id)
    const result = this.db.prepare('DELETE FROM chapters WHERE id = ?').run(id)
    if (ch) {
      this.db.prepare('UPDATE stories SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), ch.storyId)
    }
    return result.changes > 0
  }

  reorderChapters(storyId: string, orderedIds: string[]): void {
    const stmt = this.db.prepare('UPDATE chapters SET order_index = ? WHERE id = ? AND story_id = ?')
    orderedIds.forEach((id, i) => stmt.run(i, id, storyId))
  }

  // ─── Slots ──────────────────────────────────────────

  createSlot(input: CreateSlotInput): Slot {
    const id = uuidv4()
    const now = new Date().toISOString()
    const maxOrder = (this.db.prepare(
      'SELECT MAX(order_index) as mx FROM slots WHERE chapter_id = ?'
    ).get(input.chapterId) as any)?.mx ?? -1
    const orderIndex = input.orderIndex ?? (maxOrder + 1)
    this.db.prepare(
      'INSERT INTO slots (id, chapter_id, story_id, raw_content, raw_content_html, order_index, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, input.chapterId, input.storyId, enc(input.rawContent ?? ''), enc(input.rawContentHtml ?? ''), orderIndex, now, now)
    return this.getSlot(id)!
  }

  getSlot(id: string): Slot | null {
    const row = this.db.prepare('SELECT * FROM slots WHERE id = ?').get(id) as any
    return row ? this.rowToSlot(row) : null
  }

  getSlotsByChapter(chapterId: string): Slot[] {
    const rows = this.db.prepare(
      'SELECT * FROM slots WHERE chapter_id = ? ORDER BY order_index ASC'
    ).all(chapterId) as any[]
    return rows.map((r) => this.rowToSlot(r))
  }

  getSlotsByStory(storyId: string): Slot[] {
    const rows = this.db.prepare(
      `SELECT s.* FROM slots s
       JOIN chapters c ON s.chapter_id = c.id
       WHERE s.story_id = ?
       ORDER BY c.order_index ASC, s.order_index ASC`
    ).all(storyId) as any[]
    return rows.map((r) => this.rowToSlot(r))
  }

  updateSlot(input: UpdateSlotInput): Slot | null {
    const existing = this.getSlot(input.id)
    if (!existing) return null
    const now = new Date().toISOString()
    const sbData = input.storyboardData !== undefined ? input.storyboardData : existing.storyboardData
    const spData = input.screenplayData !== undefined ? input.screenplayData : existing.screenplayData
    this.db.prepare(
      'UPDATE slots SET raw_content = ?, raw_content_html = ?, storyboard_data = ?, screenplay_data = ?, order_index = ?, updated_at = ? WHERE id = ?'
    ).run(
      enc(input.rawContent ?? existing.rawContent),
      enc(input.rawContentHtml ?? existing.rawContentHtml),
      sbData ? enc(JSON.stringify(sbData)) : null,
      spData ? enc(JSON.stringify(spData)) : null,
      input.orderIndex ?? existing.orderIndex,
      now,
      input.id
    )
    return this.getSlot(input.id)
  }

  deleteSlot(id: string): boolean {
    const result = this.db.prepare('DELETE FROM slots WHERE id = ?').run(id)
    return result.changes > 0
  }

  reorderSlots(chapterId: string, orderedIds: string[]): void {
    const stmt = this.db.prepare('UPDATE slots SET order_index = ? WHERE id = ? AND chapter_id = ?')
    orderedIds.forEach((id, i) => stmt.run(i, id, chapterId))
  }

  private rowToSlot(row: any): Slot {
    let storyboardData: StoryboardData | null = null
    let screenplayData: ScreenplayData | null = null
    try { if (row.storyboard_data) storyboardData = JSON.parse(dec(row.storyboard_data)) } catch { /* */ }
    try { if (row.screenplay_data) screenplayData = JSON.parse(dec(row.screenplay_data)) } catch { /* */ }
    return {
      id: row.id,
      chapterId: row.chapter_id,
      storyId: row.story_id,
      rawContent: dec(row.raw_content),
      rawContentHtml: dec(row.raw_content_html),
      storyboardData,
      screenplayData,
      orderIndex: row.order_index,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  private rowToStory(row: any): Story {
    let bookData = null
    try {
      if (row.book_data) bookData = JSON.parse(dec(row.book_data))
    } catch { /* use null */ }
    return {
      id: row.id,
      title: dec(row.title),
      description: dec(row.description),
      coverImageUrl: row.cover_image_url,
      bookData,
      pipelineState: (row.pipeline_state as PipelineState) || 'draft',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  private rowToChapter(row: any): Chapter {
    let media: EntryMedia = { images: [], audio: [], journalCard: null, journalBook: null }
    try {
      media = JSON.parse(dec(row.media || DEFAULT_MEDIA))
      if (!media.journalBook) media.journalBook = null
    } catch { /* use default */ }
    return {
      id: row.id,
      storyId: row.story_id,
      title: dec(row.title),
      content: dec(row.content),
      contentHtml: dec(row.content_html),
      orderIndex: row.order_index,
      media,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  close(): void {
    this.db.close()
  }
}
