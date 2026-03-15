# 树洞 TreeHole — 技术架构文档

> 这是你第一个纯 vibe 出来的项目的完整技术地图。

---

## 目录

1. [项目结构](#项目结构)
2. [依赖清单](#依赖清单)
3. [架构概览](#架构概览)
4. [数据库 Schema](#数据库-schema)
5. [加密机制](#加密机制)
6. [IPC 通信](#ipc-通信)
7. [AI 提供者架构](#ai-提供者架构)
8. [前端状态管理](#前端状态管理)
9. [核心模块详解](#核心模块详解)
10. [测试体系](#测试体系)
11. [构建与打包](#构建与打包)
12. [数据与日志位置](#数据与日志位置)

---

## 项目结构

```
Diary/
├── electron/                  # Electron 主进程
│   ├── main.ts                # 入口：窗口创建、IPC 注册、菜单
│   ├── preload.ts             # contextBridge → window.api
│   └── services/
│       ├── database.ts        # SQLite 封装 (better-sqlite3)
│       ├── crypto.ts          # AES-256-GCM 加解密
│       ├── ai-provider.ts     # AI 工厂函数 createAIProvider()
│       ├── ai-providers/
│       │   ├── types.ts       # AIProvider 接口 + 系统提示词
│       │   ├── openai-provider.ts  # OpenAI 实现 (Chat + Responses API)
│       │   └── ollama-provider.ts  # Ollama/LM Studio 实现
│       ├── voice.ts           # Whisper 转录 + TTS 文件输出
│       ├── image-gen.ts       # DALL-E 图像生成 + Vision 描述
│       └── achievements.ts    # 10 个成就定义与触发逻辑
│
├── shared/
│   └── types.ts               # 主进程/渲染进程共享类型与 IPC 常量
│
├── src/                       # React 前端 (渲染进程)
│   ├── main.tsx               # React 入口
│   ├── App.tsx                # 主视图路由
│   ├── types.ts               # 前端类型 re-export
│   ├── index.css              # 全局样式 + 6 套主题 CSS 变量
│   ├── stores/
│   │   ├── diary-store.ts     # 日记状态 (Zustand)
│   │   ├── settings-store.ts  # 设置状态
│   │   └── story-store.ts     # 作品集/章节/Slot 状态
│   ├── hooks/
│   │   ├── useAutoSave.ts     # 防抖自动保存 (800ms)
│   │   ├── useEasterEggs.ts   # 彩蛋逻辑：空闲/触发词/回声
│   │   └── useKonamiCode.ts   # ↑↑↓↓←→←→BA 检测
│   └── components/
│       ├── Editor/
│       │   ├── DiaryEditor.tsx    # Tiptap 日记编辑器
│       │   ├── BurnMode.tsx       # 焚烧模式
│       │   └── OneBreathMode.tsx  # 一口气模式
│       ├── Mirror/AIMirror.tsx    # AI 反思镜
│       ├── DreamStudio/DreamStudio.tsx  # 多模态 AI 工坊
│       ├── Journal/
│       │   ├── JournalCard.tsx    # 日记手帐卡片
│       │   └── BookViewer.tsx     # Make it a Book 查看器
│       ├── Story/
│       │   ├── StoryList.tsx      # 作品集列表
│       │   ├── StoryEditor.tsx    # 作品集编辑器 + 生成 Pipeline
│       │   ├── StoryboardPanel.tsx # 分镜面板
│       │   └── ScreenplayView.tsx  # 剧本视图 + Copilot
│       ├── MusicPlayer/MusicPlayer.tsx  # SomaFM 电台
│       ├── Calendar/HeatmapCalendar.tsx # 写作热力图
│       ├── Timeline/TimelineView.tsx    # 时间线
│       ├── Settings/SettingsPanel.tsx   # 设置面板
│       ├── Sidebar.tsx            # 侧边栏导航
│       ├── Icons.tsx              # SVG 图标库
│       └── EasterEggs/
│           ├── DrunkMode.tsx      # 微醺模式
│           ├── FutureLetter.tsx   # 未来信件
│           ├── StressBalloon.tsx  # 压力气球
│           ├── AchievementToast.tsx # 成就 Toast
│           ├── FounderMode.tsx    # Konami → 创始人模式
│           ├── TypingSparks.tsx   # 打字火花
│           ├── MilestoneFireworks.tsx # 字数里程碑烟花
│           └── ShakeReveal.tsx    # 摇一摇时间胶囊
│
├── tests/                     # Vitest 测试
│   ├── setup.ts               # 测试环境 mock
│   ├── database.test.ts       # 31 tests — 日记 CRUD/搜索/计数
│   ├── slots.test.ts          # 24 tests — Slot 生命周期
│   ├── ai-provider.test.ts    # AI 工厂 + Responses API 路由
│   ├── achievements.test.ts   # 成就触发条件
│   ├── screenplay.test.ts     # 剧本逻辑（解析/摘要/改写）
│   └── multimodal.test.ts     # 语音/图像服务 + baseUrl 传递
│
├── build/                     # app 图标资源
├── scripts/
│   └── rebuild-for-electron.js # 为 Electron 重编译 better-sqlite3
├── vite.config.ts
├── vitest.config.ts
├── tsconfig.json
├── tsconfig.node.json
└── package.json
```

---

## 依赖清单

### 运行时依赖

| 包 | 版本 | 用途 |
|---|---|---|
| `react` / `react-dom` | 19.2 | UI 框架 |
| `@tiptap/*` | 3.20 | ProseMirror 富文本编辑器 |
| `better-sqlite3` | 12.8 | 嵌入式 SQLite 数据库 |
| `openai` | 6.29 | OpenAI SDK (Chat/Responses/Whisper/DALL-E/TTS) |
| `zustand` | 5.0 | 轻量状态管理 |
| `framer-motion` | 12.36 | 动画引擎 |
| `date-fns` | 4.1 | 日期格式化 |
| `dotenv` | 17.3 | 环境变量加载 |
| `uuid` | 13.0 | UUID 生成 |

### 开发依赖

| 包 | 版本 | 用途 |
|---|---|---|
| `electron` | 41.0 | 桌面运行时 |
| `electron-builder` | 26.8 | 打包工具 |
| `vite` | 7.3 | 构建工具 |
| `vite-plugin-electron` | 0.29 | Electron + Vite 集成 |
| `tailwindcss` | 4.2 | 原子化 CSS |
| `typescript` | 5.9 | 类型系统 |
| `vitest` | 4.1 | 测试框架 |

---

## 架构概览

```
┌─────────────────────────────────────────────────┐
│                  Renderer Process                │
│  React 19 + Zustand + Tiptap + Framer Motion    │
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │DiaryStore│  │StoryStore│  │SettingsStore │  │
│  └────┬─────┘  └────┬─────┘  └──────┬───────┘  │
│       │              │               │           │
│       └──────────────┼───────────────┘           │
│                      │                           │
│              window.api (preload)                 │
└──────────────────────┼───────────────────────────┘
                       │  IPC (contextBridge)
┌──────────────────────┼───────────────────────────┐
│                Main Process                       │
│                      │                           │
│  ┌───────────────────┼────────────────────┐      │
│  │           IPC Handler Router            │      │
│  └───┬────┬────┬────┬────┬────┬────┬──────┘      │
│      │    │    │    │    │    │    │              │
│   ┌──┴┐┌─┴─┐┌─┴─┐┌─┴─┐┌─┴─┐┌─┴─┐┌┴───┐        │
│   │DB ││AI ││Img││TTS││STT││Enc││Achv│        │
│   └───┘└───┘└───┘└───┘└───┘└───┘└────┘        │
│                                                  │
│   SQLite (treehole.db)  ←→  AES-256-GCM         │
│   macOS Keychain (safeStorage)                   │
└──────────────────────────────────────────────────┘
```

**数据流**：
1. 用户在 Renderer 操作 → Zustand store 调用 `window.api.xxx()`
2. `preload.ts` 通过 `ipcRenderer.invoke()` 发送到 Main
3. `main.ts` 中的 `ipcMain.handle()` 路由到对应 service
4. Service 操作数据库（加密存/解密读）或调用外部 API
5. 结果返回 Renderer，Zustand 更新 UI

---

## 数据库 Schema

**文件位置**：`~/Library/Application Support/treehole/treehole.db`
**Schema 版本**：5（自动迁移）

### entries — 日记

| 列 | 类型 | 说明 |
|---|---|---|
| id | TEXT PK | UUID |
| title | TEXT | 标题（加密） |
| content | TEXT | 纯文本内容（加密） |
| content_html | TEXT | HTML 富文本（加密） |
| mood_color | TEXT | 情绪颜色 hex |
| mood_score | REAL | 情绪分 0-1 |
| word_count | INTEGER | 字数 |
| is_burned | INTEGER | 是否已焚烧 |
| is_milestone | INTEGER | 是否里程碑 |
| milestone_type | TEXT | 里程碑类型 |
| tags | TEXT | JSON 标签数组 |
| media | TEXT | JSON 媒体引用（加密） |
| created_at | TEXT | ISO 创建时间 |
| updated_at | TEXT | ISO 更新时间 |

### stories — 作品集

| 列 | 类型 | 说明 |
|---|---|---|
| id | TEXT PK | UUID |
| title | TEXT | 标题（加密） |
| description | TEXT | 简介（加密） |
| cover_image_url | TEXT | 封面 URL |
| book_data | TEXT | Make it a Book JSON（加密） |
| pipeline_state | TEXT | draft / storyboarding / screenplay / complete |
| created_at | TEXT | |
| updated_at | TEXT | |

### chapters — 章节

| 列 | 类型 | 说明 |
|---|---|---|
| id | TEXT PK | UUID |
| story_id | TEXT FK | 所属作品 |
| title | TEXT | 章节标题（加密） |
| content | TEXT | 原始内容（加密，兼容旧版） |
| content_html | TEXT | HTML（加密） |
| order_index | INTEGER | 排序 |
| media | TEXT | JSON 媒体（加密） |

### slots — 创作单元（Pipeline 原子）

| 列 | 类型 | 说明 |
|---|---|---|
| id | TEXT PK | UUID |
| chapter_id | TEXT FK | 所属章节 |
| story_id | TEXT FK | 所属作品 |
| raw_content | TEXT | 原始文本（加密） |
| raw_content_html | TEXT | HTML（加密） |
| storyboard_data | TEXT | JSON 分镜数据（加密） |
| screenplay_data | TEXT | JSON 剧本数据（加密） |
| order_index | INTEGER | 排序 |

### 其他表

- **achievements**：成就 (id, name, description, icon, is_hidden, unlocked_at)
- **future_letters**：未来信件 (id, content[加密], unlock_date, created_at, is_opened)
- **settings**：键值对配置 (key, value)
- **schema_version**：(version)

---

## 加密机制

这是最核心的部分。

### 原理

```
                    ┌───────────────┐
                    │ macOS Keychain│
                    │ (safeStorage) │
                    └───────┬───────┘
                            │ encrypt/decrypt
                    ┌───────┴───────┐
                    │  Master Key   │
                    │  (32 bytes)   │
                    └───────┬───────┘
                            │
              ┌─────────────┼─────────────┐
              ▼             ▼             ▼
         encrypt()     decrypt()     encryptBuffer()
              │             │             │
              ▼             ▼             ▼
         日记内容       读取时还原      媒体文件
```

### 密钥管理 (`crypto.ts`)

1. **首次启动**：生成 32 字节随机 `masterKey`
2. 将 `masterKey` 的 hex 字符串通过 `safeStorage.encryptString()` 加密
3. 加密后的密文以 base64 存入 SQLite `settings` 表（key = `enc_master_key`）
4. **后续启动**：从 settings 读取 → `safeStorage.decryptString()` 还原 → 得到 `masterKey`

### 加密算法

- **算法**：AES-256-GCM（认证加密，防篡改）
- **IV**：每次加密随机生成 16 字节
- **Tag**：16 字节认证标签

### 密文格式

**文本**：`enc:{iv_base64}:{tag_base64}:{ciphertext_base64}`

**二进制**：`[IV 16B][Tag 16B][ciphertext]`（用于媒体文件）

### 加密字段

| 表 | 加密列 |
|---|---|
| entries | title, content, content_html, media |
| stories | title, description, book_data |
| chapters | title, content, content_html, media |
| slots | raw_content, raw_content_html, storyboard_data, screenplay_data |
| future_letters | content |

### 安全特性

- Master key 永远不以明文存在磁盘上
- 即使 SQLite 数据库被拷贝，没有 macOS 用户账户的 Keychain 就无法解密
- 每个字段每次写入都使用新的随机 IV
- GCM 模式提供认证，篡改密文会导致解密失败而非产生垃圾数据

---

## IPC 通信

所有 IPC 通道名定义在 `shared/types.ts` 的 `IPC` 常量对象中。

### 日记

| 通道 | 方向 | 参数 → 返回 |
|---|---|---|
| `diary:create` | R→M | CreateEntryInput → DiaryEntry |
| `diary:update` | R→M | UpdateEntryInput → DiaryEntry \| null |
| `diary:delete` | R→M | id → boolean |
| `diary:get` | R→M | id → DiaryEntry \| null |
| `diary:getAll` | R→M | (limit?, offset?) → DiaryEntry[] |
| `diary:search` | R→M | query → DiaryEntry[] |

### AI

| 通道 | 参数 → 返回 |
|---|---|
| `ai:reflect` | (content, config) → ReflectionResult |
| `ai:mood` | (content, config) → MoodResult |
| `ai:chat` | (messages[], config, options?) → string |
| `ai:transcribe` | (audioBuffer, config) → string |
| `ai:tts` | (text, config, voice?) → filePath |
| `ai:generateImage` | (content, mood, config) → ImageResult |
| `ai:describeImage` | (imagePath, config) → string |
| `ai:test` | (config) → { ok, error } |
| `ai:hasEnvKey` | () → boolean |

### 作品集

| 通道 | 参数 → 返回 |
|---|---|
| `story:create` / `get` / `getAll` / `update` / `delete` | Story CRUD |
| `chapter:create` / `get` / `getAll` / `update` / `delete` / `reorder` | Chapter CRUD |
| `slot:create` / `get` / `getAll` / `update` / `delete` / `reorder` | Slot CRUD |

---

## AI 提供者架构

### 接口 (`ai-providers/types.ts`)

```typescript
interface AIProvider {
  name: string
  chat(messages: AIMessage[], options?: ChatOptions): Promise<string>
  reflect(content: string): Promise<ReflectionResult>
  analyzeMood(content: string): Promise<MoodResult>
  generateSoulQuestion(): Promise<string>
  isAvailable(): Promise<boolean>
}
```

### 工厂 (`ai-provider.ts`)

`createAIProvider(config)` 根据 `config.type` 返回实现：

| type | 实现类 | 说明 |
|---|---|---|
| `openai` | OpenAIProvider | 官方 API |
| `anthropic` | OpenAIProvider | Anthropic 兼容 endpoint |
| `custom` | OpenAIProvider | 任意 OpenAI 兼容 API |
| `ollama` | OllamaProvider | 本地 Ollama |
| `lm-studio` | OllamaProvider | 本地 LM Studio |

### Responses API 路由 (`openai-provider.ts`)

`gpt-5.x` 和 `o3/o4` 模型使用 `client.responses.create()`：
- system message → `instructions`
- 其他 messages → `input`
- 不传 `temperature`（推理模型不支持）

其他模型使用 `client.chat.completions.create()`。

---

## 前端状态管理

三个 Zustand store，通过 `window.api` IPC 与后端同步：

### diary-store.ts
- `entries[]`, `activeEntryId`, `searchQuery`
- `loadEntries()`, `createEntry()`, `updateEntry()`, `deleteEntry()`, `search()`
- 自动清理空白日记（切换时如果上一篇空且 >5s 旧则删除）

### story-store.ts
- `stories[]`, `chapters[]`, `slots[]`, `activeStoryId`, `activeChapterId`
- 完整的 Story/Chapter/Slot CRUD
- `splitSlot()`, `mergeSlotWithPrevious()`, `reorderSlots()`

### settings-store.ts
- `settings` (theme, language, font, aiProvider, encryption, drunkMode...)
- `loadSettings()`, `updateSettings()`

---

## 核心模块详解

### DiaryEditor (`src/components/Editor/DiaryEditor.tsx`)

- Tiptap 编辑器 + `CharacterCount` + `Placeholder` 扩展
- `useAutoSave` 防抖 800ms → `window.api.diary.update()`
- `useEasterEggs` 处理空闲检测、触发词、树洞回声
- `useTypingSparks` 快速打字时生成粒子效果
- 右侧面板：JournalCard AI 手帐

### StoryEditor (`src/components/Story/StoryEditor.tsx`)

- 自定义 `SlotDivider` Tiptap Node（`---` 分隔 Slot）
- `htmlToSlotContents()` 解析编辑器 HTML 为 Slot 数组
- GenerationPanel：四阶段 Make it a Book 生成流程
- 集成 StoryboardPanel（右侧边栏）和 ScreenplayView（全屏弹窗）

### ScreenplayView (`src/components/Story/ScreenplayView.tsx`)

- `generateScreenplay()`：将已确认分镜发送给 AI 生成三幕式剧本
- `recoverJSONArray()`：容错 JSON 解析，处理 AI 输出截断
- SceneBlock：每场戏支持手动编辑（动作行、对白增删改）+ AI Copilot 改写
- 四阶段加载动画

### crypto.ts (`electron/services/crypto.ts`)

- `initEncryption(getSetting, setSetting)`：初始化或恢复 master key
- `encrypt(plaintext)` → `enc:iv:tag:ciphertext` 格式
- `decrypt(ciphertext)` → 原文（非 `enc:` 前缀直接返回，兼容未加密数据）
- `encryptBuffer(buf)` / `decryptBuffer(buf)` → 二进制加解密

### database.ts (`electron/services/database.ts`)

- `DiaryDatabase` 类封装所有 CRUD
- 构造时自动运行 schema 迁移（v1→v5）
- 所有敏感字段写入时 `enc()`，读取时 `dec()`
- Slot 跨章节排序：`JOIN chapters ORDER BY c.order_index, s.order_index`

---

## 测试体系

**框架**：Vitest 4.1，Node 环境
**总计**：130 tests across 6 suites

```bash
npm run pretest  # 重编译 better-sqlite3 为 Node.js 版本
npm test         # 运行所有测试
npm run test:watch  # 监听模式
```

### 测试环境 (`tests/setup.ts`)

Mock 了 `electron` 模块：
- `app.getPath()` → 系统临时目录
- `safeStorage.isEncryptionAvailable()` → false（测试中禁用加密避免 Keychain 依赖）

### 测试套件

| 文件 | Tests | 覆盖 |
|---|---|---|
| database.test.ts | 31 | 日记 CRUD、搜索、分页、字数统计、连续写作、成就、未来信件、设置 |
| slots.test.ts | 24 | Slot 增删改查、排序、跨章节排序、分镜/剧本数据持久化、Pipeline 状态、级联删除 |
| ai-provider.test.ts | 若干 | 工厂函数、OpenAI Chat vs Responses API 路由、Ollama fallback |
| achievements.test.ts | 若干 | 凌晨写作、连续 7 天、万字、情绪过山车、放弃与回来 |
| screenplay.test.ts | 若干 | 场景摘要构建、AI 响应解析、Copilot 编辑流程 |
| multimodal.test.ts | 若干 | VoiceService/ImageGenService 初始化、baseUrl 传递 |

---

## 构建与打包

```bash
# 开发模式（Vite HMR + Electron）
npm run dev

# 构建前端 + Electron
npm run build

# 打包 macOS .dmg
npm run dist

# 仅打包为目录（调试用）
npm run dist:dir
```

### 产物

- `dist/` — Vite 构建的前端静态资源
- `dist-electron/` — 编译后的 main.js + preload.js
- `release/` — electron-builder 输出的 .dmg / .app

### native 模块处理

`better-sqlite3` 是 C++ native 模块，需要针对 Electron 的 Node.js 版本编译：

- `scripts/rebuild-for-electron.js`：`npm run dev` / `npm run build` 时自动执行
- `npm run pretest`：测试前重编译回 Node.js 版本
- `package.json` 中 `asarUnpack: ["node_modules/better-sqlite3/**"]` 确保打包后能加载

---

## 数据与日志位置

| 内容 | 路径 |
|---|---|
| SQLite 数据库 | `~/Library/Application Support/treehole/treehole.db` |
| AI 生成的图片 | `~/Library/Application Support/treehole/media/` |
| TTS 音频文件 | `~/Library/Application Support/treehole/media/` |
| Electron 日志 | `~/Library/Logs/treehole/` |
| .env 文件 | 项目根目录 `/.env`（`OPENAI_API_KEY=sk-...`） |
| macOS Keychain | 系统钥匙串中 `com.treehole.diary` 条目 |

---

*最后更新：2026-03-15*
*第一个纯 vibe 项目，从零到一，没有回头路。*
