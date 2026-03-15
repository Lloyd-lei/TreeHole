import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface Station {
  id: string
  name: string
  description: string
  streamUrl: string
  genre: string
}

const STATIONS: Station[] = [
  {
    id: 'drone-zone',
    name: 'Drone Zone',
    description: '沉浸式氛围音景',
    streamUrl: 'https://ice1.somafm.com/dronezone-128-mp3',
    genre: 'ambient',
  },
  {
    id: 'groove-salad',
    name: 'Groove Salad',
    description: '舒缓电子 · 适合深夜书写',
    streamUrl: 'https://ice1.somafm.com/groovesalad-128-mp3',
    genre: 'chill',
  },
  {
    id: 'lush',
    name: 'Lush',
    description: '感性氛围 · 女声为主',
    streamUrl: 'https://ice1.somafm.com/lush-128-mp3',
    genre: 'sensual',
  },
  {
    id: 'deep-space',
    name: 'Deep Space One',
    description: '深空电子 · 冥想级',
    streamUrl: 'https://ice1.somafm.com/deepspaceone-128-mp3',
    genre: 'space',
  },
  {
    id: 'fluid',
    name: 'Fluid',
    description: '流体爵士 · 即兴钢琴',
    streamUrl: 'https://ice1.somafm.com/fluid-128-mp3',
    genre: 'jazz',
  },
  {
    id: 'left-coast',
    name: 'Left Coast 70s',
    description: '70年代加州复古摇滚',
    streamUrl: 'https://ice1.somafm.com/seventies-128-mp3',
    genre: 'retro',
  },
  {
    id: 'bossa',
    name: 'Bossa Beyond',
    description: '巴萨诺瓦 · 午后慵懒',
    streamUrl: 'https://ice1.somafm.com/bossa-128-mp3',
    genre: 'bossa',
  },
]

export function MusicPlayer() {
  const [isOpen, setIsOpen] = useState(false)
  const [playing, setPlaying] = useState<Station | null>(null)
  const [volume, setVolume] = useState(0.3)
  const [isBuffering, setIsBuffering] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const audio = new Audio()
    audio.volume = volume
    audio.addEventListener('waiting', () => setIsBuffering(true))
    audio.addEventListener('playing', () => setIsBuffering(false))
    audio.addEventListener('error', () => {
      setIsBuffering(false)
      setPlaying(null)
    })
    audioRef.current = audio
    return () => {
      audio.pause()
      audio.src = ''
    }
  }, [])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  const playStation = useCallback((station: Station) => {
    const audio = audioRef.current
    if (!audio) return

    if (playing?.id === station.id) {
      audio.pause()
      audio.src = ''
      setPlaying(null)
      return
    }

    audio.src = station.streamUrl
    audio.play().catch(() => setPlaying(null))
    setPlaying(station)
    setIsBuffering(true)
  }, [playing])

  const stop = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    audio.src = ''
    setPlaying(null)
  }, [])

  return (
    <div className="fixed bottom-6 left-72 z-40 titlebar-no-drag">
      {/* Toggle button */}
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer
                   border transition-all"
        style={{
          background: playing ? 'rgba(196, 163, 90, 0.12)' : 'rgba(26, 38, 30, 0.8)',
          borderColor: playing ? 'rgba(196, 163, 90, 0.25)' : 'rgba(31, 46, 35, 0.5)',
          backdropFilter: 'blur(8px)',
        }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {playing ? (
          <motion.div
            className="flex gap-[2px] items-end h-3"
            animate={{ opacity: isBuffering ? [1, 0.3, 1] : 1 }}
            transition={isBuffering ? { duration: 0.8, repeat: Infinity } : {}}
          >
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-[3px] rounded-full"
                style={{ background: 'var(--color-accent)' }}
                animate={{ height: playing ? ['4px', '12px', '6px', '10px', '4px'] : '4px' }}
                transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15 }}
              />
            ))}
          </motion.div>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-text-secondary">
            <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        )}
      </motion.button>

      {/* Player panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="absolute bottom-12 left-0 w-72 rounded-xl border overflow-hidden"
            style={{
              background: 'rgba(17, 26, 21, 0.95)',
              borderColor: 'rgba(31, 46, 35, 0.5)',
              backdropFilter: 'blur(16px)',
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
            }}
          >
            {/* Header */}
            <div className="px-4 pt-4 pb-2 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-semibold text-text-primary tracking-wide" style={{ fontFamily: 'var(--font-writing)' }}>
                  配乐
                </h3>
                <p className="text-[10px] text-text-muted/50 italic mt-0.5">书写的旋律</p>
              </div>
              {playing && (
                <button
                  onClick={stop}
                  className="text-[10px] text-danger/70 hover:text-danger cursor-pointer px-2 py-1 rounded"
                >
                  停止
                </button>
              )}
            </div>

            {/* Now playing */}
            {playing && (
              <div className="mx-4 mb-2 px-3 py-2 rounded-lg" style={{ background: 'rgba(196, 163, 90, 0.06)' }}>
                <div className="flex items-center gap-2">
                  <div className="flex gap-[2px] items-end h-2.5">
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className="w-[2px] rounded-full"
                        style={{ background: 'var(--color-accent)' }}
                        animate={{ height: ['3px', '10px', '5px', '8px', '3px'] }}
                        transition={{ duration: 1, repeat: Infinity, delay: i * 0.12 }}
                      />
                    ))}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-accent truncate">{playing.name}</p>
                    <p className="text-[10px] text-text-muted/50">{isBuffering ? '连接中...' : playing.description}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Volume */}
            <div className="px-4 pb-2 flex items-center gap-2">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-text-muted/40 shrink-0">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {volume > 0 && <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />}
              </svg>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="flex-1 accent-accent h-1"
              />
              <span className="text-[10px] text-text-muted/40 w-7 text-right">{Math.round(volume * 100)}</span>
            </div>

            {/* Station list */}
            <div className="px-2 pb-3 max-h-52 overflow-y-auto space-y-0.5">
              {STATIONS.map((station) => (
                <button
                  key={station.id}
                  onClick={() => playStation(station)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all cursor-pointer
                    ${playing?.id === station.id
                      ? 'bg-tree/30 text-accent'
                      : 'text-text-secondary hover:bg-bg-hover/30'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium" style={{ fontFamily: 'var(--font-writing)' }}>
                      {station.name}
                    </span>
                    <span className="text-[10px] text-text-muted/40">{station.genre}</span>
                  </div>
                  <p className="text-[10px] text-text-muted/50 mt-0.5">{station.description}</p>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
