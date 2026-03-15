import { useEffect, useCallback, useMemo, useState, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { AnimatePresence, motion } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'
import { useAutoSave } from '../../hooks/useAutoSave'
import { useEasterEggs } from '../../hooks/useEasterEggs'
import { useTypingSparks, SparkLayer } from '../EasterEggs/TypingSparks'
import { JournalCard } from '../Journal/JournalCard'
import type { Achievement } from '../../types'

function countWords(text: string): number {
  const cleaned = text.replace(/<[^>]*>/g, '').trim()
  if (!cleaned) return 0
  const cjk = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g)?.length ?? 0
  const latin = cleaned.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').split(/\s+/).filter((w) => w.length > 0).length
  return cjk + latin
}

interface DiaryEditorProps {
  onAchievementCheck: (achievements: Achievement[]) => void
}

const PLACEHOLDERS = [
  '今天想说什么？',
  '在这里，你不需要假装...',
  '对着树洞说吧...',
  '写下你不敢发朋友圈的话...',
  '这里只有你自己...',
  '硅谷的今天，值得记录吗？',
]

export function DiaryEditor({ onAchievementCheck }: DiaryEditorProps) {
  const { entries, activeEntryId, updateEntry, createEntry } = useDiaryStore()
  const [wordCount, setWordCount] = useState(0)

  const activeEntry = useMemo(
    () => entries.find((e) => e.id === activeEntryId) ?? null,
    [entries, activeEntryId]
  )

  const placeholder = useMemo(
    () => PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)],
    []
  )

  const [localTitle, setLocalTitle] = useState(activeEntry?.title ?? '')
  const isComposingRef = useRef(false)

  useEffect(() => {
    if (!isComposingRef.current) {
      setLocalTitle(activeEntry?.title ?? '')
    }
  }, [activeEntry?.title, activeEntryId])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({ placeholder }),
      CharacterCount,
    ],
    content: activeEntry?.contentHtml || activeEntry?.content || '',
    editorProps: {
      attributes: {
        class: 'tiptap-editor prose prose-invert max-w-none outline-none min-h-[calc(100vh-12rem)]',
      },
    },
    onUpdate: ({ editor }) => {
      const text = editor.getText()
      const html = editor.getHTML()
      setWordCount(countWords(text))
      autoSave({ content: text, contentHtml: html })
      easterEggs.resetIdle()
    },
  })

  const handleSave = useCallback(
    async (input: any) => {
      await updateEntry(input)
      const achievements = await window.api.achievements.check(input.id)
      if (achievements?.length) onAchievementCheck(achievements)
    },
    [updateEntry, onAchievementCheck]
  )

  const autoSave = useAutoSave(activeEntryId, handleSave)

  const easterEggs = useEasterEggs(editor?.getText() ?? '')

  useEffect(() => {
    if (!editor || !activeEntry) return
    const currentContent = editor.getHTML()
    const newContent = activeEntry.contentHtml || activeEntry.content || ''
    if (currentContent !== newContent) {
      editor.commands.setContent(newContent, { emitUpdate: false })
    }
  }, [activeEntryId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!activeEntryId && entries.length > 0) {
      useDiaryStore.getState().setActiveEntry(entries[0].id)
    }
  }, [activeEntryId, entries.length])

  const [showJournal, setShowJournal] = useState(false)
  const editorAreaRef = useRef<HTMLDivElement>(null)
  const sparks = useTypingSparks(editorAreaRef)

  return (
    <div className="h-full flex relative">
      {/* Writing area */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${showJournal ? 'mr-0' : ''}`}>
        {/* Title input */}
        <div className="px-12 pt-6 pb-2">
          <input
            type="text"
            value={localTitle}
            onChange={(e) => {
              setLocalTitle(e.target.value)
              if (!isComposingRef.current && activeEntryId) {
                updateEntry({ id: activeEntryId, title: e.target.value })
              }
            }}
            onCompositionStart={() => { isComposingRef.current = true }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false
              if (activeEntryId) {
                updateEntry({ id: activeEntryId, title: (e.target as HTMLInputElement).value })
              }
            }}
            placeholder="无题"
            className="w-full text-2xl font-bold bg-transparent text-text-primary
                       placeholder:text-text-muted/40 placeholder:italic outline-none"
            style={{ fontFamily: 'var(--font-writing)' }}
          />
          <div className="text-xs text-text-muted/60 mt-1 italic">
            {activeEntry && new Date(activeEntry.createdAt).toLocaleString('zh-CN')}
          </div>
        </div>

        {/* Editor */}
        <div ref={editorAreaRef} className="flex-1 overflow-y-auto px-12 py-4 relative" style={{ fontFamily: 'var(--font-writing)' }}>
          <EditorContent editor={editor} />
          <SparkLayer sparks={sparks} />
        </div>

        {/* Bottom bar */}
        <div className="px-12 py-3 flex items-center justify-between text-xs text-text-muted/60 border-t border-border/30">
          <div className="flex items-center gap-4">
            <span>{wordCount} 字</span>
            {activeEntry?.tags && activeEntry.tags.length > 0 && (
              <div className="flex gap-1">
                {activeEntry.tags.map((tag) => (
                  <span key={tag} className="px-1.5 py-0.5 bg-bg-tertiary/50 rounded text-text-secondary">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowJournal(!showJournal)}
              className="text-text-muted/50 hover:text-accent transition-colors cursor-pointer"
              title="AI 手帐"
              style={{ fontFamily: 'var(--font-writing)' }}
            >
              {showJournal ? '收起手帐 ←' : '✨ 手帐'}
            </button>
            <span className="text-text-muted/30 italic">墨迹已存</span>
          </div>
        </div>
      </div>

      {/* Journal panel */}
      <AnimatePresence>
        {showJournal && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 360, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="border-l border-border/30 overflow-y-auto overflow-x-hidden bg-bg-primary/50 backdrop-blur-sm"
          >
            <div className="p-5 w-[360px]">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">📔</span>
                <h3 className="text-sm font-semibold text-text-primary" style={{ fontFamily: 'var(--font-writing)' }}>
                  AI 手帐
                </h3>
              </div>
              <p className="text-xs text-text-muted/60 mb-4 italic">
                让 AI 为你的日记赋予独特的视觉灵魂
              </p>
              <JournalCard />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Easter Egg: Tree hole echo */}
      <AnimatePresence>
        {easterEggs.echoText && (
          <motion.div
            className="absolute bottom-32 left-1/2 -translate-x-1/2 pointer-events-none max-w-sm text-center"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 0.2, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 1.5 }}
          >
            <p className="text-text-muted/30 text-sm italic" style={{ fontFamily: 'var(--font-writing)' }}>
              ...{easterEggs.echoText}...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Easter Egg: Breathing animation */}
      <AnimatePresence>
        {easterEggs.showBreathing && (
          <motion.div
            className="absolute inset-0 pointer-events-none flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="w-32 h-32 rounded-full border border-accent/20"
              animate={{
                scale: [1, 1.3, 1],
                opacity: [0.1, 0.3, 0.1],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Easter Egg: Philosophical quote */}
      <AnimatePresence>
        {easterEggs.showQuote && easterEggs.quote && (
          <motion.div
            className="absolute bottom-20 left-1/2 -translate-x-1/2 pointer-events-none
                       text-text-muted/40 text-sm italic max-w-md text-center"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 1 }}
          >
            {easterEggs.quote}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Easter Egg: Trigger flash message */}
      <AnimatePresence>
        {easterEggs.showFlash && easterEggs.flashMessage && (
          <motion.div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2
                       bg-bg-secondary/90 backdrop-blur-sm px-8 py-4 rounded-2xl
                       text-text-primary text-base font-medium shadow-lg z-50
                       border border-accent/20"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', damping: 20 }}
          >
            {easterEggs.flashMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
