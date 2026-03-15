import { app, BrowserWindow, ipcMain, shell, Menu, dialog, Notification, safeStorage } from 'electron'
import path from 'path'
import fs from 'fs'
import dotenv from 'dotenv'
import { DiaryDatabase } from './services/database'
import { createAIProvider } from './services/ai-provider'
import { checkAchievements, getAllAchievementDefs } from './services/achievements'
import { VoiceService } from './services/voice'
import { ImageGenService } from './services/image-gen'
import { initEncryption, decryptBuffer } from './services/crypto'
import type {
  AIProviderConfig, CreateEntryInput, UpdateEntryInput,
  CreateStoryInput, UpdateStoryInput, CreateChapterInput, UpdateChapterInput,
  CreateSlotInput, UpdateSlotInput,
} from '../shared/types'
import { IPC, DEFAULT_SETTINGS } from '../shared/types'

dotenv.config({ path: path.join(app.isPackaged ? path.dirname(process.execPath) : process.cwd(), '.env') })

function resolveAIConfig(config: AIProviderConfig): AIProviderConfig {
  const envKey = process.env.OPENAI_API_KEY
  if (!config.apiKey && envKey) {
    const needsCloud = config.type === 'openai' || config.type === 'anthropic' || config.type === 'custom'
    if (needsCloud) {
      return { ...config, apiKey: envKey }
    }
  }
  return config
}

let mainWindow: BrowserWindow | null = null
let db: DiaryDatabase

function createWindow(): void {
  const iconPath = path.join(__dirname, '../build/icon.icns')

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 18 },
    backgroundColor: '#0a0e0c',
    icon: iconPath,
    vibrancy: 'under-window',
    visualEffectState: 'active',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

function setupMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'front' },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function registerIPCHandlers(): void {
  // ─── Diary CRUD ─────────────────────────────────────
  ipcMain.handle(IPC.DIARY_CREATE, (_, input: CreateEntryInput) => db.createEntry(input))
  ipcMain.handle(IPC.DIARY_GET, (_, id: string) => db.getEntry(id))
  ipcMain.handle(IPC.DIARY_GET_ALL, (_, limit?: number, offset?: number) =>
    db.getAllEntries(limit, offset)
  )
  ipcMain.handle(IPC.DIARY_UPDATE, (_, input: UpdateEntryInput) => db.updateEntry(input))
  ipcMain.handle(IPC.DIARY_DELETE, (_, id: string) => db.deleteEntry(id))
  ipcMain.handle(IPC.DIARY_SEARCH, (_, query: string) => db.searchEntries(query))

  // ─── AI ─────────────────────────────────────────────
  ipcMain.handle(IPC.AI_REFLECT, async (_, content: string, config: AIProviderConfig) => {
    const provider = createAIProvider(resolveAIConfig(config))
    const recentEntries = db.getAllEntries(5).map((e) => e.content)
    return provider.reflect(content, recentEntries)
  })

  ipcMain.handle(IPC.AI_MOOD, async (_, content: string, config: AIProviderConfig) => {
    const provider = createAIProvider(resolveAIConfig(config))
    return provider.analyzeMood(content)
  })

  ipcMain.handle(IPC.AI_CHAT, async (_, messages: any[], config: AIProviderConfig, options?: { maxTokens?: number; temperature?: number }) => {
    const provider = createAIProvider(resolveAIConfig(config))
    return provider.chat(messages, options)
  })

  // ─── Achievements ───────────────────────────────────
  ipcMain.handle(IPC.ACHIEVEMENT_GET_ALL, () => {
    const unlocked = db.getAchievements()
    const unlockedIds = new Set(unlocked.map((a) => a.id))
    return {
      unlocked,
      definitions: getAllAchievementDefs(unlockedIds),
    }
  })

  ipcMain.handle(IPC.ACHIEVEMENT_CHECK, (_, entryId?: string) => {
    const allEntries = db.getAllEntries(1000)
    const currentEntry = entryId ? db.getEntry(entryId) : undefined
    const unlockedIds = new Set(db.getAchievements().map((a) => a.id))
    const balloonPops = parseInt(db.getSetting('balloon_pops') ?? '0', 10)

    const newlyUnlocked = checkAchievements({
      currentEntry: currentEntry ?? undefined,
      allEntries,
      writingStreak: db.getWritingStreak(),
      totalBalloonPops: balloonPops,
      unlockedIds,
    })

    for (const ach of newlyUnlocked) {
      db.unlockAchievement(ach.id, ach.name, ach.description, ach.icon, ach.isHidden)
    }

    return newlyUnlocked
  })

  // ─── Settings ───────────────────────────────────────
  ipcMain.handle(IPC.SETTINGS_GET, () => {
    const raw = db.getSetting('app_settings')
    return raw ? JSON.parse(raw) : DEFAULT_SETTINGS
  })

  ipcMain.handle(IPC.SETTINGS_SET, (_, settings: any) => {
    db.setSetting('app_settings', JSON.stringify(settings))
  })

  // ─── Future Letters ─────────────────────────────────
  ipcMain.handle(IPC.LETTER_CREATE, (_, content: string, unlockDate: string) =>
    db.createFutureLetter(content, unlockDate)
  )
  ipcMain.handle(IPC.LETTER_GET_ALL, () => db.getAllFutureLetters())
  ipcMain.handle(IPC.LETTER_OPEN, (_, id: string) => db.openFutureLetter(id))

  // ─── Multimodal AI ─────────────────────────────────
  function resolveMultimodalConfig(config: AIProviderConfig): { apiKey: string; baseUrl?: string } {
    const resolved = resolveAIConfig(config)
    return { apiKey: resolved.apiKey || '', baseUrl: resolved.baseUrl || undefined }
  }

  ipcMain.handle(IPC.AI_TRANSCRIBE, async (_, audioBuffer: ArrayBuffer, config: AIProviderConfig) => {
    const { apiKey, baseUrl } = resolveMultimodalConfig(config)
    const voice = new VoiceService(apiKey, baseUrl)
    return voice.transcribeBuffer(Buffer.from(audioBuffer))
  })

  ipcMain.handle(IPC.AI_TTS, async (_, text: string, config: AIProviderConfig, voice?: string) => {
    const { apiKey, baseUrl } = resolveMultimodalConfig(config)
    const svc = new VoiceService(apiKey, baseUrl)
    const filePath = await svc.textToSpeechFile(text, { voice: voice as any })
    return filePath
  })

  ipcMain.handle(IPC.AI_GENERATE_IMAGE, async (_, content: string, mood: string, config: AIProviderConfig) => {
    const { apiKey, baseUrl } = resolveMultimodalConfig(config)
    const imageGen = new ImageGenService(apiKey, baseUrl)
    return imageGen.generateMoodArt(content, mood)
  })

  ipcMain.handle(IPC.AI_DESCRIBE_IMAGE, async (_, imagePath: string, config: AIProviderConfig) => {
    const { apiKey, baseUrl } = resolveMultimodalConfig(config)
    const imageGen = new ImageGenService(apiKey, baseUrl)
    return imageGen.describeImage(imagePath)
  })

  ipcMain.handle(IPC.AI_TEST, async (_, config: AIProviderConfig) => {
    try {
      const provider = createAIProvider(resolveAIConfig(config))
      const available = await provider.isAvailable()
      return { ok: available, error: available ? null : 'Model not reachable' }
    } catch (err: any) {
      return { ok: false, error: err.message || 'Connection failed' }
    }
  })

  ipcMain.handle(IPC.AI_HAS_ENV_KEY, () => {
    return !!process.env.OPENAI_API_KEY
  })

  // ─── Extended Diary Queries ────────────────────────
  ipcMain.handle(IPC.DIARY_GET_BURNED, () => db.getBurnedEntries())
  ipcMain.handle(IPC.DIARY_GET_STREAK, () => db.getWritingStreak())
  ipcMain.handle(IPC.DIARY_GET_COUNT, () => db.getEntryCount())
  ipcMain.handle(IPC.DIARY_GET_DATE_RANGE, (_, start: string, end: string) =>
    db.getEntriesForDateRange(start, end)
  )

  // ─── Balloon Pop Counter ───────────────────────────
  ipcMain.handle(IPC.BALLOON_POP, () => {
    const current = parseInt(db.getSetting('balloon_pops') ?? '0', 10)
    db.setSetting('balloon_pops', String(current + 1))
    return current + 1
  })

  // ─── Export ────────────────────────────────────────
  ipcMain.handle(IPC.EXPORT_MARKDOWN, async () => {
    const entries = db.getAllEntries(10000)
    const lines = entries.map((e) => {
      const date = new Date(e.createdAt).toLocaleDateString('zh-CN')
      const title = e.title ? `# ${e.title}` : `# ${date}`
      const tags = e.tags.length ? `\n标签: ${e.tags.join(', ')}` : ''
      return `${title}\n\n*${date}*${tags}\n\n${e.content}\n\n---\n`
    })
    const content = `# 树洞日记导出\n\n导出时间: ${new Date().toLocaleString('zh-CN')}\n\n---\n\n${lines.join('\n')}`

    const { filePath } = await dialog.showSaveDialog({
      defaultPath: `treehole-export-${Date.now()}.md`,
      filters: [{ name: 'Markdown', extensions: ['md'] }],
    })
    if (filePath) {
      fs.writeFileSync(filePath, content, 'utf-8')
      return filePath
    }
    return null
  })

  ipcMain.handle(IPC.EXPORT_JSON, async () => {
    const entries = db.getAllEntries(10000)
    const data = {
      exportedAt: new Date().toISOString(),
      version: '0.1.0',
      entries,
      achievements: db.getAchievements(),
      letters: db.getAllFutureLetters(),
    }
    const { filePath } = await dialog.showSaveDialog({
      defaultPath: `treehole-export-${Date.now()}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (filePath) {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
      return filePath
    }
    return null
  })

  // ─── Media Read (decrypt + serve) ────────────────────
  ipcMain.handle(IPC.MEDIA_READ, async (_, filePath: string) => {
    try {
      const buf = fs.readFileSync(filePath)
      if (filePath.endsWith('.enc')) {
        const decrypted = decryptBuffer(buf)
        const ext = path.extname(filePath.replace('.enc', '')).slice(1) || 'png'
        const mimeMap: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp3: 'audio/mpeg', webm: 'audio/webm', mp4: 'audio/mp4' }
        const mime = mimeMap[ext] || 'application/octet-stream'
        return `data:${mime};base64,${decrypted.toString('base64')}`
      }
      const ext = path.extname(filePath).slice(1) || 'png'
      const mimeMap: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp3: 'audio/mpeg', webm: 'audio/webm', mp4: 'audio/mp4' }
      const mime = mimeMap[ext] || 'application/octet-stream'
      return `data:${mime};base64,${buf.toString('base64')}`
    } catch {
      return null
    }
  })

  // ─── Stories ──────────────────────────────────────────
  ipcMain.handle(IPC.STORY_CREATE, (_, input: CreateStoryInput) => db.createStory(input))
  ipcMain.handle(IPC.STORY_GET, (_, id: string) => db.getStory(id))
  ipcMain.handle(IPC.STORY_GET_ALL, () => db.getAllStories())
  ipcMain.handle(IPC.STORY_UPDATE, (_, input: UpdateStoryInput) => db.updateStory(input))
  ipcMain.handle(IPC.STORY_DELETE, (_, id: string) => db.deleteStory(id))

  // ─── Chapters ─────────────────────────────────────────
  ipcMain.handle(IPC.CHAPTER_CREATE, (_, input: CreateChapterInput) => db.createChapter(input))
  ipcMain.handle(IPC.CHAPTER_GET, (_, id: string) => db.getChapter(id))
  ipcMain.handle(IPC.CHAPTER_GET_ALL, (_, storyId: string) => db.getChaptersByStory(storyId))
  ipcMain.handle(IPC.CHAPTER_UPDATE, (_, input: UpdateChapterInput) => db.updateChapter(input))
  ipcMain.handle(IPC.CHAPTER_DELETE, (_, id: string) => db.deleteChapter(id))
  ipcMain.handle(IPC.CHAPTER_REORDER, (_, storyId: string, orderedIds: string[]) => db.reorderChapters(storyId, orderedIds))

  // ─── Slots ──────────────────────────────────────────
  ipcMain.handle(IPC.SLOT_CREATE, (_, input: CreateSlotInput) => db.createSlot(input))
  ipcMain.handle(IPC.SLOT_GET, (_, id: string) => db.getSlot(id))
  ipcMain.handle(IPC.SLOT_GET_ALL, (_, chapterIdOrStoryId: string, byStory?: boolean) =>
    byStory ? db.getSlotsByStory(chapterIdOrStoryId) : db.getSlotsByChapter(chapterIdOrStoryId))
  ipcMain.handle(IPC.SLOT_UPDATE, (_, input: UpdateSlotInput) => db.updateSlot(input))
  ipcMain.handle(IPC.SLOT_DELETE, (_, id: string) => db.deleteSlot(id))
  ipcMain.handle(IPC.SLOT_REORDER, (_, chapterId: string, orderedIds: string[]) => db.reorderSlots(chapterId, orderedIds))
}

let letterCheckTimer: ReturnType<typeof setInterval> | null = null

function startLetterNotifications(): void {
  const check = () => {
    try {
      const unlockable = db.getUnlockableLetters()
      for (const letter of unlockable) {
        const n = new Notification({
          title: '树洞 — 一封来自过去的信',
          body: `写于 ${new Date(letter.createdAt).toLocaleDateString('zh-CN')} 的信已可以打开`,
        })
        n.on('click', () => {
          if (mainWindow) {
            mainWindow.show()
            mainWindow.focus()
            mainWindow.webContents.send(IPC.LETTER_NOTIFY, letter.id)
          }
        })
        n.show()
      }
    } catch { /* silent */ }
  }
  check()
  letterCheckTimer = setInterval(check, 60_000)
}

app.whenReady().then(() => {
  db = new DiaryDatabase()

  initEncryption(
    (key) => db.getSetting(key),
    (key, value) => db.setSetting(key, value)
  )
  db.migrateEncryption()

  setupMenu()
  registerIPCHandlers()
  createWindow()
  startLetterNotifications()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (letterCheckTimer) clearInterval(letterCheckTimer)
  db?.close()
})
