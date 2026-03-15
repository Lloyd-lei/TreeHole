import { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'
import { useSettingsStore } from '../../stores/settings-store'
import type { AIReflection } from '../../types'

export function AIMirror() {
  const entries = useDiaryStore((s) => s.entries)
  const activeEntryId = useDiaryStore((s) => s.activeEntryId)
  const settings = useSettingsStore((s) => s.settings)
  const [reflection, setReflection] = useState<AIReflection | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const activeEntry = entries.find((e) => e.id === activeEntryId)

  const handleReflect = useCallback(async () => {
    if (!activeEntry?.content) return
    setIsLoading(true)
    setError(null)

    try {
      const result = await window.api.ai.reflect(activeEntry.content, settings.aiProvider)
      setReflection(result)
    } catch (err: any) {
      setError(err.message || '镜子暂时无法回应...')
    } finally {
      setIsLoading(false)
    }
  }, [activeEntry, settings.aiProvider])

  if (!activeEntry) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted">
        <div className="text-center">
          <div className="text-4xl mb-4">🪞</div>
          <p>先写一篇日记，再来照镜子</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col px-16 py-8 overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-text-primary mb-2">🪞 镜子</h2>
          <p className="text-text-secondary text-sm">
            镜子不给建议，只反射你内心真实的模样
          </p>
        </div>

        {/* Current entry preview */}
        <div className="bg-bg-secondary rounded-xl p-6 mb-6 border border-border">
          <div className="text-xs text-text-muted mb-2">当前日记</div>
          <p className="text-text-secondary text-sm line-clamp-4">
            {activeEntry.content.slice(0, 300)}
            {activeEntry.content.length > 300 && '...'}
          </p>
        </div>

        {/* Reflect button */}
        <div className="text-center mb-8">
          <button
            onClick={handleReflect}
            disabled={isLoading || !activeEntry.content.trim()}
            className="px-8 py-3 bg-accent/10 text-accent rounded-xl text-sm font-medium
                       hover:bg-accent/20 disabled:opacity-40 disabled:cursor-not-allowed
                       transition-all cursor-pointer"
          >
            {isLoading ? (
              <motion.span
                animate={{ opacity: [1, 0.4, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                镜子正在凝视你...
              </motion.span>
            ) : (
              '照镜子'
            )}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-danger/10 text-danger rounded-xl p-4 mb-6 text-sm text-center">
            {error}
          </div>
        )}

        {/* Reflection result */}
        <AnimatePresence>
          {reflection && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-6"
            >
              {/* Mood color bar */}
              <div
                className="h-1 rounded-full"
                style={{ backgroundColor: reflection.moodColor }}
              />

              {/* Emotional tags */}
              {reflection.emotionalTags.length > 0 && (
                <div className="flex gap-2 justify-center flex-wrap">
                  {reflection.emotionalTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 bg-bg-tertiary text-text-secondary rounded-full text-sm"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Questions */}
              <div className="space-y-4">
                {reflection.questions.map((q, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.3 }}
                    className="bg-bg-secondary rounded-xl p-5 border border-border"
                  >
                    <p className="text-text-primary leading-relaxed">{q}</p>
                  </motion.div>
                ))}
              </div>

              {/* Connection to past */}
              {reflection.connectionToPast && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 }}
                  className="bg-accent/5 rounded-xl p-5 border border-accent/10"
                >
                  <div className="text-xs text-accent mb-2">🔗 时间的回响</div>
                  <p className="text-text-secondary text-sm">{reflection.connectionToPast}</p>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
