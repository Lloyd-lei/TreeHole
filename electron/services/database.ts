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
} from '../../shared/types'

const SCHEMA_VERSION = 2

const DEFAULT_MEDIA = JSON.stringify({ images: [], audio: [], journalCard: null })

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
    if (currentVersion < 2) {
      const cols = this.db.prepare("PRAGMA table_info(entries)").all() as { name: string }[]
      if (!cols.some((c) => c.name === 'media')) {
        this.db.exec(`ALTER TABLE entries ADD COLUMN media TEXT NOT NULL DEFAULT '${DEFAULT_MEDIA}'`)
      }
      this.db.prepare('UPDATE schema_version SET version = ?').run(2)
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
        input.title ?? '',
        input.content,
        input.contentHtml ?? '',
        wordCount,
        JSON.stringify(input.tags ?? []),
        input.isMilestone ? 1 : 0,
        input.milestoneType ?? null,
        DEFAULT_MEDIA,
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

    let media = existing.media
    if (input.media) {
      media = {
        images: input.media.images ?? existing.media.images,
        audio: input.media.audio ?? existing.media.audio,
        journalCard: input.media.journalCard !== undefined ? input.media.journalCard : existing.media.journalCard,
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
        input.title ?? existing.title,
        content,
        input.contentHtml ?? existing.contentHtml,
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
        JSON.stringify(media),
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
      .run(id, content, unlockDate, now)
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
    let media = { images: [], audio: [], journalCard: null }
    try { media = JSON.parse(row.media || DEFAULT_MEDIA) } catch { /* use default */ }

    return {
      id: row.id,
      title: row.title,
      content: row.content,
      contentHtml: row.content_html,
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
      content: row.content,
      unlockDate: row.unlock_date,
      createdAt: row.created_at,
      isOpened: row.is_opened === 1,
    }
  }

  close(): void {
    this.db.close()
  }
}
