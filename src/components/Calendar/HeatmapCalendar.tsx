import { useMemo, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { format, startOfYear, eachDayOfInterval, endOfYear, isSameDay, getDay } from 'date-fns'
import { useDiaryStore } from '../../stores/diary-store'

/**
 * GitHub-style heatmap calendar showing writing activity.
 */
export function HeatmapCalendar() {
  const entries = useDiaryStore((s) => s.entries)
  const [streak, setStreak] = useState(0)
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    window.api.diary.getStreak().then(setStreak)
    window.api.diary.getCount().then(setTotalCount)
  }, [entries.length])

  const year = new Date().getFullYear()
  const days = useMemo(
    () => eachDayOfInterval({ start: startOfYear(new Date(year, 0, 1)), end: endOfYear(new Date(year, 0, 1)) }),
    [year]
  )

  const entryCountByDay = useMemo(() => {
    const map = new Map<string, number>()
    for (const entry of entries) {
      const key = format(new Date(entry.createdAt), 'yyyy-MM-dd')
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return map
  }, [entries])

  const getIntensity = (count: number): string => {
    if (count === 0) return 'bg-bg-tertiary'
    if (count === 1) return 'bg-accent/20'
    if (count === 2) return 'bg-accent/40'
    if (count <= 4) return 'bg-accent/60'
    return 'bg-accent/90'
  }

  const weeks: Date[][] = useMemo(() => {
    const result: Date[][] = []
    let currentWeek: Date[] = []

    const firstDayOffset = getDay(days[0])
    for (let i = 0; i < firstDayOffset; i++) {
      currentWeek.push(null as any)
    }

    for (const day of days) {
      currentWeek.push(day)
      if (currentWeek.length === 7) {
        result.push(currentWeek)
        currentWeek = []
      }
    }
    if (currentWeek.length > 0) {
      result.push(currentWeek)
    }
    return result
  }, [days])

  return (
    <div className="h-full overflow-y-auto px-16 py-8">
      <h2 className="text-2xl font-bold text-text-primary mb-2">📅 写作热力图</h2>

      {/* Stats */}
      <div className="flex gap-6 mb-8">
        <div>
          <span className="text-2xl font-bold text-accent">{totalCount}</span>
          <span className="text-text-muted text-sm ml-1">篇日记</span>
        </div>
        <div>
          <span className="text-2xl font-bold text-accent">{streak}</span>
          <span className="text-text-muted text-sm ml-1">天连续</span>
        </div>
      </div>

      {/* Heatmap grid */}
      <div className="bg-bg-secondary rounded-xl p-6 border border-border overflow-x-auto">
        <div className="flex gap-[3px] min-w-fit">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {week.map((day, di) => {
                if (!day) return <div key={di} className="w-3 h-3" />
                const key = format(day, 'yyyy-MM-dd')
                const count = entryCountByDay.get(key) ?? 0
                const isToday = isSameDay(day, new Date())
                return (
                  <motion.div
                    key={key}
                    className={`w-3 h-3 rounded-sm ${getIntensity(count)} ${isToday ? 'ring-1 ring-accent' : ''}`}
                    title={`${format(day, 'yyyy-MM-dd')}: ${count}篇`}
                    whileHover={{ scale: 1.5 }}
                  />
                )
              })}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex items-center gap-2 mt-4 text-xs text-text-muted">
          <span>少</span>
          <div className="w-3 h-3 rounded-sm bg-bg-tertiary" />
          <div className="w-3 h-3 rounded-sm bg-accent/20" />
          <div className="w-3 h-3 rounded-sm bg-accent/40" />
          <div className="w-3 h-3 rounded-sm bg-accent/60" />
          <div className="w-3 h-3 rounded-sm bg-accent/90" />
          <span>多</span>
        </div>
      </div>

      {/* Month labels */}
      <div className="flex justify-between mt-2 text-[10px] text-text-muted px-1">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i}>{i + 1}月</span>
        ))}
      </div>
    </div>
  )
}
