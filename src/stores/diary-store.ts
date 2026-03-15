import { create } from 'zustand'
import type { DiaryEntry, CreateEntryInput, UpdateEntryInput } from '../types'

interface DiaryState {
  entries: DiaryEntry[]
  activeEntryId: string | null
  searchQuery: string
  isLoading: boolean

  loadEntries: () => Promise<void>
  createEntry: (input: CreateEntryInput) => Promise<DiaryEntry>
  updateEntry: (input: UpdateEntryInput) => Promise<void>
  deleteEntry: (id: string) => Promise<void>
  setActiveEntry: (id: string | null) => void
  search: (query: string) => Promise<void>
  clearSearch: () => Promise<void>
}

export const useDiaryStore = create<DiaryState>((set, get) => ({
  entries: [],
  activeEntryId: null,
  searchQuery: '',
  isLoading: false,

  loadEntries: async () => {
    set({ isLoading: true })
    const entries = await window.api.diary.getAll()
    set({ entries, isLoading: false })
  },

  createEntry: async (input) => {
    const entry = await window.api.diary.create(input)
    set((s) => ({ entries: [entry, ...s.entries], activeEntryId: entry.id }))
    window.api.achievements.check(entry.id)
    return entry
  },

  updateEntry: async (input) => {
    const updated = await window.api.diary.update(input)
    if (!updated) return
    if (updated.isBurned) {
      set((s) => {
        const entries = s.entries.filter((e) => e.id !== updated.id)
        const activeEntryId = s.activeEntryId === updated.id ? (entries[0]?.id ?? null) : s.activeEntryId
        return { entries, activeEntryId }
      })
    } else {
      set((s) => ({
        entries: s.entries.map((e) => (e.id === updated.id ? updated : e)),
      }))
    }
  },

  deleteEntry: async (id) => {
    await window.api.diary.delete(id)
    set((s) => {
      const entries = s.entries.filter((e) => e.id !== id)
      const activeEntryId = s.activeEntryId === id ? (entries[0]?.id ?? null) : s.activeEntryId
      return { entries, activeEntryId }
    })
  },

  setActiveEntry: (id) => {
    const state = get()
    const prevId = state.activeEntryId
    if (prevId && prevId !== id) {
      const prev = state.entries.find((e) => e.id === prevId)
      if (prev && !prev.content.trim() && !prev.title.trim()) {
        const age = Date.now() - new Date(prev.createdAt).getTime()
        if (age > 5000) {
          window.api.diary.delete(prevId)
          set((s) => ({
            entries: s.entries.filter((e) => e.id !== prevId),
            activeEntryId: id,
          }))
          return
        }
      }
    }
    set({ activeEntryId: id })
  },

  search: async (query) => {
    if (!query.trim()) return get().clearSearch()
    set({ searchQuery: query, isLoading: true })
    const entries = await window.api.diary.search(query)
    set({ entries, isLoading: false })
  },

  clearSearch: async () => {
    set({ searchQuery: '' })
    await get().loadEntries()
  },
}))
