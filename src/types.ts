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
  Slot,
  StoryboardData,
  ScreenplayData,
  PipelineState,
  CreateStoryInput,
  UpdateStoryInput,
  CreateChapterInput,
  UpdateChapterInput,
  CreateSlotInput,
  UpdateSlotInput,
  EntryMedia,
  JournalCardData,
  BookPage,
  BookPanel,
  BookChapter,
  VisualStyleGuide,
  JournalBook,
} from '../shared/types'
