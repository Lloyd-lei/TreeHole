/**
 * Shared types used by both Electron main process and React renderer.
 */

// ─── Diary Entry ─────────────────────────────────────────────

export interface VisualStyleGuide {
  artStyle: string
  colorPalette: string[]
  illustrationMood: string
}

export interface BookPanel {
  panelIndex: number
  content: string
  illustration: string | null
  illustrationPrompt: string
  marginDoodle: string | null
}

export interface BookChapter {
  chapterIndex: number
  title: string
  panels: BookPanel[]
  mood: string
  moodScore: number
  moodColor: string
  emotionalTags: string[]
  musicSuggestion: string | null
  fontStyle: 'handwritten' | 'serif' | 'typewriter'
  bgTint: string
  reflection: string | null
}

export interface JournalBook {
  title: string
  subtitle: string | null
  styleGuide: VisualStyleGuide
  chapters: BookChapter[]
  coverIllustration: string | null
  generatedAt: string
  narratorVoice: string
}

/** @deprecated Use JournalBook with chapters/panels instead */
export interface BookPage {
  pageIndex: number
  content: string
  illustration: string | null
  fontStyle: 'handwritten' | 'serif' | 'typewriter'
  bgTint: string
  marginDoodle: string | null
  musicSuggestion: string | null
  mood: string
}

export interface EntryMedia {
  images: string[]
  audio: string[]
  journalCard: JournalCardData | null
  journalBook: JournalBook | null
}

export interface JournalCardData {
  mood: string
  haiku: string
  accentEmoji: string
  layoutType: 'classic' | 'minimal' | 'poetic' | 'bold'
  textColor: string
  bgGradient: string
  borderColor: string
  imageUrl: string | null
  generatedAt: string
}

export interface DiaryEntry {
  id: string
  title: string
  content: string
  contentHtml: string
  moodColor: string | null
  moodScore: number | null
  wordCount: number
  isBurned: boolean
  isMilestone: boolean
  milestoneType: MilestoneType | null
  tags: string[]
  media: EntryMedia
  createdAt: string
  updatedAt: string
}

export type MilestoneType = 'funding' | 'launch' | 'pivot' | 'breakthrough' | 'hire' | 'custom'

export interface CreateEntryInput {
  title?: string
  content: string
  contentHtml?: string
  tags?: string[]
  isMilestone?: boolean
  milestoneType?: MilestoneType | null
}

export interface UpdateEntryInput {
  id: string
  title?: string
  content?: string
  contentHtml?: string
  moodColor?: string | null
  moodScore?: number | null
  tags?: string[]
  isBurned?: boolean
  isMilestone?: boolean
  milestoneType?: MilestoneType | null
  media?: Partial<EntryMedia>
}

// ─── Achievement ─────────────────────────────────────────────

export interface Achievement {
  id: string
  name: string
  description: string
  icon: string
  isHidden: boolean
  unlockedAt: string | null
}

export type AchievementId =
  | '3am-entrepreneur'
  | '7-day-streak'
  | '10k-words'
  | 'mood-rollercoaster'
  | 'first-give-up'
  | 'but-you-didnt'
  | 'sv-survivor'
  | 'balloon-master'
  | 'night-owl-30'
  | 'marathon-writer'

// ─── Future Letter ───────────────────────────────────────────

export interface FutureLetter {
  id: string
  content: string
  unlockDate: string
  createdAt: string
  isOpened: boolean
}

// ─── AI ──────────────────────────────────────────────────────

export type AIProviderType = 'openai' | 'ollama' | 'lm-studio' | 'anthropic' | 'custom'

