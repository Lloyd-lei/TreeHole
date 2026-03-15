import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { motion, AnimatePresence, useAnimation } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'
import { IconFlame } from '../Icons'

interface Ember {
  id: number
  x: number
  y: number
  size: number
  color: string
  dx: number
  duration: number
}

interface Ash {
  id: number
  x: number
  delay: number
  size: number
  rotation: number
}

const EMBER_COLORS = ['#ff4500', '#ff6b35', '#ffa040', '#ffcc00', '#ff2200', '#e84020']
const ASH_COLORS = ['#4a4040', '#3a3535', '#555050', '#2a2525']

export function BurnMode({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('')
  const [phase, setPhase] = useState<'write' | 'ignite' | 'burning' | 'embers' | 'done'>('write')
  const [burnProgress, setBurnProgress] = useState(0)
  const [embers, setEmbers] = useState<Ember[]>([])
  const [ashes, setAshes] = useState<Ash[]>([])
  const [screenShake, setScreenShake] = useState(false)
  const { createEntry, updateEntry } = useDiaryStore()
  const animFrameRef = useRef<number>(0)
  const burnStartRef = useRef(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const bgControls = useAnimation()

  const generateEmbers = useCallback((count: number, baseX: number, baseY: number) => {
    const newEmbers: Ember[] = Array.from({ length: count }, (_, i) => ({
      id: Date.now() + i + Math.random() * 1000,
      x: baseX + (Math.random() - 0.5) * 300,
      y: baseY + Math.random() * 50,
      size: 2 + Math.random() * 6,
      color: EMBER_COLORS[Math.floor(Math.random() * EMBER_COLORS.length)],
      dx: (Math.random() - 0.5) * 80,
      duration: 1 + Math.random() * 2,
    }))
    setEmbers((prev) => [...prev.slice(-80), ...newEmbers])
  }, [])

  const startBurn = useCallback(async () => {
    if (!text.trim()) return

    const entry = await createEntry({ content: text })
    await updateEntry({ id: entry.id, isBurned: true })

    setPhase('ignite')
    setScreenShake(true)
    setTimeout(() => setScreenShake(false), 500)

    bgControls.start({
      background: [
        'radial-gradient(ellipse at bottom, rgba(180,60,20,0) 0%, rgba(10,14,12,0.98) 100%)',
        'radial-gradient(ellipse at bottom, rgba(180,60,20,0.15) 0%, rgba(10,14,12,0.98) 70%)',
      ],
      transition: { duration: 1.5 },
    })

    setTimeout(() => {
      setPhase('burning')
      burnStartRef.current = Date.now()

      const burnDuration = Math.max(3000, Math.min(text.length * 25, 8000))
      const tick = () => {
        const elapsed = Date.now() - burnStartRef.current
        const progress = Math.min(elapsed / burnDuration, 1)
        setBurnProgress(progress)

        if (progress < 1) {
          if (Math.random() < 0.3) {
            const rect = containerRef.current?.getBoundingClientRect()
            if (rect) {
              generateEmbers(
                2 + Math.floor(Math.random() * 4),
                rect.width * (0.2 + Math.random() * 0.6),
                rect.height * progress * 0.8
              )
            }
          }
          animFrameRef.current = requestAnimationFrame(tick)
        } else {
          setPhase('embers')
          setAshes(
            Array.from({ length: 30 }, (_, i) => ({
              id: i,
              x: 10 + Math.random() * 80,
              delay: Math.random() * 2,
              size: 3 + Math.random() * 8,
              rotation: Math.random() * 360,
            }))
          )
          generateEmbers(40, 300, 200)
          setTimeout(() => setPhase('done'), 3500)
        }
      }
      animFrameRef.current = requestAnimationFrame(tick)
    }, 1200)
  }, [text, createEntry, updateEntry, generateEmbers, bgControls])

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    }
  }, [])

  useEffect(() => {
    if (phase === 'write' && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [phase])

  const burnedChars = useMemo(() => {
    if (phase !== 'burning' && phase !== 'embers' && phase !== 'done') return 0
    return Math.floor(text.length * burnProgress)
  }, [text.length, burnProgress, phase])

  return (
    <motion.div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden ${screenShake ? 'animate-shake' : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ background: 'rgba(10, 14, 12, 0.97)' }}
    >
      {/* Animated fire glow background */}
      <motion.div
        className="absolute inset-0"
        animate={bgControls}
      />

      {/* Heat distortion overlay during burn */}
      {(phase === 'burning' || phase === 'embers') && (
        <motion.div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(ellipse at 50% ${70 - burnProgress * 40}%, rgba(255,80,20,${0.05 + burnProgress * 0.08}) 0%, transparent 60%)`,
          }}
          animate={{ opacity: [0.5, 1, 0.7, 1] }}
          transition={{ duration: 0.8, repeat: Infinity }}
        />
      )}

      {/* Floating embers */}
      {embers.map((ember) => (
        <motion.div
          key={ember.id}
          className="absolute rounded-full pointer-events-none"
          style={{
            width: ember.size,
            height: ember.size,
            background: ember.color,
            boxShadow: `0 0 ${ember.size * 2}px ${ember.color}`,
            left: ember.x,
            top: ember.y,
          }}
          initial={{ opacity: 1, y: 0, x: 0, scale: 1 }}
          animate={{
            opacity: [1, 0.8, 0],
            y: -(100 + Math.random() * 200),
            x: ember.dx,
            scale: [1, 0.6, 0],
          }}
          transition={{ duration: ember.duration, ease: 'easeOut' }}
          onAnimationComplete={() => {
            setEmbers((prev) => prev.filter((e) => e.id !== ember.id))
          }}
        />
      ))}

      {/* Falling ash particles */}
      {phase === 'embers' && ashes.map((ash) => (
        <motion.div
          key={ash.id}
          className="absolute pointer-events-none"
          style={{
            width: ash.size,
            height: ash.size * 0.6,
            background: ASH_COLORS[ash.id % ASH_COLORS.length],
            borderRadius: '40%',
            left: `${ash.x}%`,
            top: '-5%',
          }}
          initial={{ opacity: 0, rotate: ash.rotation }}
          animate={{
            opacity: [0, 0.5, 0.3, 0],
            y: [0, window.innerHeight * 1.2],
            x: [0, (Math.random() - 0.5) * 100],
            rotate: ash.rotation + 360 + Math.random() * 180,
          }}
          transition={{
            duration: 4 + Math.random() * 3,
            delay: ash.delay,
            ease: 'easeIn',
          }}
        />
      ))}

      <div className="w-full max-w-2xl px-8 relative z-10" ref={containerRef}>
        {/* Header */}
        <AnimatePresence>
          {phase === 'write' && (
            <motion.div
              className="flex items-center justify-between mb-6"
              exit={{ opacity: 0, y: -20 }}
            >
              <div className="flex items-center gap-3">
                <IconFlame size={22} color="#c44040" />
                <div>
                  <h2 className="text-lg font-bold text-danger" style={{ fontFamily: 'var(--font-writing)' }}>
                    焚烧模式
                  </h2>
                  <p className="text-[10px] text-text-muted/50 italic">写下想焚毁的话，看它化为灰烬</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="text-text-muted/40 hover:text-text-primary transition-colors cursor-pointer text-lg"
              >
                ×
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Writing phase */}
        {phase === 'write' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="把你想烧掉的一切写在这里... 没人会看到。"
                className="w-full h-72 rounded-xl p-6 text-text-primary resize-none outline-none
                           placeholder:text-text-muted/30 placeholder:italic border transition-all"
                style={{
                  fontFamily: 'var(--font-writing)',
                  fontSize: '1.05rem',
                  lineHeight: '2',
                  background: 'rgba(26, 14, 12, 0.6)',
                  borderColor: text.length > 0 ? 'rgba(196, 64, 64, 0.2)' : 'rgba(31, 46, 35, 0.3)',
                }}
              />
              {/* Pulsing danger border when text is written */}
              {text.length > 0 && (
                <motion.div
                  className="absolute inset-0 rounded-xl pointer-events-none"
                  style={{ border: '1px solid rgba(196, 64, 64, 0.15)' }}
                  animate={{ opacity: [0.3, 0.8, 0.3] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
              )}
            </div>

            <div className="flex justify-between items-center mt-5">
              <span className="text-text-muted/40 text-xs italic">{text.length} 字，写完即焚</span>
              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="px-5 py-2 text-text-muted/50 hover:text-text-secondary text-sm
                             transition-colors cursor-pointer"
                >
                  算了
                </button>
                <button
                  onClick={startBurn}
                  disabled={!text.trim()}
                  className="px-6 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer
                             disabled:opacity-20 disabled:cursor-not-allowed flex items-center gap-2"
                  style={{
                    background: text.trim() ? 'rgba(196, 64, 64, 0.15)' : 'transparent',
                    color: text.trim() ? '#c44040' : '#5e5a4e',
                    border: '1px solid rgba(196, 64, 64, 0.2)',
                  }}
                >
                  <IconFlame size={14} /> 点火
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Ignition flash */}
        {phase === 'ignite' && (
          <motion.div
            className="flex flex-col items-center justify-center h-72"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div
              className="w-40 h-40 rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(255,100,20,0.4) 0%, rgba(255,50,10,0.1) 50%, transparent 70%)',
              }}
              animate={{
                scale: [0.5, 2, 1.5],
                opacity: [0, 1, 0.6],
              }}
              transition={{ duration: 1.2 }}
            />
            <motion.p
              className="text-danger/60 text-sm italic mt-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              style={{ fontFamily: 'var(--font-writing)' }}
            >
              点燃了...
            </motion.p>
          </motion.div>
        )}

        {/* Burning phase */}
        {phase === 'burning' && (
          <div className="relative h-72 overflow-hidden">
            {/* The text with burn effect */}
            <div
              className="leading-relaxed whitespace-pre-wrap break-words relative"
              style={{ fontFamily: 'var(--font-writing)', fontSize: '1.05rem', lineHeight: '2' }}
            >
              {text.split('').map((char, i) => {
                const isBurned = i < burnedChars
                const isEdge = i >= burnedChars - 8 && i < burnedChars
                return (
                  <span
                    key={i}
                    className="inline-block transition-all"
                    style={{
                      opacity: isBurned ? 0 : isEdge ? 0.5 : 1,
                      color: isEdge ? '#ff6030' : isBurned ? 'transparent' : 'var(--color-text-primary)',
                      textShadow: isEdge ? '0 0 8px #ff4500, 0 0 20px rgba(255,70,0,0.5)' : 'none',
                      transform: isBurned ? 'translateY(-10px) scale(0.5)' : isEdge ? 'translateY(-2px)' : 'none',
                      filter: isEdge ? 'blur(0.5px)' : 'none',
                    }}
                  >
                    {char === ' ' ? '\u00A0' : char}
                  </span>
                )
              })}
            </div>

            {/* Burn line glow */}
            <motion.div
              className="absolute left-0 right-0 h-px pointer-events-none"
              style={{
                top: `${burnProgress * 100}%`,
                background: 'linear-gradient(90deg, transparent 0%, #ff4500 20%, #ffa040 50%, #ff4500 80%, transparent 100%)',
                boxShadow: '0 0 20px 5px rgba(255,70,0,0.3), 0 0 60px 10px rgba(255,70,0,0.1)',
              }}
              animate={{ opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 0.3, repeat: Infinity }}
            />

            {/* Progress */}
            <div className="absolute bottom-4 right-0 text-[10px] text-text-muted/30 italic">
              {Math.round(burnProgress * 100)}% 焚毁
            </div>
          </div>
        )}

        {/* Embers settling */}
        {phase === 'embers' && (
          <motion.div
            className="flex flex-col items-center justify-center h-72"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div
              className="w-64 h-32 relative"
              style={{
                background: 'radial-gradient(ellipse at center bottom, rgba(80,30,10,0.2) 0%, transparent 70%)',
              }}
            >
              {/* Glowing embers on the ground */}
              {Array.from({ length: 15 }).map((_, i) => (
                <motion.div
                  key={i}
                  className="absolute rounded-full"
                  style={{
                    width: 2 + Math.random() * 4,
                    height: 2 + Math.random() * 3,
                    background: EMBER_COLORS[i % EMBER_COLORS.length],
                    left: `${15 + Math.random() * 70}%`,
                    bottom: `${5 + Math.random() * 20}%`,
                    boxShadow: `0 0 ${4 + Math.random() * 6}px ${EMBER_COLORS[i % EMBER_COLORS.length]}`,
                  }}
                  animate={{
                    opacity: [0.8, 0.3, 0.6, 0.2, 0],
                  }}
                  transition={{
                    duration: 2 + Math.random() * 2,
                    delay: Math.random() * 1,
                  }}
                />
              ))}
            </motion.div>
            <motion.p
              className="text-text-muted/30 text-xs italic mt-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              style={{ fontFamily: 'var(--font-writing)' }}
            >
              余烬冷却中...
            </motion.p>
          </motion.div>
        )}

        {/* Done */}
        {phase === 'done' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center h-72"
          >
            {/* Smoke wisps */}
            <div className="relative w-40 h-24 mb-6">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="absolute bottom-0 w-px rounded-full"
                  style={{
                    left: `${30 + i * 20}%`,
                    height: '60px',
                    background: 'linear-gradient(to top, rgba(120,115,105,0.15), transparent)',
                  }}
                  animate={{
                    y: [0, -30, -60],
                    x: [0, (i - 1) * 15, (i - 1) * 25],
                    opacity: [0.3, 0.15, 0],
                    scaleX: [1, 2, 4],
                  }}
                  transition={{
                    duration: 4,
                    repeat: Infinity,
                    delay: i * 0.8,
                    ease: 'easeOut',
                  }}
                />
              ))}
            </div>

            <motion.p
              className="text-text-primary/80 text-base font-medium mb-1"
              style={{ fontFamily: 'var(--font-writing)' }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              灰飞烟灭。
            </motion.p>
            <motion.p
              className="text-text-muted/30 text-xs italic mb-10"
              style={{ fontFamily: 'var(--font-writing)' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
            >
              {text.length} 字已化为虚无 — 但有些东西会留在心里
            </motion.p>
            <motion.button
              onClick={onClose}
              className="px-6 py-2 rounded-lg text-xs text-text-muted/50 hover:text-text-secondary
                         border border-border/20 hover:border-border/40 transition-all cursor-pointer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.5 }}
              style={{ fontFamily: 'var(--font-writing)' }}
            >
              离开焚场
            </motion.button>
          </motion.div>
        )}
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translate(0, 0); }
          10% { transform: translate(-3px, -2px); }
          20% { transform: translate(3px, 1px); }
          30% { transform: translate(-2px, 3px); }
          40% { transform: translate(2px, -2px); }
          50% { transform: translate(-1px, 2px); }
          60% { transform: translate(3px, -1px); }
          70% { transform: translate(-2px, -3px); }
          80% { transform: translate(1px, 2px); }
          90% { transform: translate(-3px, 1px); }
        }
        .animate-shake { animation: shake 0.5s ease-in-out; }
      `}</style>
    </motion.div>
  )
}
