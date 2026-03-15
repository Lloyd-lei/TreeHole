import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/types'

const api = {
  diary: {
    create: (input: any) => ipcRenderer.invoke(IPC.DIARY_CREATE, input),
    get: (id: string) => ipcRenderer.invoke(IPC.DIARY_GET, id),
    getAll: (limit?: number, offset?: number) =>
      ipcRenderer.invoke(IPC.DIARY_GET_ALL, limit, offset),
    update: (input: any) => ipcRenderer.invoke(IPC.DIARY_UPDATE, input),
    delete: (id: string) => ipcRenderer.invoke(IPC.DIARY_DELETE, id),
    search: (query: string) => ipcRenderer.invoke(IPC.DIARY_SEARCH, query),
    getBurned: () => ipcRenderer.invoke(IPC.DIARY_GET_BURNED),
    getStreak: () => ipcRenderer.invoke(IPC.DIARY_GET_STREAK),
    getCount: () => ipcRenderer.invoke(IPC.DIARY_GET_COUNT),
    getDateRange: (start: string, end: string) =>
      ipcRenderer.invoke(IPC.DIARY_GET_DATE_RANGE, start, end),
  },

  ai: {
    reflect: (content: string, config: any) =>
      ipcRenderer.invoke(IPC.AI_REFLECT, content, config),
    analyzeMood: (content: string, config: any) =>
      ipcRenderer.invoke(IPC.AI_MOOD, content, config),
    chat: (messages: any[], config: any, options?: { maxTokens?: number; temperature?: number }) =>
      ipcRenderer.invoke(IPC.AI_CHAT, messages, config, options),
    transcribe: (audioBuffer: ArrayBuffer, config: any) =>
      ipcRenderer.invoke(IPC.AI_TRANSCRIBE, audioBuffer, config),
    tts: (text: string, config: any, voice?: string) =>
      ipcRenderer.invoke(IPC.AI_TTS, text, config, voice),
    generateImage: (content: string, mood: string, config: any) =>
      ipcRenderer.invoke(IPC.AI_GENERATE_IMAGE, content, mood, config),
    describeImage: (imagePath: string, config: any) =>
      ipcRenderer.invoke(IPC.AI_DESCRIBE_IMAGE, imagePath, config),
    testConnection: (config: any) =>
      ipcRenderer.invoke(IPC.AI_TEST, config),
    hasEnvKey: () =>
      ipcRenderer.invoke(IPC.AI_HAS_ENV_KEY),
  },

  achievements: {
    getAll: () => ipcRenderer.invoke(IPC.ACHIEVEMENT_GET_ALL),
    check: (entryId?: string) => ipcRenderer.invoke(IPC.ACHIEVEMENT_CHECK, entryId),
  },

  settings: {
    get: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
    set: (settings: any) => ipcRenderer.invoke(IPC.SETTINGS_SET, settings),
  },

  letters: {
    create: (content: string, unlockDate: string) =>
      ipcRenderer.invoke(IPC.LETTER_CREATE, content, unlockDate),
    getAll: () => ipcRenderer.invoke(IPC.LETTER_GET_ALL),
    open: (id: string) => ipcRenderer.invoke(IPC.LETTER_OPEN, id),
  },

  media: {
    read: (filePath: string) => ipcRenderer.invoke(IPC.MEDIA_READ, filePath),
  },

  stories: {
    create: (input: any) => ipcRenderer.invoke(IPC.STORY_CREATE, input),
    get: (id: string) => ipcRenderer.invoke(IPC.STORY_GET, id),
    getAll: () => ipcRenderer.invoke(IPC.STORY_GET_ALL),
    update: (input: any) => ipcRenderer.invoke(IPC.STORY_UPDATE, input),
    delete: (id: string) => ipcRenderer.invoke(IPC.STORY_DELETE, id),
  },

  chapters: {
    create: (input: any) => ipcRenderer.invoke(IPC.CHAPTER_CREATE, input),
    get: (id: string) => ipcRenderer.invoke(IPC.CHAPTER_GET, id),
    getAll: (storyId: string) => ipcRenderer.invoke(IPC.CHAPTER_GET_ALL, storyId),
    update: (input: any) => ipcRenderer.invoke(IPC.CHAPTER_UPDATE, input),
    delete: (id: string) => ipcRenderer.invoke(IPC.CHAPTER_DELETE, id),
    reorder: (storyId: string, orderedIds: string[]) =>
      ipcRenderer.invoke(IPC.CHAPTER_REORDER, storyId, orderedIds),
  },

  slots: {
    create: (input: any) => ipcRenderer.invoke(IPC.SLOT_CREATE, input),
    get: (id: string) => ipcRenderer.invoke(IPC.SLOT_GET, id),
    getAll: (chapterIdOrStoryId: string, byStory?: boolean) =>
      ipcRenderer.invoke(IPC.SLOT_GET_ALL, chapterIdOrStoryId, byStory),
    update: (input: any) => ipcRenderer.invoke(IPC.SLOT_UPDATE, input),
    delete: (id: string) => ipcRenderer.invoke(IPC.SLOT_DELETE, id),
    reorder: (chapterId: string, orderedIds: string[]) =>
      ipcRenderer.invoke(IPC.SLOT_REORDER, chapterId, orderedIds),
  },

  balloon: {
    pop: () => ipcRenderer.invoke(IPC.BALLOON_POP),
  },

  export: {
    markdown: () => ipcRenderer.invoke(IPC.EXPORT_MARKDOWN),
    json: () => ipcRenderer.invoke(IPC.EXPORT_JSON),
  },

  onLetterReady: (callback: (letterId: string) => void) => {
    ipcRenderer.on(IPC.LETTER_NOTIFY, (_, letterId: string) => callback(letterId))
    return () => { ipcRenderer.removeAllListeners(IPC.LETTER_NOTIFY) }
  },
}

contextBridge.exposeInMainWorld('api', api)

export type TreeHoleAPI = typeof api
