import { useEffect, useCallback, useMemo, useState, useRef } from 'react'
import { useEditor, EditorContent, Node, mergeAttributes } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { motion } from 'framer-motion'
import { useStoryStore } from '../../stores/story-store'
import { useSettingsStore } from '../../stores/settings-store'
import { IconBookOpen } from '../Icons'
import { BookViewerModal } from '../Journal/BookViewer'
import { StoryboardPanel } from './StoryboardPanel'
import { ScreenplayView } from './ScreenplayView'
import { DOMSerializer } from '@tiptap/pm/model'
import type { Slot, BookPanel, BookChapter, JournalBook, VisualStyleGuide } from '../../types'

// ─── Custom Tiptap node: slot divider ────────────────────

const SlotDivider = Node.create({
  name: 'slotDivider',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,

  parseHTML() {
    return [{ tag: 'hr[data-slot-divider]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['hr', mergeAttributes(HTMLAttributes, { 'data-slot-divider': '', class: 'slot-divider' })]
  },

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const { $anchor } = editor.state.selection
        const posBefore = $anchor.before()
        if (posBefore >= 1) {
          const nodeBefore = editor.state.doc.resolve(posBefore).nodeBefore
          if (nodeBefore?.type.name === 'slotDivider') {
            editor.commands.deleteRange({ from: posBefore - 1, to: posBefore })
            return true
          }
        }
        return false
      },
    }
  },
})

// ─── Helpers ──────────────────────────────────────────────

interface GenProgress {
  phase: 'mood' | 'plan' | 'illustrate' | 'assemble'
  message: string
  detail?: string
  thumbnails: string[]
  totalPanels: number
  donePanels: number
}

const PHASE_LABELS: Record<string, string> = {
  mood: '情绪 X 光',
  plan: '导演企划',
  illustrate: '分镜绘制',
  assemble: '装帧成书',
}

const PHASE_MESSAGES: Record<string, string[]> = {
  mood: ['AI 正在阅读你的灵魂...', '感知每一章的情绪暗流...'],
  plan: ['构思视觉风格指南...', '为每一章编排分镜脚本...'],
  illustrate: ['水墨正在晕染...', '画笔落下第一笔...'],
  assemble: ['装订中...', '最后的润色...'],
}

function pickMsg(phase: string): string {
  const msgs = PHASE_MESSAGES[phase] || ['处理中...']
  return msgs[Math.floor(Math.random() * msgs.length)]
}

function countWords(text: string): number {
  const cleaned = text.replace(/<[^>]*>/g, '').trim()
  if (!cleaned) return 0
  const cjk = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g)?.length ?? 0
  const latin = cleaned.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').split(/\s+/).filter((w) => w.length > 0).length
  return cjk + latin
}

function parseJSON(text: string): any {
  const cleaned = text.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
  try { return JSON.parse(cleaned) } catch { return {} }
}

const DIVIDER_MARKER = '<!-- SLOT_DIVIDER -->'

function slotsToHtml(slots: Slot[]): string {
  return slots.map((s) => s.rawContentHtml || `<p>${s.rawContent}</p>`).join(`<hr data-slot-divider>`)
}

function htmlToSlotContents(editor: any): { text: string; html: string }[] {
  const doc = editor.state.doc
  const result: { text: string; html: string }[] = []
  let currentNodes: any[] = []

  doc.forEach((node: any) => {
    if (node.type.name === 'slotDivider') {
      result.push(flushNodes(editor, currentNodes))
      currentNodes = []
    } else {
      currentNodes.push(node)
    }
  })
  result.push(flushNodes(editor, currentNodes))
  return result
}

function flushNodes(editor: any, nodes: any[]): { text: string; html: string } {
  if (nodes.length === 0) return { text: '', html: '' }
  const { schema } = editor.state
  const doc = schema.topNodeType.create(null, nodes)
  const div = document.createElement('div')
  const serializer = DOMSerializer.fromSchema(schema)
  const fragment = serializer.serializeFragment(doc.content)
  div.appendChild(fragment)
  return { text: doc.textContent, html: div.innerHTML }
}

// ─── Main Component ────────────────────────────────────

