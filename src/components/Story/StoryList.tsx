import { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStoryStore } from '../../stores/story-store'
import { IconBookOpen, IconSparkle } from '../Icons'
import { format } from 'date-fns'

export function StoryList() {
  const { stories, activeStoryId, isLoading, loadStories, createStory, deleteStory, setActiveStory } = useStoryStore((s) => s)
  const [isCreating, setIsCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => { loadStories() }, [loadStories])

  const handleCreate = useCallback(async () => {
    if (!newTitle.trim()) return
    await createStory({ title: newTitle.trim() })
    setNewTitle('')
    setIsCreating(false)
  }, [newTitle, createStory])

  const handleDelete = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    if (confirmDeleteId === id) {
      clearTimeout(timerRef.current)
      setConfirmDeleteId(null)
      deleteStory(id)
    } else {
      setConfirmDeleteId(id)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setConfirmDeleteId(null), 3000)
    }
  }, [confirmDeleteId, deleteStory])

  if (activeStoryId) return null

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <IconBookOpen size={28} color="var(--color-accent)" />
            <div>
              <h1 className="text-xl font-bold text-text-primary" style={{ fontFamily: 'var(--font-writing)' }}>
                作品集
              </h1>
              <p className="text-xs text-text-muted">你的中长篇创作空间</p>
            </div>
          </div>
          <button
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-accent/10 text-accent rounded-lg text-sm font-medium
                       hover:bg-accent/20 transition-colors cursor-pointer border border-accent/10"
            style={{ fontFamily: 'var(--font-writing)' }}
          >
            + 新作品
          </button>
        </div>

        <AnimatePresence>
          {isCreating && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-6 overflow-hidden"
            >
              <div className="bg-bg-secondary/80 rounded-xl border border-border/50 p-5 space-y-3">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                  placeholder="作品标题..."
                  className="w-full bg-transparent text-text-primary text-lg font-medium placeholder:text-text-muted
                             outline-none border-b border-border/30 pb-2"
                  style={{ fontFamily: 'var(--font-writing)' }}
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => { setIsCreating(false); setNewTitle('') }}
                    className="px-3 py-1.5 text-sm text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleCreate}
                    disabled={!newTitle.trim()}
                    className="px-4 py-1.5 bg-accent/10 text-accent rounded-lg text-sm
                               hover:bg-accent/20 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    创建
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isLoading && stories.length === 0 && (
          <div className="text-center text-text-muted py-16 text-sm">加载中...</div>
        )}

        {!isLoading && stories.length === 0 && !isCreating && (
          <div className="text-center py-16">
            <IconBookOpen size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-text-muted text-sm" style={{ fontFamily: 'var(--font-writing)' }}>
              还没有作品。开始你的第一部长篇吧。
            </p>
          </div>
        )}

        <div className="grid gap-4">
          {stories.map((story) => (
            <motion.div
              key={story.id}
              layout
              className="group relative bg-bg-secondary/60 rounded-xl border border-border/30 p-5 cursor-pointer
                         hover:border-accent/20 hover:bg-bg-secondary/80 transition-all"
              onClick={() => setActiveStory(story.id)}
              whileHover={{ scale: 1.005 }}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-text-primary truncate" style={{ fontFamily: 'var(--font-writing)' }}>
                    <IconSparkle size={14} className="inline mr-2 opacity-40" />
                    {story.title || '无标题'}
                  </h3>
                  {story.description && (
                    <p className="text-sm text-text-muted mt-1 line-clamp-2">{story.description}</p>
                  )}
                  <p className="text-xs text-text-muted/50 mt-2">
                    创建于 {format(new Date(story.createdAt), 'yyyy/MM/dd')}
                    {' · '}
                    更新于 {format(new Date(story.updatedAt), 'MM/dd HH:mm')}
                  </p>
                </div>
                <button
                  onClick={(e) => handleDelete(e, story.id)}
                  className={`ml-3 w-7 h-7 flex items-center justify-center rounded-md text-xs transition-all cursor-pointer shrink-0
                    ${confirmDeleteId === story.id
                      ? 'bg-red-500/20 text-red-400 opacity-100'
                      : 'opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400 hover:bg-red-500/10'
                    }`}
                  title={confirmDeleteId === story.id ? '再点一次确认删除' : '删除'}
                >
                  {confirmDeleteId === story.id ? '!' : '×'}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}
