import { useState, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { JournalBook, BookPage } from '../../types'

interface BookViewerModalProps {
  book: JournalBook
  onClose: () => void
}

const FONT_MAP: Record<string, string> = {
  handwritten: "'Caveat', 'ZCOOL XiaoWei', serif",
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

export function BookViewerModal({ book, onClose }: BookViewerModalProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const [direction, setDirection] = useState(0)
  const [audioEl] = useState(() => typeof Audio !== 'undefined' ? new Audio() : null)
  const [isPlaying, setIsPlaying] = useState(false)

  const pages = book.pages
  const page = pages[currentPage]

  const goTo = useCallback((index: number) => {
    if (index < 0 || index >= pages.length) return
    setDirection(index > currentPage ? 1 : -1)
    setCurrentPage(index)

    const pg = pages[index]
    if (pg?.musicSuggestion && audioEl) {
      const station = STATION_MAP[pg.musicSuggestion]
      if (station && audioEl.src !== station.url) {
        audioEl.src = station.url
        audioEl.volume = 0.3
        audioEl.play().catch(() => {})
        setIsPlaying(true)
      }
    }
  }, [currentPage, pages, audioEl])

  const toggleMusic = useCallback(() => {
    if (!audioEl) return
    if (isPlaying) {
      audioEl.pause()
      setIsPlaying(false)
    } else {
      const station = page?.musicSuggestion ? STATION_MAP[page.musicSuggestion] : STATION_MAP.ambient
      if (station) {
        if (!audioEl.src || audioEl.src !== station.url) audioEl.src = station.url
        audioEl.volume = 0.3
        audioEl.play().catch(() => {})
        setIsPlaying(true)
      }
    }
  }, [audioEl, isPlaying, page])

  const handleClose = useCallback(() => {
    if (audioEl) { audioEl.pause(); audioEl.src = '' }
    onClose()
  }, [audioEl, onClose])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === ' ') goTo(currentPage + 1)
    if (e.key === 'ArrowLeft') goTo(currentPage - 1)
    if (e.key === 'Escape') handleClose()
  }, [currentPage, goTo, handleClose])

  if (!page) return null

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
      {/* Paper texture overlay */}
      <div className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='200' height='200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='.5'/%3E%3C/svg%3E\")" }}
      />

      {/* Close button */}
      <button
        onClick={handleClose}
        className="absolute top-6 right-6 w-10 h-10 rounded-full bg-black/30 text-white/50
                   hover:text-white hover:bg-black/50 flex items-center justify-center cursor-pointer
                   transition-all z-50 text-lg"
      >
        ×
      </button>

      {/* Cover page (if first) */}
      {currentPage === 0 && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center z-30">
          <motion.p
            className="text-[10px] tracking-[0.5em] uppercase text-amber-600/40"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            Journal
          </motion.p>
        </div>
      )}

      {/* Book spread */}
      <div className="relative w-full max-w-4xl aspect-[16/10] mx-8">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={currentPage}
            custom={direction}
            variants={{
              enter: (d: number) => ({ rotateY: d > 0 ? -90 : 90, opacity: 0 }),
              center: { rotateY: 0, opacity: 1 },
              exit: (d: number) => ({ rotateY: d > 0 ? 90 : -90, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 200, damping: 30 }}
            className="absolute inset-0 rounded-2xl overflow-hidden shadow-2xl"
            style={{
              perspective: '1200px',
              transformStyle: 'preserve-3d',
              background: page.bgTint,
            }}
          >
            {/* Aged paper texture */}
            <div className="absolute inset-0 opacity-[0.08]"
              style={{
                backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='300' height='300' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='p'%3E%3CfeTurbulence baseFrequency='.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23p)' opacity='.4'/%3E%3C/svg%3E\")",
                filter: 'sepia(0.3)',
              }}
            />

            {/* Vignette */}
            <div className="absolute inset-0 rounded-2xl"
              style={{ boxShadow: 'inset 0 0 120px rgba(0,0,0,0.5)' }}
            />

            <div className="relative h-full flex">
              {/* Illustration side */}
              {page.illustration && (
                <div className="w-1/2 h-full relative">
                  <img
                    src={page.illustration}
                    alt=""
                    className="w-full h-full object-cover"
                    style={{ filter: 'sepia(0.25) saturate(0.7) brightness(0.85) contrast(1.1)' }}
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(to right, transparent 60%, ${page.bgTint} 100%)`,
                    }}
                  />
                  {/* Margin doodle */}
                  {page.marginDoodle && (
                    <div className="absolute bottom-4 left-4 right-4">
                      <p className="text-[9px] text-amber-800/30 italic" style={{ fontFamily: FONT_MAP.handwritten }}>
                        ✎ {page.marginDoodle}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Text side */}
              <div className={`${page.illustration ? 'w-1/2' : 'w-full'} h-full flex flex-col justify-center px-10 py-12`}>
                {/* Page mood label */}
                <motion.p
                  className="text-[10px] tracking-[0.3em] mb-6 opacity-30"
                  style={{ color: '#c4a35a', fontFamily: FONT_MAP.serif }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.3 }}
                  transition={{ delay: 0.3 }}
                >
                  {page.mood}
                </motion.p>

                {/* Content */}
                <motion.p
                  className="leading-[2.4] text-base"
                  style={{
                    color: '#e2ddd5',
                    fontFamily: FONT_MAP[page.fontStyle] || FONT_MAP.handwritten,
                    textShadow: '0 1px 2px rgba(0,0,0,0.3)',
                  }}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 0.85, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.5 }}
                >
                  {page.content}
                </motion.p>

                {/* Page number */}
                <motion.p
                  className="mt-auto pt-6 text-[10px] tracking-widest opacity-20 text-center"
                  style={{ color: '#c4a35a' }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.2 }}
                  transition={{ delay: 0.6 }}
                >
                  — {currentPage + 1} / {pages.length} —
                </motion.p>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation arrows */}
      {currentPage > 0 && (
        <button
          onClick={() => goTo(currentPage - 1)}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full
                     bg-black/20 text-white/30 hover:text-white/60 hover:bg-black/40
                     flex items-center justify-center cursor-pointer transition-all text-xl z-30"
        >
          ‹
        </button>
      )}
      {currentPage < pages.length - 1 && (
        <button
          onClick={() => goTo(currentPage + 1)}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full
                     bg-black/20 text-white/30 hover:text-white/60 hover:bg-black/40
                     flex items-center justify-center cursor-pointer transition-all text-xl z-30"
        >
          ›
        </button>
      )}

      {/* Bottom music bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 z-30
                      bg-black/30 rounded-full px-5 py-2 backdrop-blur-sm">
        <button
          onClick={toggleMusic}
          className="text-white/40 hover:text-white/70 text-sm cursor-pointer transition-colors"
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <span className="text-[10px] text-white/25 tracking-wider">
          {page.musicSuggestion
            ? STATION_MAP[page.musicSuggestion]?.name || page.musicSuggestion
            : 'ambient'}
        </span>
        <div className="flex gap-1">
          {pages.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              className={`w-1.5 h-1.5 rounded-full cursor-pointer transition-all ${
                i === currentPage ? 'bg-amber-500/60 scale-125' : 'bg-white/15 hover:bg-white/30'
              }`}
            />
          ))}
        </div>
      </div>
    </motion.div>
  )
}
