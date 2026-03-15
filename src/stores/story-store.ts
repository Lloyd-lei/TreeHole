import { create } from 'zustand'
import type {
  Story, Chapter, Slot,
  CreateStoryInput, UpdateStoryInput,
  CreateChapterInput, UpdateChapterInput,
  CreateSlotInput, UpdateSlotInput,
} from '../types'

interface StoryState {
  stories: Story[]
  activeStoryId: string | null
  chapters: Chapter[]
  activeChapterId: string | null
  slots: Slot[]
  activeSlotId: string | null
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

  loadSlots: (chapterId: string) => Promise<void>
  loadAllSlotsForStory: (storyId: string) => Promise<void>
  createSlot: (input: CreateSlotInput) => Promise<Slot>
  updateSlot: (input: UpdateSlotInput) => Promise<void>
  deleteSlot: (id: string) => Promise<void>
  setActiveSlot: (id: string | null) => void
  reorderSlots: (chapterId: string, orderedIds: string[]) => Promise<void>
  splitSlot: (slotId: string, beforeText: string, beforeHtml: string, afterText: string, afterHtml: string) => Promise<void>
  mergeSlotWithPrevious: (slotId: string) => Promise<void>
}

export const useStoryStore = create<StoryState>((set, get) => ({
  stories: [],
  activeStoryId: null,
  chapters: [],
  activeChapterId: null,
  slots: [],
  activeSlotId: null,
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
      return { stories, activeStoryId, chapters: activeStoryId ? s.chapters : [], activeChapterId: activeStoryId ? s.activeChapterId : null, slots: [], activeSlotId: null }
    })
  },

  setActiveStory: async (id) => {
    set({ activeStoryId: id, activeChapterId: null, slots: [], activeSlotId: null })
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
      return { chapters, activeChapterId, slots: [], activeSlotId: null }
    })
  },

  setActiveChapter: (id) => {
    set({ activeChapterId: id, activeSlotId: null })
    if (id) get().loadSlots(id)
  },

  reorderChapters: async (storyId, orderedIds) => {
    await window.api.chapters.reorder(storyId, orderedIds)
    await get().loadChapters(storyId)
  },

  // ─── Slots ──────────────────────────────────────────

  loadSlots: async (chapterId) => {
    const slots = await window.api.slots.getAll(chapterId)
    set({ slots })
  },

  loadAllSlotsForStory: async (storyId) => {
    const slots = await window.api.slots.getAll(storyId, true)
    set({ slots })
  },

  createSlot: async (input) => {
    const slot = await window.api.slots.create(input)
    set((s) => ({ slots: [...s.slots, slot].sort((a, b) => a.orderIndex - b.orderIndex) }))
    return slot
  },

  updateSlot: async (input) => {
    const updated = await window.api.slots.update(input)
    if (!updated) return
    set((s) => ({
      slots: s.slots.map((sl) => (sl.id === updated.id ? updated : sl)),
    }))
  },

  deleteSlot: async (id) => {
    await window.api.slots.delete(id)
    set((s) => {
      const slots = s.slots.filter((sl) => sl.id !== id)
      const activeSlotId = s.activeSlotId === id ? null : s.activeSlotId
      return { slots, activeSlotId }
    })
  },

  setActiveSlot: (id) => set({ activeSlotId: id }),

  reorderSlots: async (chapterId, orderedIds) => {
    await window.api.slots.reorder(chapterId, orderedIds)
    await get().loadSlots(chapterId)
  },

  splitSlot: async (slotId, beforeText, beforeHtml, afterText, afterHtml) => {
    const { slots, updateSlot, createSlot } = get()
    const slot = slots.find((s) => s.id === slotId)
    if (!slot) return

    await updateSlot({ id: slotId, rawContent: beforeText, rawContentHtml: beforeHtml })

    const slotsInChapter = slots.filter((s) => s.chapterId === slot.chapterId).sort((a, b) => a.orderIndex - b.orderIndex)
    const idx = slotsInChapter.findIndex((s) => s.id === slotId)
    const newOrder = slot.orderIndex + 1

    const toReorder = slotsInChapter.filter((s) => s.orderIndex >= newOrder && s.id !== slotId)
    for (const s of toReorder) {
      await window.api.slots.update({ id: s.id, orderIndex: s.orderIndex + 1 })
    }

    await createSlot({
      chapterId: slot.chapterId,
      storyId: slot.storyId,
      rawContent: afterText,
      rawContentHtml: afterHtml,
      orderIndex: newOrder,
    })

    await get().loadSlots(slot.chapterId)
  },

  mergeSlotWithPrevious: async (slotId) => {
    const { slots } = get()
    const slot = slots.find((s) => s.id === slotId)
    if (!slot) return
    const slotsInChapter = slots.filter((s) => s.chapterId === slot.chapterId).sort((a, b) => a.orderIndex - b.orderIndex)
    const idx = slotsInChapter.findIndex((s) => s.id === slotId)
    if (idx <= 0) return

    const prev = slotsInChapter[idx - 1]
    const mergedContent = prev.rawContent + '\n\n' + slot.rawContent
    const mergedHtml = prev.rawContentHtml + slot.rawContentHtml

    await window.api.slots.update({ id: prev.id, rawContent: mergedContent, rawContentHtml: mergedHtml })
    await window.api.slots.delete(slotId)
    await get().loadSlots(slot.chapterId)
  },
}))
