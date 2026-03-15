import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

/**
 * Stress Balloon: hold to inflate, release to pop.
 * A small cathartic interaction tucked in the corner.
 */
export function StressBalloon() {
  const [size, setSize] = useState(1)
  const [isInflating, setIsInflating] = useState(false)
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; color: string }>>([])
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const popCountRef = useRef(0)

  const startInflating = useCallback(() => {
    setIsInflating(true)
    intervalRef.current = setInterval(() => {
      setSize((s) => Math.min(s + 0.08, 4))
    }, 50)
  }, [])

  const pop = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setIsInflating(false)

    if (size > 1.2) {
      const colors = ['#e8b93c', '#dc2626', '#16a34a', '#6b21a8', '#1e40af', '#ff6b6b', '#ffd93d']
      const newParticles = Array.from({ length: 16 }, (_, i) => ({
        id: Date.now() + i,
        x: (Math.random() - 0.5) * 200,
        y: (Math.random() - 0.5) * 200,
        color: colors[Math.floor(Math.random() * colors.length)],
      }))
      setParticles(newParticles)

      popCountRef.current++
      if (popCountRef.current % 10 === 0) {
        window.api?.achievements?.check()
      }

      setTimeout(() => setParticles([]), 1000)
    }

    setSize(1)
  }, [size])

  return (
    <div className="fixed bottom-6 right-6 z-40 titlebar-no-drag">
      <div className="relative">
        {/* Particles */}
        <AnimatePresence>
          {particles.map((p) => (
            <motion.div
              key={p.id}
              className="absolute w-2 h-2 rounded-full"
              style={{ backgroundColor: p.color, left: '50%', top: '50%' }}
              initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
              animate={{ x: p.x, y: p.y, opacity: 0, scale: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          ))}
        </AnimatePresence>

        {/* Balloon */}
        <motion.button
          onMouseDown={startInflating}
          onMouseUp={pop}
          onMouseLeave={pop}
          animate={{ scale: size }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          className="w-10 h-10 rounded-full bg-bg-secondary border border-border
                     flex items-center justify-center cursor-pointer
                     hover:border-accent/30 transition-colors select-none"
          title="按住充气，松开释放压力"
          whileHover={{ borderColor: 'rgba(232, 185, 60, 0.3)' }}
        >
          <span className="text-lg">{isInflating && size > 2 ? '😤' : '🎈'}</span>
        </motion.button>
      </div>
    </div>
  )
}
