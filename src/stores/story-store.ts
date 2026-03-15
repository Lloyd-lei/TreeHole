import { create } from 'zustand'
import type { Story, Chapter, CreateStoryInput, UpdateStoryInput, CreateChapterInput, UpdateChapterInput } from '../types'

interface StoryState {
  stories: Story[]
  activeStoryId: string | null
  chapters: Chapter[]
  activeChapterId: string | null
  isLoading: boolean

  loadStories: () => Promise<void>
  createStory: (input: CreateStoryInput) => Promise<Story>
  updateStory: (input: UpdateStoryInput) => Promise<void>
  deleteStory: (id: string) => Promise<void>
  setActiveStory: (id: string | null) => Promise<void>
  loadChapters: (storyId: string) => Promise<void>
  createChapter: (input: CreateChapterInput) => Promise<Chapter>
  updateChapter: (input: UpdateChapterInput) => Promise<void>
  deleteChapter: (id: string) => Promise<void>
  setActiveChapter: (id: string | null) => void
  reorderChapters: (storyId: string, orderedIds: string[]) => Promise<void>
}

export const useStoryStore = create<StoryState>((set, get) => ({
  stories: [],
  activeStoryId: null,
  chapters: [],
  activeChapterId: null,
  isLoading: false,

  loadStories: async () => {
    set({ isLoading: true })
    const stories = await window.api.stories.getAll()
    set({ stories, isLoading: false })
  },

  createStory: async (input) => {
    const story = await window.api.stories.create(input)
    set((s) => ({ stories: [story, ...s.stories], activeStoryId: story.id }))
    return story
  },

  updateStory: async (input) => {
    const updated = await window.api.stories.update(input)
    if (!updated) return
    set((s) => ({
      stories: s.stories.map((st) => (st.id === updated.id ? updated : st)),
    }))
  },

  deleteStory: async (id) => {
    await window.api.stories.delete(id)
    set((s) => {
      const stories = s.stories.filter((st) => st.id !== id)
      const activeStoryId = s.activeStoryId === id ? null : s.activeStoryId
      return { stories, activeStoryId, chapters: activeStoryId ? s.chapters : [], activeChapterId: activeStoryId ? s.activeChapterId : null }
    })
  },

  setActiveStory: async (id) => {
    set({ activeStoryId: id, activeChapterId: null })
    if (id) {
      await get().loadChapters(id)
    } else {
      set({ chapters: [] })
    }
  },

  loadChapters: async (storyId) => {
    const chapters = await window.api.chapters.getAll(storyId)
    set({ chapters })
  },

  createChapter: async (input) => {
    const chapter = await window.api.chapters.create(input)
    set((s) => ({ chapters: [...s.chapters, chapter], activeChapterId: chapter.id }))
    return chapter
  },

  updateChapter: async (input) => {
    const updated = await window.api.chapters.update(input)
    if (!updated) return
    set((s) => ({
      chapters: s.chapters.map((ch) => (ch.id === updated.id ? updated : ch)),
    }))
  },

  deleteChapter: async (id) => {
    await window.api.chapters.delete(id)
    set((s) => {
      const chapters = s.chapters.filter((ch) => ch.id !== id)
      const activeChapterId = s.activeChapterId === id ? (chapters[0]?.id ?? null) : s.activeChapterId
      return { chapters, activeChapterId }
    })
  },

  setActiveChapter: (id) => set({ activeChapterId: id }),

  reorderChapters: async (storyId, orderedIds) => {
    await window.api.chapters.reorder(storyId, orderedIds)
    await get().loadChapters(storyId)
  },
}))
