import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'

/**
 * One Breath Mode: No backspace for a set duration.
 * Forces raw, honest, stream-of-consciousness writing.
 * Screen darkens progressively, only current line stays bright.
 */
export function OneBreathMode({ onClose }: { onClose: () => void }) {
  const [duration, setDuration] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [timeLeft, setTimeLeft] = useState(0)
  const [phase, setPhase] = useState<'setup' | 'writing' | 'done'>('setup')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { createEntry } = useDiaryStore()

  const start = useCallback((mins: number) => {
    setDuration(mins)
    setTimeLeft(mins * 60)
    setPhase('writing')
    setText('')
  }, [])

  useEffect(() => {
    if (phase !== 'writing') return
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          setPhase('done')
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase === 'writing') textareaRef.current?.focus()
  }, [phase])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (phase !== 'writing') return
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
      }
    },
    [phase]
  )

  const handleDone = useCallback(async () => {
    if (text.trim()) {
      await createEntry({
        content: text,
        tags: ['one-breath'],
      })
    }
    onClose()
  }, [text, createEntry, onClose])

  const progress = duration ? 1 - timeLeft / (duration * 60) : 0
  const formatTime = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: `rgba(15, 15, 23, ${0.85 + progress * 0.14})` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {phase === 'setup' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <h2 className="text-2xl font-bold text-text-primary mb-4">🫁 一口气模式</h2>
          <p className="text-text-secondary text-sm mb-8 max-w-sm">
            在这里，你不能删除任何一个字。只能往前写。
            <br />
            真正的坦诚，是不给自己后退的余地。
          </p>
          <div className="flex gap-3 justify-center mb-6">
            {[5, 10, 15].map((m) => (
              <button
                key={m}
                onClick={() => start(m)}
                className="px-6 py-3 bg-accent/10 text-accent rounded-xl text-sm font-medium
                           hover:bg-accent/20 transition-colors cursor-pointer"
              >
                {m} 分钟
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="text-text-muted text-sm hover:text-text-primary transition-colors cursor-pointer"
          >
            还没准备好
          </button>
        </motion.div>
      )}

      {phase === 'writing' && (
        <div className="w-full max-w-3xl px-8">
          <div className="flex justify-between items-center mb-4">
            <span className="text-accent text-sm font-mono">{formatTime(timeLeft)}</span>
            <span className="text-text-muted text-xs">{text.length} 字 · 不可退格</span>
          </div>
          {/* Progress bar */}
          <div className="h-0.5 bg-bg-tertiary rounded-full mb-6 overflow-hidden">
            <motion.div
              className="h-full bg-accent"
              style={{ width: `${progress * 100}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              if (e.target.value.length >= text.length) {
                setText(e.target.value)
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="开始写吧，不要停..."
            className="w-full h-[60vh] bg-transparent text-text-primary resize-none outline-none
                       text-lg leading-relaxed placeholder:text-text-muted/30"
            style={{ opacity: 0.7 + progress * 0.3 }}
          />
        </div>
      )}

      {phase === 'done' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <motion.div
            className="text-6xl mb-6"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1.5 }}
          >
            🎉
          </motion.div>
          <p className="text-text-primary text-xl font-bold mb-2">写完了！</p>
          <p className="text-accent text-3xl font-bold mb-4">{text.length} 字</p>
          <p className="text-text-muted text-sm mb-8">
            {text.length > 1000
              ? '这可能是你写过的最真实的文字。'
              : '真实的文字，不需要太多。'}
          </p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={handleDone}
              className="px-6 py-2 bg-accent/10 text-accent rounded-lg text-sm
                         hover:bg-accent/20 transition-colors cursor-pointer"
            >
              {text.trim() ? '保存并离开' : '离开'}
            </button>
          </div>
        </motion.div>
      )}
    </motion.div>
  )
}