export interface AIProviderConfig {
  type: AIProviderType
  baseUrl?: string
  apiKey?: string
  model?: string
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AIReflection {
  questions: string[]
  moodScore: number
  moodColor: string
  emotionalTags: string[]
  connectionToPast: string | null
}

export interface MoodAnalysis {
  score: number
  color: string
  tags: string[]
}

// ─── Story / Chapter / Slot (Works Pipeline) ────────────

export type PipelineState = 'draft' | 'storyboarding' | 'screenplay' | 'complete'

export interface Story {
  id: string
  title: string
  description: string
  coverImageUrl: string | null
  bookData: JournalBook | null
  pipelineState: PipelineState
  createdAt: string
  updatedAt: string
}

export interface Chapter {
  id: string
  storyId: string
  title: string
  content: string
  contentHtml: string
  orderIndex: number
  media: EntryMedia
  createdAt: string
  updatedAt: string
}

export interface StoryboardData {
  sceneHeading: string
  visualDescription: string
  mood: string[]
  moodScore: number
  moodColor: string
  cameraDirection: string
  musicCue: string
  characters: string[]
  estimatedDuration: number
  transitionIn: string
  transitionOut: string
  confirmed: boolean
}

export interface ScreenplayData {
  sceneNumber: number
  actNumber: number
  formattedScript: string
  dialogues: { character: string; line: string; parenthetical?: string }[]
  actionLines: string[]
  confirmed: boolean
  revision: number
}

export interface Slot {
  id: string
  chapterId: string
  storyId: string
  rawContent: string
  rawContentHtml: string
  storyboardData: StoryboardData | null
  screenplayData: ScreenplayData | null
  orderIndex: number
  createdAt: string
  updatedAt: string
}

export interface CreateSlotInput {
  chapterId: string
  storyId: string
  rawContent?: string
  rawContentHtml?: string
  orderIndex?: number
}

export interface UpdateSlotInput {
  id: string
  rawContent?: string
  rawContentHtml?: string
  storyboardData?: StoryboardData | null
  screenplayData?: ScreenplayData | null
  orderIndex?: number
}

export interface CreateStoryInput {
  title: string
  description?: string
}

export interface UpdateStoryInput {
  id: string
  title?: string
  description?: string
  coverImageUrl?: string | null
  bookData?: JournalBook | null
  pipelineState?: PipelineState
}

export interface CreateChapterInput {
  storyId: string
  title?: string
  content?: string
  orderIndex?: number
}

export interface UpdateChapterInput {
  id: string
  title?: string
  content?: string
  contentHtml?: string
  orderIndex?: number
  media?: Partial<EntryMedia>
}

// ─── Settings ────────────────────────────────────────────────

export type ThemeId = 'prairie' | 'monet' | 'matisse' | 'vermeer' | 'wyeth' | 'dawn'

export interface AppSettings {
  language: 'zh' | 'en' | 'bilingual'
  theme: ThemeId
  aiProvider: AIProviderConfig
  encryptionEnabled: boolean
  soundEnabled: boolean
  ambientSound: string | null
  drunkModeEnabled: boolean
  fontSize: number
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'zh',
  theme: 'prairie',
  aiProvider: {
    type: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-5.4',
  },
  encryptionEnabled: false,
  soundEnabled: false,
  ambientSound: null,
  drunkModeEnabled: false,
  fontSize: 16,
}

// ─── IPC Channel Names ──────────────────────────────────────

export const IPC = {
  DIARY_CREATE: 'diary:create',
  DIARY_UPDATE: 'diary:update',
  DIARY_DELETE: 'diary:delete',
  DIARY_GET: 'diary:get',
  DIARY_GET_ALL: 'diary:getAll',
  DIARY_SEARCH: 'diary:search',

  AI_REFLECT: 'ai:reflect',
  AI_MOOD: 'ai:mood',
  AI_CHAT: 'ai:chat',
  AI_GENERATE_IMAGE: 'ai:generateImage',
  AI_TRANSCRIBE: 'ai:transcribe',
  AI_TTS: 'ai:tts',
  AI_TEST: 'ai:test',
  AI_HAS_ENV_KEY: 'ai:hasEnvKey',

  ACHIEVEMENT_CHECK: 'achievement:check',
  ACHIEVEMENT_GET_ALL: 'achievement:getAll',
  ACHIEVEMENT_UNLOCK: 'achievement:unlock',

  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',

  LETTER_CREATE: 'letter:create',
  LETTER_GET_ALL: 'letter:getAll',
  LETTER_OPEN: 'letter:open',

  AI_DESCRIBE_IMAGE: 'ai:describeImage',
  DIARY_GET_BURNED: 'diary:getBurned',
  DIARY_GET_STREAK: 'diary:getStreak',
  DIARY_GET_COUNT: 'diary:getCount',
  DIARY_GET_DATE_RANGE: 'diary:getDateRange',
  BALLOON_POP: 'balloon:pop',

  EXPORT_MARKDOWN: 'export:markdown',
  EXPORT_JSON: 'export:json',

  MEDIA_READ: 'media:read',

  LETTER_NOTIFY: 'letter:notify',

  STORY_CREATE: 'story:create',
  STORY_GET: 'story:get',
  STORY_GET_ALL: 'story:getAll',
  STORY_UPDATE: 'story:update',
  STORY_DELETE: 'story:delete',
  CHAPTER_CREATE: 'chapter:create',
  CHAPTER_GET: 'chapter:get',
  CHAPTER_GET_ALL: 'chapter:getAll',
  CHAPTER_UPDATE: 'chapter:update',
  CHAPTER_DELETE: 'chapter:delete',
  CHAPTER_REORDER: 'chapter:reorder',

  SLOT_CREATE: 'slot:create',
  SLOT_GET: 'slot:get',
  SLOT_GET_ALL: 'slot:getAll',
  SLOT_UPDATE: 'slot:update',
  SLOT_DELETE: 'slot:delete',
  SLOT_REORDER: 'slot:reorder',
} as const
