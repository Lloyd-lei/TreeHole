import { useEffect, useRef, useState } from 'react'

interface Spark {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
}

export function useTypingSparks(containerRef: React.RefObject<HTMLElement | null>) {
  const [sparks, setSparks] = useState<Spark[]>([])
  const keystrokeTimesRef = useRef<number[]>([])
  const idRef = useRef(0)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handler = () => {
      const now = Date.now()
      keystrokeTimesRef.current.push(now)
      keystrokeTimesRef.current = keystrokeTimesRef.current.filter((t) => now - t < 2000)

      const wpm = (keystrokeTimesRef.current.length / 2) * 12
      if (wpm < 60) return

      const sel = window.getSelection()
      if (!sel || sel.rangeCount === 0) return
      const range = sel.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      const cRect = container.getBoundingClientRect()

      const cx = rect.left - cRect.left + rect.width / 2
      const cy = rect.top - cRect.top

      const intensity = Math.min((wpm - 60) / 80, 1)
      const count = 1 + Math.floor(intensity * 3)

      const newSparks: Spark[] = []
      for (let i = 0; i < count; i++) {
        newSparks.push({
          id: idRef.current++,
          x: cx + (Math.random() - 0.5) * 8,
          y: cy + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 3,
          vy: -(1 + Math.random() * 2),
          life: 1,
          size: 1.5 + Math.random() * 2,
        })
      }
      setSparks((prev) => [...prev.slice(-40), ...newSparks])
    }

    container.addEventListener('keydown', handler)
    return () => container.removeEventListener('keydown', handler)
  }, [containerRef])

  useEffect(() => {
    if (sparks.length === 0) return
    const frame = requestAnimationFrame(() => {
      setSparks((prev) =>
        prev
          .map((s) => ({ ...s, x: s.x + s.vx, y: s.y + s.vy, vy: s.vy + 0.05, life: s.life - 0.04 }))
          .filter((s) => s.life > 0)
      )
    })
    return () => cancelAnimationFrame(frame)
  }, [sparks])

  return sparks
}

export function SparkLayer({ sparks }: { sparks: Spark[] }) {
  if (sparks.length === 0) return null
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
      {sparks.map((s) => (
        <div
          key={s.id}
          className="absolute rounded-full"
          style={{
            left: s.x,
            top: s.y,
            width: s.size,
            height: s.size,
            opacity: s.life,
            background: `radial-gradient(circle, var(--color-accent) 0%, transparent 70%)`,
            boxShadow: `0 0 ${s.size * 2}px var(--color-accent)`,
          }}
        />
      ))}
    </div>
  )
}
