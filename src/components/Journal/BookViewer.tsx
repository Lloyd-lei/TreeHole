import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { JournalBook, BookChapter, BookPanel } from '../../types'
import { useSettingsStore } from '../../stores/settings-store'

interface BookViewerModalProps {
  book: JournalBook
  onClose: () => void
}

type VPage =
  | { type: 'cover' }
  | { type: 'toc' }
  | { type: 'chapterTitle'; chapterIdx: number }
  | { type: 'panel'; chapterIdx: number; panelIdx: number }
  | { type: 'colophon' }

const FONT_MAP: Record<string, string> = {
  handwritten: "'Caveat', 'LXGW WenKai', serif",
  serif: "'Noto Serif SC', 'Georgia', serif",
  typewriter: "'Courier Prime', 'Noto Sans Mono', monospace",
}

const STATION_MAP: Record<string, { name: string; url: string }> = {
  ambient: { name: 'Drone Zone', url: 'https://ice2.somafm.com/dronezone-128-mp3' },
  folk: { name: 'Folk Forward', url: 'https://ice2.somafm.com/folkfwd-128-mp3' },
  classical: { name: 'BAGeL Radio', url: 'https://ice2.somafm.com/bagel-128-mp3' },
  jazz: { name: 'Fluid', url: 'https://ice2.somafm.com/fluid-128-mp3' },
  cinematic: { name: 'Deep Space One', url: 'https://ice2.somafm.com/deepspaceone-128-mp3' },
}

function createPageTurnSound(): () => void {
  return () => {
    try {
      const ctx = new AudioContext()
      const dur = 0.15
      const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        const t = i / ctx.sampleRate
        data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 30) * 0.08
      }
      const src = ctx.createBufferSource()
      src.buffer = buf
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 2000
      src.connect(lp).connect(ctx.destination)
      src.start()
      src.onended = () => ctx.close()
    } catch { /* silent fail */ }
  }
}

