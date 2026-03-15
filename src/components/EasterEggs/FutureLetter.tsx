import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { FutureLetter as FutureLetterType } from '../../types'

export function FutureLetterPanel({ onClose }: { onClose: () => void }) {
  const [letters, setLetters] = useState<FutureLetterType[]>([])
  const [phase, setPhase] = useState<'list' | 'write' | 'reveal'>('list')
  const [newContent, setNewContent] = useState('')
  const [newDate, setNewDate] = useState('')
  const [revealLetter, setRevealLetter] = useState<FutureLetterType | null>(null)
  const [revealProgress, setRevealProgress] = useState(0)
  const [shakeCount, setShakeCount] = useState(0)

  useEffect(() => {
    loadLetters()
  }, [])

  const loadLetters = async () => {
    const all = await window.api.letters.getAll()
    setLetters(all)
  }

  const createLetter = useCallback(async () => {
    if (!newContent.trim() || !newDate) return
    await window.api.letters.create(newContent, new Date(newDate).toISOString())
    setNewContent('')
    setNewDate('')
    setPhase('list')
    loadLetters()
  }, [newContent, newDate])

  const tryOpen = useCallback(
    async (letter: FutureLetterType) => {
      const now = new Date()
      const unlock = new Date(letter.unlockDate)

      if (now >= unlock || letter.isOpened) {
        const opened = await window.api.letters.open(letter.id)
        setRevealLetter(opened)
        setPhase('reveal')
        setRevealProgress(0)
        const timer = setInterval(() => {
          setRevealProgress((p) => {
            if (p >= 1) {
              clearInterval(timer)
              return 1
            }
            return p + 0.02
          })
        }, 30)
      }
    },
    []
  )

  // Secret: vigorous mouse movement to peek at locked letters
  useEffect(() => {
    let lastX = 0
    let lastY = 0
    let movements = 0
    const handleMouseMove = (e: MouseEvent) => {
      const dx = Math.abs(e.clientX - lastX)
      const dy = Math.abs(e.clientY - lastY)
      if (dx + dy > 50) {
        movements++
        if (movements > 30) {
          setShakeCount((c) => c + 1)
          movements = 0
        }
      }
      lastX = e.clientX
      lastY = e.clientY
    }
    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  const canPeek = shakeCount >= 3

  const formatDate = (d: string) => new Date(d).toLocaleDateString('zh-CN')
  const isUnlockable = (d: string) => new Date() >= new Date(d)

  return (
    <motion.div
      className="fixed inset-0 z-50 bg-bg-primary/95 backdrop-blur-md flex items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="w-full max-w-2xl px-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-text-primary">💌 给未来的自己</h2>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        <AnimatePresence mode="wait">
          {phase === 'list' && (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <button
                onClick={() => setPhase('write')}
                className="w-full py-3 bg-accent/10 text-accent rounded-xl text-sm font-medium
                           hover:bg-accent/20 transition-colors cursor-pointer"
              >
                + 写一封新信
              </button>

              {letters.length === 0 && (
                <p className="text-text-muted text-sm text-center py-8">
                  还没有信件。给未来的自己写一封吧。
                </p>
              )}

              {letters.map((letter) => (
                <motion.div
                  key={letter.id}
                  className={`bg-bg-secondary rounded-xl p-5 border cursor-pointer transition-colors
                    ${isUnlockable(letter.unlockDate) || letter.isOpened
                      ? 'border-accent/30 hover:border-accent/50'
                      : 'border-border hover:border-border'}`}
                  onClick={() =>
                    (isUnlockable(letter.unlockDate) || letter.isOpened || canPeek) &&
                    tryOpen(letter)
                  }
                  whileHover={{ scale: 1.01 }}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-lg mr-2">
                        {letter.isOpened ? '📖' : isUnlockable(letter.unlockDate) ? '🔓' : '🔒'}
                      </span>
                      <span className="text-text-secondary text-sm">
                        {letter.isOpened
                          ? '已读'
                          : isUnlockable(letter.unlockDate)
                            ? '可以打开了！'
                            : `${formatDate(letter.unlockDate)} 解锁`}
                      </span>
                    </div>
                    <span className="text-text-muted text-xs">
                      写于 {formatDate(letter.createdAt)}
                    </span>
                  </div>
                  {letter.isOpened && (
                    <p className="text-text-primary text-sm mt-3 line-clamp-2">
                      {letter.content}
                    </p>
                  )}
                  {!letter.isOpened && !isUnlockable(letter.unlockDate) && canPeek && (
                    <p className="text-text-muted/30 text-xs mt-2 italic">
                      (你摇得够猛了... 偷偷看一眼?)
                    </p>
                  )}
                </motion.div>
              ))}
            </motion.div>
          )}

          {phase === 'write' && (
            <motion.div
              key="write"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="写给未来的自己..."
                className="w-full h-48 bg-bg-secondary border border-border rounded-xl p-5
                           text-text-primary resize-none outline-none focus:border-accent/30
                           placeholder:text-text-muted"
                autoFocus
              />
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label className="text-xs text-text-muted mb-1 block">解锁日期</label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full py-2 px-3 bg-bg-tertiary text-text-primary rounded-lg text-sm
                               border border-transparent focus:border-accent/30 outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPhase('list')}
                    className="px-4 py-2 text-text-muted text-sm hover:text-text-primary
                               transition-colors cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    onClick={createLetter}
                    disabled={!newContent.trim() || !newDate}
                    className="px-6 py-2 bg-accent/10 text-accent rounded-lg text-sm
                               hover:bg-accent/20 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    🔒 密封
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {phase === 'reveal' && revealLetter && (
            <motion.div
              key="reveal"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-8"
            >
              <motion.div
                className="text-5xl mb-6"
                animate={{ rotateY: revealProgress * 360 }}
                transition={{ duration: 0.5 }}
              >
                💌
              </motion.div>

              <div className="bg-bg-secondary rounded-xl p-8 border border-accent/20 text-left">
                <p
                  className="text-text-primary leading-relaxed whitespace-pre-wrap"
                  style={{ opacity: revealProgress }}
                >
                  {revealLetter.content}
                </p>
              </div>

              <p className="text-text-muted text-xs mt-4">
                写于 {formatDate(revealLetter.createdAt)}
              </p>

              <button
                onClick={() => {
                  setPhase('list')
                  loadLetters()
                }}
                className="mt-6 px-6 py-2 bg-bg-secondary text-text-secondary rounded-lg text-sm
                           hover:bg-bg-tertiary transition-colors cursor-pointer"
              >
                返回
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
