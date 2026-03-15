import { useEffect, useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'

export function ShakeReveal() {
  const entries = useDiaryStore((s) => s.entries)
  const [memory, setMemory] = useState<{ text: string; date: string } | null>(null)
  const posRef = useRef<{ x: number; y: number; time: number }[]>([])
  const cooldownRef = useRef(false)

  const pickRandomMemory = useCallback(() => {
    const candidates = entries.filter((e) => e.content && e.content.trim().length > 10)
    if (candidates.length === 0) return

    const entry = candidates[Math.floor(Math.random() * candidates.length)]
    const clean = entry.content.replace(/<[^>]*>/g, '').trim()
    const sentences = clean.split(/[。！？\n.!?]+/).filter((s) => s.trim().length > 4)
    if (sentences.length === 0) return

    const sentence = sentences[Math.floor(Math.random() * sentences.length)].trim()
    const date = new Date(entry.createdAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
    setMemory({ text: sentence, date })
    setTimeout(() => setMemory(null), 6000)
  }, [entries])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const now = Date.now()
      posRef.current.push({ x: e.clientX, y: e.clientY, time: now })
      posRef.current = posRef.current.filter((p) => now - p.time < 800)

      if (posRef.current.length < 15 || cooldownRef.current) return

      let totalDist = 0
      let dirChanges = 0
      for (let i = 1; i < posRef.current.length; i++) {
        const dx = posRef.current[i].x - posRef.current[i - 1].x
        const dy = posRef.current[i].y - posRef.current[i - 1].y
        totalDist += Math.sqrt(dx * dx + dy * dy)
        if (i >= 2) {
          const prevDx = posRef.current[i - 1].x - posRef.current[i - 2].x
          if ((dx > 0) !== (prevDx > 0)) dirChanges++
        }
      }

      if (totalDist > 600 && dirChanges > 6) {
        cooldownRef.current = true
        pickRandomMemory()
        posRef.current = []
        setTimeout(() => { cooldownRef.current = false }, 10000)
      }
    }

    window.addEventListener('mousemove', handler)
    return () => window.removeEventListener('mousemove', handler)
  }, [pickRandomMemory])

  return (
    <AnimatePresence>
      {memory && (
        <motion.div
          className="fixed inset-0 pointer-events-none z-[9988] flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="max-w-lg px-10 text-center"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: -10, opacity: 0 }}
            transition={{ type: 'spring', damping: 20 }}
          >
            <p className="text-xl text-text-primary/70 leading-relaxed mb-4"
              style={{ fontFamily: 'var(--font-writing)' }}>
              "{memory.text}"
            </p>
            <p className="text-xs text-text-muted/40">
              — 你写于 {memory.date}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
