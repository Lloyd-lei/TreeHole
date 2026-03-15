import type { TreeHoleAPI } from '../electron/preload'

declare global {
  interface Window {
    api: TreeHoleAPI
  }
}

export type { TreeHoleAPI }
export type {
  DiaryEntry,
  CreateEntryInput,
  UpdateEntryInput,
  Achievement,
  FutureLetter,
  AppSettings,
  AIProviderConfig,
  AIReflection,
  MoodAnalysis,
  AchievementId,
  MilestoneType,
  AIProviderType,
  ThemeId,
  Story,
  Chapter,
  CreateStoryInput,
  UpdateStoryInput,
  CreateChapterInput,
  UpdateChapterInput,
  EntryMedia,
  JournalCardData,
  BookPage,
  JournalBook,
} from '../shared/types'
