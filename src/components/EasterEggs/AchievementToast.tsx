import { useEffect } from 'react'
import { motion } from 'framer-motion'
import type { Achievement } from '../../types'

interface AchievementToastProps {
  achievements: Achievement[]
  onDismiss: () => void
}

export function AchievementToast({ achievements, onDismiss }: AchievementToastProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 5000)
    return () => clearTimeout(timer)
  }, [onDismiss])

  return (
    <motion.div
      className="fixed top-20 right-6 z-50 space-y-2"
      initial={{ opacity: 0, x: 50 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 50 }}
    >
      {achievements.map((ach) => (
        <motion.div
          key={ach.id}
          className="bg-bg-secondary/95 backdrop-blur-md border border-accent/30 rounded-xl
                     px-5 py-4 shadow-xl flex items-center gap-4 cursor-pointer min-w-64"
          onClick={onDismiss}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.02 }}
          transition={{ type: 'spring', damping: 15 }}
        >
          <span className="text-3xl">{ach.icon}</span>
          <div>
            <div className="text-xs text-accent font-medium uppercase tracking-wider">
              成就解锁
            </div>
            <div className="text-text-primary font-semibold text-sm">{ach.name}</div>
            <div className="text-text-muted text-xs mt-0.5">{ach.description}</div>
          </div>
        </motion.div>
      ))}
    </motion.div>
  )
}
