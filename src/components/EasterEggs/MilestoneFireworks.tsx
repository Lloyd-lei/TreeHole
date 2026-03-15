import { useEffect, useState, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'

const MILESTONES = [
  { words: 1000, emoji: '🌱', msg: '一千字。种子已经发芽了。' },
  { words: 5000, emoji: '🌿', msg: '五千字。你开始学会对自己说真话了。' },
  { words: 10000, emoji: '🌳', msg: '一万字。这棵树已经有了年轮。' },
  { words: 50000, emoji: '🏔', msg: '五万字。你比大多数人都更了解自己。' },
  { words: 100000, emoji: '🌌', msg: '十万字。你写了一本书的量。而这一切，只有你知道。' },
]

interface Particle {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  color: string
  size: number
  life: number
}

const COLORS = ['#c4a35a', '#e8c468', '#f0d68a', '#ffffff', '#ff9e64', '#a3d9ff']

export function MilestoneFireworks() {
  const entries = useDiaryStore((s) => s.entries)
  const totalWords = useMemo(() => entries.reduce((sum, e) => sum + (e.wordCount || 0), 0), [entries])
  const [celebration, setCelebration] = useState<typeof MILESTONES[0] | null>(null)
  const [particles, setParticles] = useState<Particle[]>([])
  const seenRef = useRef<Set<number>>(new Set())
  const idRef = useRef(0)

  useEffect(() => {
    for (const m of MILESTONES) {
      if (totalWords >= m.words && !seenRef.current.has(m.words)) {
        seenRef.current.add(m.words)
        setCelebration(m)
        launchFireworks()
        setTimeout(() => setCelebration(null), 8000)
        break
      }
    }
  }, [totalWords])

  function launchFireworks() {
    const batch: Particle[] = []
    for (let burst = 0; burst < 3; burst++) {
      const cx = 0.2 + Math.random() * 0.6
      const cy = 0.2 + Math.random() * 0.4
      for (let i = 0; i < 30; i++) {
        const angle = (Math.PI * 2 * i) / 30 + Math.random() * 0.3
        const speed = 2 + Math.random() * 4
        batch.push({
          id: idRef.current++,
          x: cx * window.innerWidth,
          y: cy * window.innerHeight,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          size: 2 + Math.random() * 3,
          life: 1,
        })
      }
    }
    setParticles(batch)
  }

  useEffect(() => {
    if (particles.length === 0) return
    const frame = requestAnimationFrame(() => {
      setParticles((prev) =>
        prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            vy: p.vy + 0.08,
            life: p.life - 0.015,
          }))
          .filter((p) => p.life > 0)
      )
    })
    return () => cancelAnimationFrame(frame)
  }, [particles])

  return (
    <>
      {particles.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-[9990]">
          {particles.map((p) => (
            <div
              key={p.id}
              className="absolute rounded-full"
              style={{
                left: p.x,
                top: p.y,
                width: p.size,
                height: p.size,
                background: p.color,
                opacity: p.life,
                boxShadow: `0 0 ${p.size * 3}px ${p.color}`,
              }}
            />
          ))}
        </div>
      )}

      <AnimatePresence>
        {celebration && (
          <motion.div
            className="fixed inset-0 pointer-events-none z-[9991] flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-bg-primary/80 backdrop-blur-md rounded-2xl px-10 py-8 text-center
                         border border-accent/20 shadow-2xl max-w-sm"
              initial={{ scale: 0.5, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: 'spring', damping: 15 }}
            >
              <motion.span
                className="text-5xl block mb-4"
                animate={{ scale: [1, 1.3, 1] }}
                transition={{ duration: 0.6, delay: 0.3 }}
              >
                {celebration.emoji}
              </motion.span>
              <p className="text-accent text-xl font-bold mb-2">
                {celebration.words.toLocaleString()} 字
              </p>
              <p className="text-text-secondary text-sm leading-relaxed" style={{ fontFamily: 'var(--font-writing)' }}>
                {celebration.msg}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
