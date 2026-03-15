import { motion } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'
import { useState, useEffect } from 'react'

export function FounderMode({ onDismiss }: { onDismiss: () => void }) {
  const entries = useDiaryStore((s) => s.entries)
  const totalWords = entries.reduce((sum, e) => sum + (e.wordCount || 0), 0)
  const [phase, setPhase] = useState(0)

  const valuation = totalWords < 1000
    ? '$50K (Pre-Seed)'
    : totalWords < 5000
      ? '$500K (Angel)'
      : totalWords < 10000
        ? '$2M (Seed)'
        : totalWords < 50000
          ? '$15M (Series A)'
          : '$100M (Series B)'

  const slides = [
    { title: 'THE PITCH', sub: `${entries.length} entries · ${totalWords.toLocaleString()} words`, body: '你的人生，比任何 pitch deck 都精彩。' },
    { title: 'TRACTION', sub: `连续写作 · 日均 ${entries.length > 0 ? Math.round(totalWords / entries.length) : 0} 字`, body: '用户留存率: 100%（因为用户只有你一个人）' },
    { title: 'VALUATION', sub: valuation, body: `基于 ${totalWords.toLocaleString()} 字的原创内容资产` },
    { title: 'ASK', sub: '不需要融资', body: '好了，回去写日记吧。你还没成功呢。' },
  ]

  useEffect(() => {
    if (phase < slides.length - 1) {
      const t = setTimeout(() => setPhase((p) => p + 1), 3000)
      return () => clearTimeout(t)
    }
  }, [phase, slides.length])

  const slide = slides[phase]

  return (
    <motion.div
      className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center cursor-pointer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onDismiss}
    >
      <motion.div
        key={phase}
        className="text-center max-w-lg px-8"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -30 }}
        transition={{ duration: 0.5 }}
      >
        <p className="text-[10px] text-white/20 uppercase tracking-[0.5em] mb-6">
          🚀 Founder Mode — Slide {phase + 1}/{slides.length}
        </p>
        <h1 className="text-4xl font-bold text-white/90 mb-3 tracking-wider">
          {slide.title}
        </h1>
        <p className="text-sm text-accent/60 mb-8 font-mono">
          {slide.sub}
        </p>
        <p className="text-lg text-white/50 leading-relaxed" style={{ fontFamily: 'var(--font-writing)' }}>
          {slide.body}
        </p>

        {phase === slides.length - 1 && (
          <motion.p
            className="text-xs text-white/15 mt-12"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
          >
            点击任意位置退出 · ↑↑↓↓←→←→BA
          </motion.p>
        )}
      </motion.div>
    </motion.div>
  )
}
