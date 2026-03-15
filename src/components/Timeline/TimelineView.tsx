import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'
import { format } from 'date-fns'

/**
 * Timeline view: vertical scrolling journey of diary entries with mood colors.
 * Milestones are highlighted with special markers.
 */
export function TimelineView() {
  const entries = useDiaryStore((s) => s.entries)
  const setActiveEntry = useDiaryStore((s) => s.setActiveEntry)

  const groupedByMonth = useMemo(() => {
    const groups: Record<string, typeof entries> = {}
    for (const entry of entries) {
      const key = format(new Date(entry.createdAt), 'yyyy-MM')
      if (!groups[key]) groups[key] = []
      groups[key].push(entry)
    }
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a))
  }, [entries])

  if (entries.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-text-muted">
        <div className="text-center">
          <div className="text-4xl mb-4">🛤️</div>
          <p>你的旅程还没开始。写下第一篇日记吧。</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto px-16 py-8">
      <h2 className="text-2xl font-bold text-text-primary mb-8">🛤️ 旅程</h2>

      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />

        {groupedByMonth.map(([month, monthEntries]) => (
          <div key={month} className="mb-8">
            <div className="flex items-center gap-3 mb-4 ml-0">
              <div className="w-9 h-9 rounded-full bg-bg-tertiary flex items-center justify-center text-xs text-text-secondary z-10">
                {format(new Date(month + '-01'), 'M月')}
              </div>
              <span className="text-text-muted text-sm">
                {format(new Date(month + '-01'), 'yyyy年M月')}
              </span>
            </div>

            <div className="space-y-3 ml-12">
              {monthEntries.map((entry, i) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => setActiveEntry(entry.id)}
                  className="bg-bg-secondary rounded-xl p-4 border border-border cursor-pointer
                             hover:border-accent/20 transition-colors relative"
                  style={{
                    borderLeftWidth: 3,
                    borderLeftColor: entry.moodColor || 'var(--color-border)',
                  }}
                >
                  {entry.isMilestone && (
                    <div className="absolute -left-8 top-4 text-lg">
                      {entry.milestoneType === 'funding'
                        ? '💰'
                        : entry.milestoneType === 'launch'
                          ? '🚀'
                          : entry.milestoneType === 'pivot'
                            ? '🔄'
                            : entry.milestoneType === 'breakthrough'
                              ? '⚡'
                              : '📌'}
                    </div>
                  )}

                  <div className="flex justify-between items-start mb-2">
                    <span className="text-text-primary text-sm font-medium truncate max-w-[70%]">
                      {entry.title || entry.content.slice(0, 50) || '空白日记'}
                    </span>
                    <span className="text-text-muted text-xs shrink-0">
                      {format(new Date(entry.createdAt), 'MM/dd HH:mm')}
                    </span>
                  </div>

                  <p className="text-text-secondary text-xs line-clamp-2 leading-relaxed">
                    {entry.content.slice(0, 150)}
                  </p>

                  <div className="flex gap-2 mt-2">
                    {entry.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] px-1.5 py-0.5 bg-bg-tertiary text-text-muted rounded"
                      >
                        {tag}
                      </span>
                    ))}
                    {entry.wordCount > 0 && (
                      <span className="text-[10px] text-text-muted">{entry.wordCount}字</span>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
