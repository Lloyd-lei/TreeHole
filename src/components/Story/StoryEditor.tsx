import { useEffect, useCallback, useMemo, useState, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { motion, AnimatePresence } from 'framer-motion'
import { useStoryStore } from '../../stores/story-store'
import { IconBookOpen } from '../Icons'

export function StoryEditor() {
  const {
    activeStoryId, stories, chapters, activeChapterId,
    setActiveStory, setActiveChapter, createChapter, updateChapter, deleteChapter,
    updateStory, loadChapters,
  } = useStoryStore((s) => s)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  const story = useMemo(() => stories.find((s) => s.id === activeStoryId), [stories, activeStoryId])
  const activeChap = useMemo(() => chapters.find((c) => c.id === activeChapterId), [chapters, activeChapterId])

  const [localTitle, setLocalTitle] = useState('')
  const [localStoryTitle, setLocalStoryTitle] = useState('')
  const [localDesc, setLocalDesc] = useState('')
  const isComposingRef = useRef(false)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (!isComposingRef.current) {
      setLocalTitle(activeChap?.title ?? '')
    }
  }, [activeChap?.title, activeChapterId])

  useEffect(() => {
    setLocalStoryTitle(story?.title ?? '')
    setLocalDesc(story?.description ?? '')
  }, [story?.id])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({ placeholder: '开始书写这一章...' }),
      CharacterCount,
    ],
    editorProps: {
      attributes: {
        class: 'prose prose-invert max-w-none outline-none min-h-[300px] px-2 py-3',
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (!activeChapterId) return
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(() => {
        updateChapter({
          id: activeChapterId,
          content: ed.getText(),
          contentHtml: ed.getHTML(),
        })
      }, 800)
    },
  })

  useEffect(() => {
    if (editor && activeChap) {
      const currentHtml = editor.getHTML()
      if (currentHtml !== activeChap.contentHtml && activeChap.contentHtml) {
        editor.commands.setContent(activeChap.contentHtml, { emitUpdate: false })
      } else if (!activeChap.contentHtml && currentHtml !== '<p></p>') {
        editor.commands.setContent('', { emitUpdate: false })
      }
    }
  }, [editor, activeChapterId])

  const handleNewChapter = useCallback(async () => {
    if (!activeStoryId) return
    await createChapter({ storyId: activeStoryId })
  }, [activeStoryId, createChapter])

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

  if (!activeStoryId || !story) return null

  return (
    <div className="h-full flex">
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

        <div className="p-2">
          <button
            onClick={handleNewChapter}
            className="w-full py-1.5 text-xs text-accent bg-accent/8 rounded-lg hover:bg-accent/15 transition-colors cursor-pointer"
          >
            + 新章节
          </button>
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
      </div>

      {/* Editor area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {activeChap ? (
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
              <span>{editor?.storage.characterCount?.words?.() ?? 0} 字</span>
              <span>第 {chapters.indexOf(activeChap) + 1} / {chapters.length} 章</span>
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
    </div>
  )
}