export function BookViewerModal({ book, onClose }: BookViewerModalProps) {
  const aiConfig = useSettingsStore((s) => s.settings.aiProvider)
  const pageTurn = useMemo(createPageTurnSound, [])

  const virtualPages = useMemo<VPage[]>(() => {
    const pages: VPage[] = [{ type: 'cover' }, { type: 'toc' }]
    book.chapters.forEach((ch, ci) => {
      pages.push({ type: 'chapterTitle', chapterIdx: ci })
      ch.panels.forEach((_, pi) => {
        pages.push({ type: 'panel', chapterIdx: ci, panelIdx: pi })
      })
    })
    pages.push({ type: 'colophon' })
    return pages
  }, [book])

  const [currentPage, setCurrentPage] = useState(0)
  const [direction, setDirection] = useState(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentStation, setCurrentStation] = useState('')

  // Audiobook state
  const [isNarrating, setIsNarrating] = useState(false)
  const narrateRef = useRef(false)
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    audioRef.current = new Audio()
    audioRef.current.volume = 0.3
    return () => { audioRef.current?.pause(); audioRef.current = null }
  }, [])

  const getChapterForPage = useCallback((pageIdx: number): BookChapter | null => {
    const vp = virtualPages[pageIdx]
    if (!vp) return null
    if (vp.type === 'chapterTitle' || vp.type === 'panel') return book.chapters[vp.chapterIdx] || null
    return null
  }, [virtualPages, book])

  const switchMusic = useCallback((chapter: BookChapter | null) => {
    if (!audioRef.current || !chapter?.musicSuggestion) return
    const station = STATION_MAP[chapter.musicSuggestion] || STATION_MAP.ambient
    if (currentStation === station.url) return
    setCurrentStation(station.url)
    const audio = audioRef.current
    const fadeOut = () => {
      if (audio.volume > 0.02) {
        audio.volume = Math.max(0, audio.volume - 0.03)
        requestAnimationFrame(fadeOut)
      } else {
        audio.src = station.url
        audio.volume = 0
        audio.play().catch(() => {})
        setIsPlaying(true)
        const fadeIn = () => {
          const target = isNarrating ? 0.1 : 0.3
          if (audio.volume < target - 0.02) {
            audio.volume = Math.min(target, audio.volume + 0.03)
            requestAnimationFrame(fadeIn)
          }
        }
        requestAnimationFrame(fadeIn)
      }
    }
    if (audio.src && !audio.paused) {
      requestAnimationFrame(fadeOut)
    } else {
      audio.src = station.url
      audio.volume = isNarrating ? 0.1 : 0.3
      audio.play().catch(() => {})
      setIsPlaying(true)
    }
  }, [currentStation, isNarrating])

  const goTo = useCallback((index: number) => {
    if (index < 0 || index >= virtualPages.length) return
    setDirection(index > currentPage ? 1 : -1)
    setCurrentPage(index)
    pageTurn()
    const ch = getChapterForPage(index)
    if (ch) switchMusic(ch)
  }, [currentPage, virtualPages.length, pageTurn, getChapterForPage, switchMusic])

  const toggleMusic = useCallback(() => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      const ch = getChapterForPage(currentPage)
      const station = ch?.musicSuggestion ? STATION_MAP[ch.musicSuggestion] : STATION_MAP.ambient
      if (station) {
        if (audioRef.current.src !== station.url) audioRef.current.src = station.url
        audioRef.current.volume = 0.3
        audioRef.current.play().catch(() => {})
        setIsPlaying(true)
      }
    }
  }, [isPlaying, currentPage, getChapterForPage])

  // Audiobook narration
  const startNarration = useCallback(async () => {
    narrateRef.current = true
    setIsNarrating(true)
    if (audioRef.current) audioRef.current.volume = 0.1

    for (let i = currentPage; i < virtualPages.length; i++) {
      if (!narrateRef.current) break
      if (i !== currentPage) goTo(i)

      const vp = virtualPages[i]
      let text = ''
      if (vp.type === 'cover') text = `${book.title}。${book.subtitle || ''}`
      else if (vp.type === 'chapterTitle') {
        const ch = book.chapters[vp.chapterIdx]
        text = `${ch.title}。${ch.reflection || ''}`
      } else if (vp.type === 'panel') {
        text = book.chapters[vp.chapterIdx].panels[vp.panelIdx].content
      } else if (vp.type === 'colophon') text = '全书完'
      else continue

      if (!text.trim()) continue

      try {
        const filePath = await window.api.ai.tts(text, aiConfig, book.narratorVoice || 'nova')
        if (!narrateRef.current) break
        const dataUrl = await window.api.media.read(filePath)
        if (!narrateRef.current) break

        await new Promise<void>((resolve) => {
          const audio = new Audio(dataUrl)
          ttsAudioRef.current = audio
          audio.onended = () => resolve()
          audio.onerror = () => resolve()
          audio.play().catch(() => resolve())
        })
      } catch { /* continue */ }
    }

    narrateRef.current = false
    setIsNarrating(false)
    if (audioRef.current) audioRef.current.volume = 0.3
  }, [currentPage, virtualPages, book, goTo])

  const stopNarration = useCallback(() => {
    narrateRef.current = false
    setIsNarrating(false)
    ttsAudioRef.current?.pause()
    if (audioRef.current) audioRef.current.volume = 0.3
  }, [])

  const handleClose = useCallback(() => {
    audioRef.current?.pause()
    stopNarration()
    onClose()
  }, [onClose, stopNarration])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === ' ') goTo(currentPage + 1)
    if (e.key === 'ArrowLeft') goTo(currentPage - 1)
    if (e.key === 'Escape') handleClose()
  }, [currentPage, goTo, handleClose])

  const vp = virtualPages[currentPage]
  if (!vp) return null

  return (
    <motion.div
      className="fixed inset-0 z-[999] flex items-center justify-center"
      style={{ background: 'radial-gradient(ellipse at center, #1a1410 0%, #0a0806 100%)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      autoFocus
    >
      {/* Paper noise */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='200' height='200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='.5'/%3E%3C/svg%3E\")" }}
      />

      {/* Top controls */}
      <div className="absolute top-5 right-5 flex items-center gap-2 z-50">
        <button
          onClick={isNarrating ? stopNarration : startNarration}
          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all text-sm
            ${isNarrating ? 'bg-accent/30 text-accent' : 'bg-black/30 text-white/40 hover:text-white/70'}`}
          title={isNarrating ? '停止朗读' : '有声书模式'}
        >
          {isNarrating ? '■' : '🎧'}
        </button>
        <button
          onClick={handleClose}
          className="w-9 h-9 rounded-full bg-black/30 text-white/40 hover:text-white hover:bg-black/50
                     flex items-center justify-center cursor-pointer transition-all text-lg"
        >
          ×
        </button>
      </div>

      {/* Book spread */}
      <div className="relative w-full max-w-5xl aspect-[16/10] mx-6">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={currentPage}
            custom={direction}
            variants={{
              enter: (d: number) => ({ rotateY: d > 0 ? -60 : 60, opacity: 0 }),
              center: { rotateY: 0, opacity: 1 },
              exit: (d: number) => ({ rotateY: d > 0 ? 60 : -60, opacity: 0 }),
            }}
            initial="enter" animate="center" exit="exit"
            transition={{ type: 'spring', stiffness: 180, damping: 28 }}
            className="absolute inset-0 rounded-2xl overflow-hidden shadow-2xl"
            style={{ perspective: '1200px', transformStyle: 'preserve-3d' }}
          >
            {vp.type === 'cover' && <CoverPage book={book} />}
            {vp.type === 'toc' && <TOCPage book={book} />}
            {vp.type === 'chapterTitle' && <ChapterTitlePage chapter={book.chapters[vp.chapterIdx]} />}
            {vp.type === 'panel' && (
              <PanelPage
                panel={book.chapters[vp.chapterIdx].panels[vp.panelIdx]}
                chapter={book.chapters[vp.chapterIdx]}
              />
            )}
            {vp.type === 'colophon' && <ColophonPage book={book} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Nav arrows */}
      {currentPage > 0 && (
        <button onClick={() => goTo(currentPage - 1)}
          className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/20 text-white/25 hover:text-white/60 hover:bg-black/40 flex items-center justify-center cursor-pointer transition-all text-xl z-30">
          ‹
        </button>
      )}
      {currentPage < virtualPages.length - 1 && (
        <button onClick={() => goTo(currentPage + 1)}
          className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/20 text-white/25 hover:text-white/60 hover:bg-black/40 flex items-center justify-center cursor-pointer transition-all text-xl z-30">
          ›
        </button>
      )}

      {/* Bottom bar: mood arc + music */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 z-30 bg-black/30 rounded-full px-5 py-2 backdrop-blur-sm">
        <button onClick={toggleMusic} className="text-white/40 hover:text-white/70 text-sm cursor-pointer transition-colors">
          {isPlaying ? '⏸' : '▶'}
        </button>
        <MoodArc
          chapters={book.chapters}
          virtualPages={virtualPages}
          currentPage={currentPage}
          onJump={goTo}
        />
        <span className="text-[10px] text-white/20 tracking-wider">
          {currentPage + 1}/{virtualPages.length}
        </span>
      </div>
    </motion.div>
  )
}

/* ─── Sub-pages ──────────────────────────────────────────── */

function CoverPage({ book }: { book: JournalBook }) {
  return (
    <div className="h-full relative" style={{ background: book.styleGuide.colorPalette[0] || '#1a1410' }}>
      <div className="absolute inset-0 opacity-[0.06]"
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='300' height='300' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='p'%3E%3CfeTurbulence baseFrequency='.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23p)' opacity='.4'/%3E%3C/svg%3E\")", filter: 'sepia(0.3)' }}
      />
      <div className="absolute inset-0 rounded-2xl" style={{ boxShadow: 'inset 0 0 120px rgba(0,0,0,0.5)' }} />
      {book.coverIllustration && (
        <img src={book.coverIllustration} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40"
          style={{ filter: 'sepia(0.3) saturate(0.6) brightness(0.7)' }} />
      )}
      <div className="relative h-full flex flex-col items-center justify-center text-center px-12 z-10">
        <motion.h1 className="text-3xl font-bold tracking-wider mb-3"
          style={{ color: '#e2ddd5', fontFamily: FONT_MAP.serif, textShadow: '0 2px 8px rgba(0,0,0,0.5)' }}
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          {book.title}
        </motion.h1>
        {book.subtitle && (
          <motion.p className="text-sm tracking-[0.2em] opacity-50"
            style={{ color: '#c4a35a', fontFamily: FONT_MAP.handwritten }}
            initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} transition={{ delay: 0.6 }}>
            {book.subtitle}
          </motion.p>
        )}
        <motion.div className="mt-8 w-16 h-px bg-amber-700/30"
          initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.8, duration: 0.5 }} />
      </div>
    </div>
  )
}

function TOCPage({ book }: { book: JournalBook }) {
  const bg = book.styleGuide.colorPalette[0] || '#f5f0e8'
  return (
    <div className="h-full flex flex-col justify-center px-16 py-12 relative" style={{ background: bg }}>
      <div className="absolute inset-0 rounded-2xl" style={{ boxShadow: 'inset 0 0 100px rgba(0,0,0,0.1)' }} />
      <h2 className="text-xs tracking-[0.5em] uppercase mb-8 opacity-40"
        style={{ color: '#6a6560', fontFamily: FONT_MAP.serif }}>
        Contents
      </h2>
      <div className="space-y-4 relative z-10">
        {book.chapters.map((ch, i) => (
          <motion.div key={i} className="flex items-baseline gap-3"
            initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }}>
            <span className="text-xs font-mono w-6 opacity-30" style={{ color: '#6a6560' }}>{String(i + 1).padStart(2, '0')}</span>
            <span className="text-sm flex-1" style={{ color: '#2a2520', fontFamily: FONT_MAP.serif }}>
              {ch.title}
            </span>
            <div className="w-3 h-3 rounded-full opacity-40" style={{ backgroundColor: ch.moodColor }} />
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function ChapterTitlePage({ chapter }: { chapter: BookChapter }) {
  return (
    <div className="h-full flex flex-col justify-center px-16 py-12 relative"
      style={{ background: chapter.bgTint }}>
      <div className="absolute inset-0 rounded-2xl" style={{ boxShadow: 'inset 0 0 100px rgba(0,0,0,0.15)' }} />
      <div className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl" style={{ backgroundColor: chapter.moodColor + '40' }} />
      <div className="relative z-10">
        <motion.p className="text-[10px] tracking-[0.4em] uppercase mb-4 opacity-30"
          style={{ color: '#4a4540', fontFamily: FONT_MAP.serif }}
          initial={{ opacity: 0 }} animate={{ opacity: 0.3 }} transition={{ delay: 0.2 }}>
          Chapter {chapter.chapterIndex + 1}
        </motion.p>
        <motion.h2 className="text-2xl font-bold mb-8"
          style={{ color: '#2a2520', fontFamily: FONT_MAP[chapter.fontStyle] || FONT_MAP.serif }}
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          {chapter.title}
        </motion.h2>
        {chapter.reflection && (
          <motion.blockquote className="border-l-2 pl-4 py-2 italic text-sm leading-relaxed max-w-md"
            style={{ borderColor: chapter.moodColor + '40', color: '#5a5550', fontFamily: FONT_MAP.handwritten }}
            initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={{ delay: 0.5 }}>
            "{chapter.reflection}"
          </motion.blockquote>
        )}
      </div>
    </div>
  )
}

function PanelPage({ panel, chapter }: { panel: BookPanel; chapter: BookChapter }) {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setMousePos({
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 4,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 4,
    })
  }, [])

  return (
    <div className="h-full flex relative" style={{ background: chapter.bgTint }} onMouseMove={handleMouseMove}>
      <div className="absolute inset-0 rounded-2xl" style={{ boxShadow: 'inset 0 0 80px rgba(0,0,0,0.35)' }} />

      {/* Illustration */}
      {panel.illustration ? (
        <div className="w-1/2 h-full relative overflow-hidden">
          <motion.img
            src={panel.illustration}
            alt=""
            className="w-full h-full object-cover"
            style={{
              filter: 'sepia(0.2) saturate(0.75) brightness(0.85) contrast(1.05)',
              transform: `translate(${mousePos.x}px, ${mousePos.y}px)`,
              transition: 'transform 0.3s ease-out',
            }}
          />
          <div className="absolute inset-0"
            style={{ background: `linear-gradient(to right, transparent 50%, ${chapter.bgTint} 100%)` }} />
          {panel.marginDoodle && (
            <div className="absolute bottom-3 left-3 right-3">
              <p className="text-[9px] italic opacity-25" style={{ color: '#c4a35a', fontFamily: FONT_MAP.handwritten }}>
                ✎ {panel.marginDoodle}
              </p>
            </div>
          )}
        </div>
      ) : null}

      {/* Text */}
      <div className={`${panel.illustration ? 'w-1/2' : 'w-full'} h-full flex flex-col justify-center px-10 py-12 relative z-10`}>
        <motion.p className="leading-[2.4] text-base"
          style={{
            color: '#2a2520',
            fontFamily: FONT_MAP[chapter.fontStyle] || FONT_MAP.handwritten,
          }}
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 0.9, y: 0 }} transition={{ delay: 0.15, duration: 0.4 }}>
          {panel.content}
        </motion.p>
      </div>
    </div>
  )
}

function ColophonPage({ book }: { book: JournalBook }) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center"
      style={{ background: '#0a0806' }}>
      <motion.p className="text-xs tracking-[0.5em] uppercase opacity-20 mb-6"
        style={{ color: '#c4a35a' }}
        initial={{ opacity: 0 }} animate={{ opacity: 0.2 }} transition={{ delay: 0.3 }}>
        The End
      </motion.p>
      <motion.p className="text-lg font-bold mb-2"
        style={{ color: '#e2ddd5', fontFamily: FONT_MAP.serif }}
        initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} transition={{ delay: 0.5 }}>
        {book.title}
      </motion.p>
      <motion.p className="text-[10px] text-white/15 mt-4"
        initial={{ opacity: 0 }} animate={{ opacity: 0.15 }} transition={{ delay: 0.7 }}>
        Generated {new Date(book.generatedAt).toLocaleDateString('zh-CN')}
      </motion.p>
      {/* Mood arc recap */}
      <motion.div className="flex gap-1 mt-8" initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} transition={{ delay: 0.9 }}>
        {book.chapters.map((ch, i) => (
          <div key={i} className="w-8 h-1 rounded-full" style={{ backgroundColor: ch.moodColor }} />
        ))}
      </motion.div>
    </div>
  )
}

/* ─── Mood Arc ──────────────────────────────────────────── */

function MoodArc({ chapters, virtualPages, currentPage, onJump }: {
  chapters: BookChapter[]
  virtualPages: VPage[]
  currentPage: number
  onJump: (idx: number) => void
}) {
  const total = virtualPages.length
  const segments = chapters.map((ch) => ({
    color: ch.moodColor,
    width: (1 + ch.panels.length + 1) / total,
  }))

  return (
    <div className="flex items-center gap-0.5 w-32 h-3 cursor-pointer relative"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const ratio = (e.clientX - rect.left) / rect.width
        onJump(Math.round(ratio * (total - 1)))
      }}>
      {segments.map((seg, i) => (
        <div key={i} className="h-1 rounded-full transition-all"
          style={{ backgroundColor: seg.color, width: `${seg.width * 100}%`, opacity: 0.5 }} />
      ))}
      <div className="absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/70 transition-all"
        style={{ left: `${(currentPage / Math.max(1, total - 1)) * 100}%` }} />
    </div>
  )
}
