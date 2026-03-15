import { useEffect, useState, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useDiaryStore } from './stores/diary-store'
import { useSettingsStore } from './stores/settings-store'
import { Sidebar } from './components/Sidebar'
import { DiaryEditor } from './components/Editor/DiaryEditor'
import { AIMirror } from './components/Mirror/AIMirror'
import { DreamStudio } from './components/DreamStudio/DreamStudio'
import { TimelineView } from './components/Timeline/TimelineView'
import { HeatmapCalendar } from './components/Calendar/HeatmapCalendar'
import { SettingsPanel } from './components/Settings/SettingsPanel'
import { StressBalloon } from './components/EasterEggs/StressBalloon'
import { MusicPlayer } from './components/MusicPlayer/MusicPlayer'
import { AchievementToast } from './components/EasterEggs/AchievementToast'
import { BurnMode } from './components/Editor/BurnMode'
import { OneBreathMode } from './components/Editor/OneBreathMode'
import { FutureLetterPanel } from './components/EasterEggs/FutureLetter'
import { DrunkModeWrapper } from './components/EasterEggs/DrunkMode'
import { FounderMode } from './components/EasterEggs/FounderMode'
import { MilestoneFireworks } from './components/EasterEggs/MilestoneFireworks'
import { ShakeReveal } from './components/EasterEggs/ShakeReveal'
import { useKonamiCode } from './hooks/useKonamiCode'
import { StoryList } from './components/Story/StoryList'
import { StoryEditor } from './components/Story/StoryEditor'
import { useStoryStore } from './stores/story-store'
import type { Achievement } from './types'

export type View = 'editor' | 'mirror' | 'dream' | 'timeline' | 'calendar' | 'settings' | 'stories'

export default function App() {
  const [view, setView] = useState<View>('editor')
  const [showBurnMode, setShowBurnMode] = useState(false)
  const [showOneBreath, setShowOneBreath] = useState(false)
  const [showFutureLetters, setShowFutureLetters] = useState(false)
  const [newAchievements, setNewAchievements] = useState<Achievement[]>([])
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const loadEntries = useDiaryStore((s) => s.loadEntries)
  const loadSettings = useSettingsStore((s) => s.loadSettings)
  const drunkModeEnabled = useSettingsStore((s) => s.settings.drunkModeEnabled)
  const theme = useSettingsStore((s) => s.settings.theme)
  const activeStoryId = useStoryStore((s) => s.activeStoryId)
  const konamiActive = useKonamiCode()
  const [showFounderMode, setShowFounderMode] = useState(false)

  useEffect(() => {
    if (konamiActive) setShowFounderMode(true)
  }, [konamiActive])

  useEffect(() => {
    loadEntries()
    loadSettings()
  }, [loadEntries, loadSettings])

  useEffect(() => {
    const cleanup = window.api.onLetterReady((_letterId: string) => {
      setShowFutureLetters(true)
    })
    return cleanup
  }, [])

  useEffect(() => {
    if (theme && theme !== 'prairie') {
      document.documentElement.setAttribute('data-theme', theme)
    } else {
      document.documentElement.removeAttribute('data-theme')
    }
  }, [theme])

  const handleAchievementUnlocked = (achievements: Achievement[]) => {
    if (achievements.length > 0) {
      setNewAchievements(achievements)
    }
  }

  const viewContent = (
    <AnimatePresence mode="wait">
      {view === 'editor' && (
        <motion.div
          key="editor"
          className="flex-1 overflow-hidden"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <DiaryEditor onAchievementCheck={handleAchievementUnlocked} />
        </motion.div>
      )}

      {view === 'mirror' && (
        <motion.div
          key="mirror"
          className="flex-1 overflow-hidden"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <AIMirror />
        </motion.div>
      )}

      {view === 'dream' && (
        <motion.div
          key="dream"
          className="flex-1 overflow-hidden"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <DreamStudio />
        </motion.div>
      )}

      {view === 'timeline' && (
        <motion.div
          key="timeline"
          className="flex-1 overflow-hidden"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <TimelineView />
        </motion.div>
      )}

      {view === 'calendar' && (
        <motion.div
          key="calendar"
          className="flex-1 overflow-hidden"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <HeatmapCalendar />
        </motion.div>
      )}

      {view === 'settings' && (
        <motion.div
          key="settings"
          className="flex-1 overflow-auto"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <SettingsPanel />
        </motion.div>
      )}

      {view === 'stories' && (
        <motion.div
          key="stories"
          className="flex-1 overflow-hidden"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          {activeStoryId ? <StoryEditor /> : <StoryList />}
        </motion.div>
      )}
    </AnimatePresence>
  )

  const fireflies = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        left: `${10 + Math.random() * 80}%`,
        top: `${10 + Math.random() * 80}%`,
        delay: `${Math.random() * 6}s`,
        duration: `${4 + Math.random() * 5}s`,
      })),
    []
  )

  return (
    <DrunkModeWrapper enabled={drunkModeEnabled}>
      <div className="flex h-screen bg-bg-primary text-text-primary font-sans overflow-hidden relative">
        <div className="titlebar-drag fixed top-0 left-0 right-0 h-12 z-50" />

        {/* Cinematic layers */}
        <div className="moon-glow" />
        <div className="canvas-texture" />
        <div className="vignette" />

        {/* Fireflies */}
        {fireflies.map((f) => (
          <div
            key={f.id}
            className="firefly"
            style={{
              left: f.left,
              top: f.top,
              animationDelay: f.delay,
              animationDuration: f.duration,
            }}
          />
        ))}

        <Sidebar
          currentView={view}
          onViewChange={setView}
          onBurnMode={() => setShowBurnMode(true)}
          onOneBreath={() => setShowOneBreath(true)}
          onFutureLetters={() => setShowFutureLetters(true)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        />

        <main className="flex-1 flex flex-col pt-12 overflow-hidden relative z-10">
          {viewContent}
        </main>

        <StressBalloon />
        <MusicPlayer />

        <AnimatePresence>
          {newAchievements.length > 0 && (
            <AchievementToast
              achievements={newAchievements}
              onDismiss={() => setNewAchievements([])}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showBurnMode && <BurnMode onClose={() => setShowBurnMode(false)} />}
        </AnimatePresence>

        <AnimatePresence>
          {showOneBreath && <OneBreathMode onClose={() => setShowOneBreath(false)} />}
        </AnimatePresence>

        <AnimatePresence>
          {showFutureLetters && (
            <FutureLetterPanel onClose={() => setShowFutureLetters(false)} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showFounderMode && (
            <FounderMode onDismiss={() => setShowFounderMode(false)} />
          )}
        </AnimatePresence>

        <MilestoneFireworks />
        <ShakeReveal />
      </div>
    </DrunkModeWrapper>
  )
}
