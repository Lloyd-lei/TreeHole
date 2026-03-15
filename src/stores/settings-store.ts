import { create } from 'zustand'
import type { AppSettings, AIProviderConfig } from '../types'
import { DEFAULT_SETTINGS } from '../../shared/types'

interface SettingsState {
  settings: AppSettings
  isLoaded: boolean

  loadSettings: () => Promise<void>
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>
  updateAIProvider: (config: Partial<AIProviderConfig>) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  isLoaded: false,

  loadSettings: async () => {
    const settings = await window.api.settings.get()
    set({ settings: { ...DEFAULT_SETTINGS, ...settings }, isLoaded: true })
  },

  updateSettings: async (partial) => {
    const merged = { ...get().settings, ...partial }
    await window.api.settings.set(merged)
    set({ settings: merged })
  },

  updateAIProvider: async (config) => {
    const current = get().settings
    const merged = {
      ...current,
      aiProvider: { ...current.aiProvider, ...config },
    }
    await window.api.settings.set(merged)
    set({ settings: merged })
  },
}))