export function StoryEditor() {
  const {
    activeStoryId, stories, chapters, activeChapterId, slots,
    setActiveStory, setActiveChapter, createChapter, updateChapter, deleteChapter,
    updateStory, loadSlots, loadAllSlotsForStory, createSlot, updateSlot,
  } = useStoryStore((s) => s)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  const story = useMemo(() => stories.find((s) => s.id === activeStoryId), [stories, activeStoryId])
  const activeChap = useMemo(() => chapters.find((c) => c.id === activeChapterId), [chapters, activeChapterId])
  const sortedSlots = useMemo(() => [...slots].filter((s) => s.chapterId === activeChapterId).sort((a, b) => a.orderIndex - b.orderIndex), [slots, activeChapterId])

  const [localTitle, setLocalTitle] = useState('')
  const [localStoryTitle, setLocalStoryTitle] = useState('')
  const [localDesc, setLocalDesc] = useState('')
  const isComposingRef = useRef(false)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const slotsRef = useRef<Slot[]>([])
  const isLoadingContent = useRef(false)

  useEffect(() => { slotsRef.current = sortedSlots }, [sortedSlots])

  useEffect(() => {
    if (!isComposingRef.current) setLocalTitle(activeChap?.title ?? '')
  }, [activeChap?.title, activeChapterId])

  useEffect(() => {
    setLocalStoryTitle(story?.title ?? '')
    setLocalDesc(story?.description ?? '')
  }, [story?.id])

  // Load slots when chapter changes
  useEffect(() => {
    if (activeChapterId) loadSlots(activeChapterId)
  }, [activeChapterId, loadSlots])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, horizontalRule: false }),
      Placeholder.configure({ placeholder: '开始书写这一章... (⌘+Enter 插入场景分隔线)' }),
      CharacterCount,
      SlotDivider,
    ],
    editorProps: {
      attributes: { class: 'prose prose-invert max-w-none outline-none min-h-[300px] px-2 py-3' },
    },
    onUpdate: ({ editor: ed }) => {
      if (!activeChapterId || isLoadingContent.current) return
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(() => {
        saveEditorToSlots(ed)
      }, 1000)
    },
  })

  // Add keyboard shortcut for Cmd+Enter to insert slot divider
  useEffect(() => {
    if (!editor) return
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        editor.chain().focus().insertContent({ type: 'slotDivider' }).createParagraphNear().run()
      }
    }
    const el = editor.view.dom
    el.addEventListener('keydown', handler)
    return () => el.removeEventListener('keydown', handler)
  }, [editor])

  const saveEditorToSlots = useCallback(async (ed: any) => {
    if (!activeChapterId || !activeStoryId) return
    const contents = htmlToSlotContents(ed)
    const currentSlots = slotsRef.current

    for (let i = 0; i < contents.length; i++) {
      if (i < currentSlots.length) {
        const s = currentSlots[i]
        if (s.rawContent !== contents[i].text || s.rawContentHtml !== contents[i].html) {
          await updateSlot({ id: s.id, rawContent: contents[i].text, rawContentHtml: contents[i].html })
        }
      } else {
        await createSlot({
          chapterId: activeChapterId,
          storyId: activeStoryId,
          rawContent: contents[i].text,
          rawContentHtml: contents[i].html,
          orderIndex: i,
        })
      }
    }

    if (contents.length < currentSlots.length) {
      for (let i = contents.length; i < currentSlots.length; i++) {
        await window.api.slots.delete(currentSlots[i].id)
      }
    }

    await loadSlots(activeChapterId)
  }, [activeChapterId, activeStoryId, updateSlot, createSlot, loadSlots])

  // Load editor content from slots
  useEffect(() => {
    if (!editor || !activeChapterId) return
    isLoadingContent.current = true

    if (sortedSlots.length > 0) {
      const html = slotsToHtml(sortedSlots)
      editor.commands.setContent(html, { emitUpdate: false })
    } else if (activeChap?.content) {
      editor.commands.setContent(activeChap.contentHtml || `<p>${activeChap.content}</p>`, { emitUpdate: false })
    } else {
      editor.commands.setContent('', { emitUpdate: false })
    }

    setTimeout(() => { isLoadingContent.current = false }, 100)
  }, [editor, activeChapterId, sortedSlots.length > 0 ? sortedSlots.map((s) => s.id).join(',') : ''])

  const handleNewChapter = useCallback(async () => {
    if (!activeStoryId) return
    const ch = await createChapter({ storyId: activeStoryId })
    await createSlot({ chapterId: ch.id, storyId: activeStoryId, rawContent: '', rawContentHtml: '' })
  }, [activeStoryId, createChapter, createSlot])

  const handleDeleteChapter = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    if (confirmDeleteId === id) {
      clearTimeout(timerRef.current)
      setConfirmDeleteId(null)
      deleteChapter(id)
    } else {
      setConfirmDeleteId(id)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setConfirmDeleteId(null), 3000)
    }
  }, [confirmDeleteId, deleteChapter])

  const handleChapterTitleBlur = useCallback(() => {
    if (activeChapterId && localTitle !== activeChap?.title) {
      updateChapter({ id: activeChapterId, title: localTitle })
    }
  }, [activeChapterId, localTitle, activeChap?.title, updateChapter])

  const handleStoryMetaBlur = useCallback(() => {
    if (!activeStoryId) return
    if (localStoryTitle !== story?.title || localDesc !== story?.description) {
      updateStory({ id: activeStoryId, title: localStoryTitle, description: localDesc })
    }
  }, [activeStoryId, localStoryTitle, localDesc, story, updateStory])

  // ─── Book generation (kept for backward compat) ──────

  const settings = useSettingsStore((s) => s.settings)
  const [bookData, setBookData] = useState<JournalBook | null>(null)
  const [showBookViewer, setShowBookViewer] = useState(false)
  const [bookError, setBookError] = useState<string | null>(null)
  const [genProgress, setGenProgress] = useState<GenProgress | null>(null)
  const cancelRef = useRef(false)
  const [showStoryboard, setShowStoryboard] = useState(false)
  const [showScreenplay, setShowScreenplay] = useState(false)

  useEffect(() => {
    if (story?.bookData && (story.bookData as any).chapters) {
      setBookData(story.bookData)
    } else {
      setBookData(null)
    }
  }, [story?.id, story?.bookData])

  const generateBook = useCallback(async () => {
    if (!activeStoryId || chapters.length === 0) return
    cancelRef.current = false
    setBookError(null)
    const progress: GenProgress = { phase: 'mood', message: pickMsg('mood'), thumbnails: [], totalPanels: 0, donePanels: 0 }
    setGenProgress({ ...progress })

    try {
      const config = settings.aiProvider
      // Use storyboard data from slots if available
      const allSlots = await window.api.slots.getAll(activeStoryId, true) as Slot[]
      const hasStoryboard = allSlots.some((s) => s.storyboardData?.confirmed)

      // Phase 1: Mood
      const moodResults = await Promise.all(
        chapters.map((ch) => {
          const chSlots = allSlots.filter((s) => s.chapterId === ch.id)
          const text = chSlots.length > 0 ? chSlots.map((s) => s.rawContent).join('\n') : ch.content || '无内容'
          return window.api.ai.analyzeMood(text, config)
        })
      )
      const reflectResults = await Promise.all(
        chapters.map((ch) => {
          const chSlots = allSlots.filter((s) => s.chapterId === ch.id)
          const text = chSlots.length > 0 ? chSlots.map((s) => s.rawContent).join('\n') : ch.content || '无内容'
          return window.api.ai.reflect(text, config)
        })
      )
      if (cancelRef.current) return

      // Phase 2: Plan
      progress.phase = 'plan'
      progress.message = pickMsg('plan')
      setGenProgress({ ...progress })

      const chapterSummaries = chapters.map((ch, i) => ({
        index: i + 1,
        title: ch.title || `第${i + 1}章`,
        mood: moodResults[i].tags.join(', '),
        moodScore: moodResults[i].score,
      }))

      const styleResp = await window.api.ai.chat([{
        role: 'user',
        content: `You are a cinematic art director. Based on this multi-chapter story, create a visual style guide.
Story title: "${story?.title || '无题'}"
Chapters: ${JSON.stringify(chapterSummaries)}
Return ONLY valid JSON:
{"artStyle":"illustration style in English","colorPalette":["#hex1","#hex2","#hex3"],"illustrationMood":"English mood","bookTitle":"Chinese title","subtitle":"Chinese subtitle or null"}`,
      }], config, { maxTokens: 500, temperature: 0.7 })
      if (cancelRef.current) return

      const styleParsed = parseJSON(styleResp)
      const styleGuide: VisualStyleGuide = {
        artStyle: styleParsed.artStyle || 'ink wash with sepia undertones',
        colorPalette: styleParsed.colorPalette || ['#f5f0e8', '#c4a35a', '#1a1410'],
        illustrationMood: styleParsed.illustrationMood || 'cinematic, melancholic',
      }
      const bookTitle = styleParsed.bookTitle || story?.title || '无题'
      const bookSubtitle = styleParsed.subtitle || null

      // Build panels from storyboard data or AI
      const chapterPlans: any[] = []
      for (let i = 0; i < chapters.length; i++) {
        if (cancelRef.current) return
        progress.detail = `第 ${i + 1} / ${chapters.length} 章`
        setGenProgress({ ...progress })

        const ch = chapters[i]
        const chSlots = allSlots.filter((s) => s.chapterId === ch.id).sort((a, b) => a.orderIndex - b.orderIndex)
        const confirmedSlots = chSlots.filter((s) => s.storyboardData?.confirmed)

        if (confirmedSlots.length > 0) {
          const panels = confirmedSlots.map((s) => ({
            content: s.rawContent,
            illustrationPrompt: s.storyboardData!.visualDescription,
            marginDoodle: null,
          }))
          chapterPlans.push({
            fontStyle: 'serif',
            bgTint: '#f5f0e8',
            musicSuggestion: confirmedSlots[0]?.storyboardData?.musicCue || 'ambient',
            panels,
          })
        } else {
          const fullText = chSlots.length > 0 ? chSlots.map((s) => s.rawContent).join('\n\n') : ch.content || ''
          const resp = await window.api.ai.chat([{
            role: 'user',
            content: `You are a storyboard artist. Split this text into 2-6 panels. Each panel's "content" must contain FULL original text.
Chapter "${ch.title || '无题'}": "${fullText.slice(0, 6000)}"
Mood: ${moodResults[i].tags.join(', ')}
Art style: ${styleGuide.artStyle}
Return ONLY valid JSON:
{"fontStyle":"handwritten|serif|typewriter","bgTint":"#hex warm muted","musicSuggestion":"ambient|folk|classical|jazz|cinematic","panels":[{"content":"full text","illustrationPrompt":"scene in English","marginDoodle":"or null"}]}`,
          }], config, { maxTokens: 4000, temperature: 0.6 })
          chapterPlans.push(parseJSON(resp))
        }
      }
      if (cancelRef.current) return

      // Phase 3: Illustrate
      let totalPanels = 1
      for (const cp of chapterPlans) totalPanels += (cp.panels?.length || 0)
      progress.phase = 'illustrate'
      progress.message = pickMsg('illustrate')
      progress.totalPanels = totalPanels
      progress.donePanels = 0
      setGenProgress({ ...progress })

      async function genImage(prompt: string, mood: string): Promise<string | null> {
        try {
          const fullPrompt = `${prompt}. Style: ${styleGuide.artStyle}. No text, no words, no letters.`
          const result = await window.api.ai.generateImage(fullPrompt, mood, config)
          if (result.localPath) return await window.api.media.read(result.localPath)
          return result.url || null
        } catch { return null }
      }

      const coverIllustration = await genImage(`Book cover. ${styleGuide.illustrationMood}. Theme: ${bookTitle}`, 'cover')
      progress.donePanels = 1
      if (coverIllustration) progress.thumbnails.push(coverIllustration)
      setGenProgress({ ...progress })

      const bookChapters: BookChapter[] = []
      for (let i = 0; i < chapters.length; i++) {
        if (cancelRef.current) return
        const ch = chapters[i]
        const plan = chapterPlans[i]
        const mood = moodResults[i]
        const reflect = reflectResults[i]

        const panels: BookPanel[] = []
        const rawPanels = plan.panels || []
        for (let j = 0; j < rawPanels.length; j++) {
          if (cancelRef.current) return
          const rp = rawPanels[j]
          progress.detail = `第${i + 1}章 分镜${j + 1}/${rawPanels.length}`
          setGenProgress({ ...progress })

          const illustration = await genImage(rp.illustrationPrompt || '', mood.tags[0] || 'mood')
          progress.donePanels++
          if (illustration) progress.thumbnails.push(illustration)
          setGenProgress({ ...progress })

          panels.push({
            panelIndex: j,
            content: rp.content || '',
            illustration,
            illustrationPrompt: rp.illustrationPrompt || '',
            marginDoodle: rp.marginDoodle || null,
          })
        }

        const rawTint = plan.bgTint || '#f5f0e8'
        const bgTint = rawTint.match(/^#[0-3]/) ? '#f5f0e8' : rawTint

        bookChapters.push({
          chapterIndex: i,
          title: ch.title || `第${i + 1}章`,
          panels,
          mood: mood.tags.join(', '),
          moodScore: mood.score,
          moodColor: mood.color,
          emotionalTags: mood.tags,
          musicSuggestion: plan.musicSuggestion || 'ambient',
          fontStyle: plan.fontStyle || 'serif',
          bgTint,
          reflection: reflect.questions?.length > 0 ? reflect.questions[0] : null,
        })
      }

      // Phase 4: Assemble
      progress.phase = 'assemble'
      progress.message = pickMsg('assemble')
      setGenProgress({ ...progress })

      const book: JournalBook = {
        title: bookTitle,
        subtitle: bookSubtitle,
        styleGuide,
        chapters: bookChapters,
        coverIllustration,
        generatedAt: new Date().toISOString(),
        narratorVoice: 'nova',
      }
      setBookData(book)
      await updateStory({ id: activeStoryId, bookData: book })
    } catch (err: any) {
      if (!cancelRef.current) setBookError(err.message || 'Book generation failed')
    } finally {
      setGenProgress(null)
    }
  }, [activeStoryId, chapters, story?.title, settings.aiProvider, updateStory])

  const cancelGeneration = useCallback(() => {
    cancelRef.current = true
    setGenProgress(null)
  }, [])

  if (!activeStoryId || !story) return null

  const slotCount = sortedSlots.length
  const hasAnyStoryboard = sortedSlots.some((s) => s.storyboardData)

  return (
    <div className="h-full flex relative">
      {showBookViewer && bookData && (
        <BookViewerModal book={bookData} onClose={() => setShowBookViewer(false)} />
      )}
      {showScreenplay && (
        <ScreenplayView story={story} chapters={chapters} onClose={() => setShowScreenplay(false)} />
      )}

      {/* Chapter sidebar */}
      <div className="w-56 bg-bg-secondary/50 border-r border-border/30 flex flex-col shrink-0">
        <div className="p-3 border-b border-border/30">
          <button
            onClick={() => setActiveStory(null)}
            className="text-xs text-text-muted hover:text-accent transition-colors cursor-pointer mb-2 flex items-center gap-1"
          >
            ← 返回作品列表
          </button>
          <input
            value={localStoryTitle}
            onChange={(e) => setLocalStoryTitle(e.target.value)}
            onBlur={handleStoryMetaBlur}
            className="w-full bg-transparent text-sm font-bold text-text-primary outline-none truncate"
            style={{ fontFamily: 'var(--font-writing)' }}
            placeholder="作品标题"
          />
          <textarea
            value={localDesc}
            onChange={(e) => setLocalDesc(e.target.value)}
            onBlur={handleStoryMetaBlur}
            className="w-full bg-transparent text-xs text-text-muted outline-none mt-1 resize-none"
            rows={2}
            placeholder="简介..."
          />
        </div>

        <div className="p-2 space-y-1.5">
          <button onClick={handleNewChapter}
            className="w-full py-1.5 text-xs text-accent bg-accent/8 rounded-lg hover:bg-accent/15 transition-colors cursor-pointer">
            + 新章节
          </button>

          {chapters.length > 0 && (
            <>
              <button
                onClick={() => setShowStoryboard((v) => !v)}
                className={`w-full py-1.5 text-xs rounded-lg transition-all cursor-pointer border border-border/20
                  ${showStoryboard ? 'bg-accent/15 text-accent border-accent/20' : 'bg-bg-tertiary/50 text-text-secondary hover:text-accent hover:bg-accent/8 hover:border-accent/15'}`}
                style={{ fontFamily: 'var(--font-writing)' }}
              >
                {showStoryboard ? '关闭分镜面板' : '分镜解析'}
              </button>

              <button
                onClick={() => { loadAllSlotsForStory(activeStoryId!); setShowScreenplay(true) }}
                className="w-full py-1.5 text-xs rounded-lg transition-all cursor-pointer
                           bg-bg-tertiary/50 text-text-secondary hover:text-accent hover:bg-accent/8
                           border border-border/20 hover:border-accent/15"
                style={{ fontFamily: 'var(--font-writing)' }}
              >
                剧本大纲
              </button>

              <button
                onClick={bookData ? () => setShowBookViewer(true) : generateBook}
                disabled={!!genProgress}
                className="w-full py-1.5 text-xs rounded-lg transition-all cursor-pointer
                           bg-bg-tertiary/50 text-text-secondary hover:text-accent hover:bg-accent/8
                           disabled:opacity-30 disabled:cursor-not-allowed border border-border/20 hover:border-accent/15"
                style={{ fontFamily: 'var(--font-writing)' }}
              >
                {bookData ? 'Open Book' : 'Make it a Book'}
              </button>
              {bookData && (
                <button
                  onClick={generateBook}
                  disabled={!!genProgress}
                  className="w-full py-1 text-[10px] text-text-muted/50 hover:text-accent/70 transition-colors cursor-pointer"
                >
                  重新生成
                </button>
              )}
            </>
          )}
          {bookError && <p className="text-red-400/70 text-[10px] px-1">{bookError}</p>}
        </div>

        <div className="flex-1 overflow-y-auto px-1 space-y-0.5">
          {chapters.map((ch, i) => (
            <div key={ch.id} className="group relative">
              <button
                onClick={() => setActiveChapter(ch.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all cursor-pointer pr-7
                  ${ch.id === activeChapterId
                    ? 'bg-tree/25 text-text-primary border-l-2 border-accent/50'
                    : 'text-text-secondary hover:bg-bg-hover/40 border-l-2 border-transparent'
                  }`}
                style={{ fontFamily: 'var(--font-writing)' }}
              >
                <span className="text-text-muted/40 mr-1">{i + 1}.</span>
                {ch.title || '无标题章节'}
              </button>
              <button
                onClick={(e) => handleDeleteChapter(e, ch.id)}
                className={`absolute right-1 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center
                            rounded text-[10px] transition-all cursor-pointer
                  ${confirmDeleteId === ch.id
                    ? 'bg-red-500/20 text-red-400 opacity-100'
                    : 'opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400 hover:bg-red-500/10'
                  }`}
              >
                {confirmDeleteId === ch.id ? '!' : '×'}
              </button>
            </div>
          ))}
        </div>

        {/* Pipeline state indicator */}
        <div className="px-3 py-2 border-t border-border/30">
          <div className="flex items-center gap-1">
            {(['draft', 'storyboarding', 'screenplay', 'complete'] as const).map((phase) => (
              <div
                key={phase}
                className={`flex-1 h-1 rounded-full transition-all ${
                  story.pipelineState === phase ? 'bg-accent' :
                  (['draft', 'storyboarding', 'screenplay', 'complete'].indexOf(phase) <
                   ['draft', 'storyboarding', 'screenplay', 'complete'].indexOf(story.pipelineState))
                    ? 'bg-accent/30' : 'bg-bg-tertiary/50'
                }`}
              />
            ))}
          </div>
          <p className="text-[9px] text-text-muted/40 mt-1 text-center">
            {story.pipelineState === 'draft' ? '草稿' :
             story.pipelineState === 'storyboarding' ? '分镜中' :
             story.pipelineState === 'screenplay' ? '剧本中' : '完成'}
          </p>
        </div>
      </div>

      {/* Main editor area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {genProgress ? (
          <GenerationPanel progress={genProgress} onCancel={cancelGeneration} />
        ) : activeChap ? (
          <>
            <div className="px-8 pt-6 pb-2">
              <input
                value={localTitle}
                onChange={(e) => setLocalTitle(e.target.value)}
                onCompositionStart={() => { isComposingRef.current = true }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false
                  setLocalTitle((e.target as HTMLInputElement).value)
                }}
                onBlur={handleChapterTitleBlur}
                placeholder="章节标题..."
                className="w-full text-2xl font-bold bg-transparent text-text-primary outline-none
                           placeholder:text-text-muted/30 border-b border-border/20 pb-2"
                style={{ fontFamily: 'var(--font-writing)' }}
              />
            </div>
            <div className="flex-1 overflow-y-auto px-8 pb-16">
              <EditorContent editor={editor} />
            </div>
            <div className="px-8 py-2 border-t border-border/20 flex justify-between text-xs text-text-muted/40">
              <span>{countWords(editor?.getText() ?? '')} 字</span>
              <span>
                {slotCount} 个场景 · 第 {chapters.indexOf(activeChap) + 1}/{chapters.length} 章
                {hasAnyStoryboard && <span className="ml-2 text-accent/40">已有分镜</span>}
              </span>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <IconBookOpen size={40} className="mx-auto mb-3 opacity-15" />
              <p className="text-text-muted text-sm" style={{ fontFamily: 'var(--font-writing)' }}>
                {chapters.length > 0 ? '选择一个章节开始编辑' : '创建第一个章节吧'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Storyboard panel (right sidebar) */}
      {showStoryboard && activeChapterId && (
        <StoryboardPanel
          slots={sortedSlots}
          chapter={activeChap!}
          story={story}
          onClose={() => setShowStoryboard(false)}
        />
      )}
    </div>
  )
}

function GenerationPanel({ progress, onCancel }: { progress: GenProgress; onCancel: () => void }) {
  const phases = ['mood', 'plan', 'illustrate', 'assemble'] as const
  const currentIdx = phases.indexOf(progress.phase as any)

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <div className="max-w-lg w-full space-y-8">
        <div className="flex items-center justify-between gap-2">
          {phases.map((p, i) => (
            <div key={p} className="flex items-center gap-2 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 transition-all duration-500
                ${i < currentIdx ? 'bg-accent/30 text-accent' : i === currentIdx ? 'bg-accent text-bg-primary' : 'bg-bg-tertiary/50 text-text-muted/30'}`}>
                {i < currentIdx ? '✓' : i + 1}
              </div>
              <span className={`text-[11px] hidden sm:block ${i === currentIdx ? 'text-text-primary' : 'text-text-muted/40'}`}
                style={{ fontFamily: 'var(--font-writing)' }}>
                {PHASE_LABELS[p]}
              </span>
              {i < phases.length - 1 && (
                <div className={`flex-1 h-px mx-1 ${i < currentIdx ? 'bg-accent/30' : 'bg-border/20'}`} />
              )}
            </div>
          ))}
        </div>

        <div className="text-center space-y-2">
          <motion.p
            key={progress.message}
            className="text-text-secondary text-sm"
            style={{ fontFamily: 'var(--font-writing)' }}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {progress.message}
          </motion.p>
          {progress.detail && <p className="text-text-muted/40 text-xs">{progress.detail}</p>}
        </div>

        {progress.phase === 'illustrate' && progress.totalPanels > 0 && (
          <div className="space-y-1">
            <div className="h-1 bg-bg-tertiary/50 rounded-full overflow-hidden">
              <motion.div className="h-full bg-accent/60 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${(progress.donePanels / progress.totalPanels) * 100}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
            <p className="text-[10px] text-text-muted/40 text-center">
              {progress.donePanels} / {progress.totalPanels}
            </p>
          </div>
        )}

        {progress.thumbnails.length > 0 && (
          <div className="flex flex-wrap gap-2 justify-center">
            {progress.thumbnails.slice(-6).map((thumb, i) => (
              <motion.img key={i} src={thumb} alt=""
                className="w-16 h-16 rounded-lg object-cover opacity-70"
                style={{ filter: 'sepia(0.2) saturate(0.8)' }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 0.7, scale: 1 }}
              />
            ))}
          </div>
        )}

        <div className="flex justify-center">
          <motion.div className="w-2 h-2 rounded-full bg-accent/40"
            animate={{ scale: [1, 1.5, 1], opacity: [0.4, 0.8, 0.4] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>

        <div className="text-center">
          <button onClick={onCancel}
            className="text-xs text-text-muted/40 hover:text-red-400/60 transition-colors cursor-pointer">
            取消生成
          </button>
        </div>
      </div>
    </div>
  )
}
