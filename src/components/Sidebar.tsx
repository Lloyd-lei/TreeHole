import { useState, useCallback, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDiaryStore } from '../stores/diary-store'
import { format } from 'date-fns'
import {
  IconQuill, IconMirror, IconPalette, IconPath, IconCalendar,
  IconGear, IconWind, IconFlame, IconEnvelope, IconTree, IconFilm,
  IconDownload, IconSparkle, IconBookOpen,
} from './Icons'
import type { View } from '../App'

interface SidebarProps {
  currentView: View
  onViewChange: (view: View) => void
  onBurnMode: () => void
  onOneBreath: () => void
  onFutureLetters: () => void
  collapsed?: boolean
  onToggleCollapse?: () => void
}

export function Sidebar({
  currentView,
  onViewChange,
  onBurnMode,
  onOneBreath,
  onFutureLetters,
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const { entries, activeEntryId, searchQuery, setActiveEntry, createEntry, deleteEntry, search, clearSearch } =
    useDiaryStore()
  const [localSearch, setLocalSearch] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  const handleDelete = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation()
      if (confirmDeleteId === id) {
        clearTimeout(confirmTimerRef.current)
        setConfirmDeleteId(null)
        deleteEntry(id)
      } else {
        setConfirmDeleteId(id)
        clearTimeout(confirmTimerRef.current)
        confirmTimerRef.current = setTimeout(() => setConfirmDeleteId(null), 3000)
      }
    },
    [confirmDeleteId, deleteEntry]
  )

  const handleNewEntry = useCallback(async () => {
    await createEntry({ content: '' })
    onViewChange('editor')
  }, [createEntry, onViewChange])

  const handleSearch = useCallback(
    (value: string) => {
      setLocalSearch(value)
      if (value.trim()) {
        search(value)
      } else {
        clearSearch()
      }
    },
    [search, clearSearch]
  )

  const handleExportMd = useCallback(() => window.api.export.markdown(), [])
  const handleExportJson = useCallback(() => window.api.export.json(), [])

  return (
    <>
    {collapsed && (
      <button
        onClick={onToggleCollapse}
        className="absolute top-13 left-1 z-30 w-6 h-6 rounded-full bg-bg-secondary/60 text-text-muted/40
                   hover:text-text-primary hover:bg-bg-secondary/80 flex items-center justify-center
                   cursor-pointer transition-all text-xs backdrop-blur-sm border border-border/20"
        title="展开侧边栏"
      >
        »
      </button>
    )}
    <aside className={`bg-bg-secondary/80 backdrop-blur-sm border-r border-border/50 flex flex-col pt-12 shrink-0 relative z-20 transition-all duration-300
      ${collapsed ? 'w-0 overflow-hidden border-r-0' : 'w-64'}`}>
      {/* Tree hole header */}
      <div className="px-4 pb-3 titlebar-no-drag">
        <div className="flex items-center gap-2.5">
          <div className="tree-sway inline-block">
            <IconTree size={26} color="var(--color-accent)" />
          </div>
          <div className="flex-1">
            <h1 className="text-sm font-bold text-text-primary tracking-wide" style={{ fontFamily: 'var(--font-writing)' }}>
              树 洞
            </h1>
            <p className="text-[10px] text-text-muted italic">对着大树诉说你的故事吧</p>
          </div>
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="w-6 h-6 rounded-md text-text-muted/30 hover:text-text-muted/70 hover:bg-bg-tertiary/50
                         flex items-center justify-center cursor-pointer transition-all text-xs"
              title="收起侧边栏"
            >
              «
            </button>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="px-3 py-2 space-y-0.5 titlebar-no-drag">
        <NavItem active={currentView === 'editor'} onClick={() => onViewChange('editor')} icon={<IconQuill size={16} />} label="书写" />
        <NavItem active={currentView === 'mirror'} onClick={() => onViewChange('mirror')} icon={<IconMirror size={16} />} label="镜子" />
        <NavItem active={currentView === 'dream'} onClick={() => onViewChange('dream')} icon={<IconPalette size={16} />} label="造梦工坊" />
        <NavItem active={currentView === 'timeline'} onClick={() => onViewChange('timeline')} icon={<IconPath size={16} />} label="旅程" />
        <NavItem active={currentView === 'calendar'} onClick={() => onViewChange('calendar')} icon={<IconCalendar size={16} />} label="热力图" />
        <NavItem active={currentView === 'stories'} onClick={() => onViewChange('stories')} icon={<IconBookOpen size={16} />} label="作品集" />
        <NavItem active={currentView === 'settings'} onClick={() => onViewChange('settings')} icon={<IconGear size={16} />} label="设置" />
      </nav>

      {/* Special modes */}
      <div className="px-3 py-2 space-y-0.5 titlebar-no-drag border-t border-border/50 mt-1 pt-2">
        <NavItem active={false} onClick={onOneBreath} icon={<IconWind size={16} />} label="一口气模式" />
        <NavItem active={false} onClick={onBurnMode} icon={<IconFlame size={16} />} label="焚烧模式" />
        <NavItem active={false} onClick={onFutureLetters} icon={<IconEnvelope size={16} />} label="未来信件" />
      </div>

      <div className="mx-3 my-2 border-t border-border/50" />

      {/* New Entry + Search */}
      <div className="px-3 space-y-2 titlebar-no-drag">
        <button
          onClick={handleNewEntry}
          className="w-full py-2 px-3 bg-accent/8 text-accent rounded-lg text-sm font-medium
                     hover:bg-accent/15 transition-all cursor-pointer border border-accent/10 hover:border-accent/25"
          style={{ fontFamily: 'var(--font-writing)' }}
        >
          + 新篇章
        </button>

        <input
          type="text"
          value={localSearch}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="搜索日记..."
          className="w-full py-1.5 px-3 bg-bg-tertiary text-text-primary rounded-lg text-sm
                     placeholder:text-text-muted border border-transparent focus:border-accent/30
                     outline-none"
        />
      </div>

      {/* Entry list */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5 titlebar-no-drag">
        {entries.map((entry) => (
          <motion.div
            key={entry.id}
            className="group relative"
            layout
          >
            <button
              onClick={() => {
                setActiveEntry(entry.id)
                onViewChange('editor')
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all cursor-pointer pr-8
                          ${
                            entry.id === activeEntryId
                              ? 'bg-tree/25 text-text-primary border-l-2 border-accent/50'
                              : 'text-text-secondary hover:bg-bg-hover/40 border-l-2 border-transparent'
                          }`}
              style={{ fontFamily: 'var(--font-writing)' }}
            >
              <div className="flex items-center gap-2">
                {entry.moodColor && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: entry.moodColor }}
                  />
                )}
                {entry.media?.journalCard && <IconFilm size={11} className="opacity-40 shrink-0" />}
                {entry.isMilestone && <IconSparkle size={11} className="text-accent/60 shrink-0" />}
                <span className="font-medium truncate">
                  {entry.title || entry.content.slice(0, 30) || '空白篇章'}
                </span>
              </div>
              <div className="text-xs text-text-muted/60 mt-1">
                {format(new Date(entry.createdAt), 'MM/dd HH:mm')}
                {entry.wordCount > 0 && <span className="ml-2">{entry.wordCount}字</span>}
              </div>
            </button>
            <button
              onClick={(e) => handleDelete(e, entry.id)}
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center
                          rounded-md text-xs transition-all cursor-pointer
                          ${
                            confirmDeleteId === entry.id
                              ? 'bg-red-500/20 text-red-400 opacity-100'
                              : 'opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400 hover:bg-red-500/10'
                          }`}
              title={confirmDeleteId === entry.id ? '再点一次确认删除' : '删除'}
            >
              {confirmDeleteId === entry.id ? '!' : '×'}
            </button>
          </motion.div>
        ))}

        {entries.length === 0 && (
          <div className="text-center text-text-muted text-sm py-8">
            {searchQuery ? '没有找到匹配的日记' : '还没有日记\n开始你的第一篇吧'}
          </div>
        )}
      </div>

      {/* Midnight stranger */}
      <MidnightStranger />

      {/* Export buttons at bottom */}
      <div className="px-3 py-3 border-t border-border/50 titlebar-no-drag flex gap-2">
        <button
          onClick={handleExportMd}
          className="flex-1 py-1.5 text-xs text-text-muted hover:text-text-secondary
                     bg-bg-tertiary/50 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1"
        >
          <IconDownload size={11} /> MD
        </button>
        <button
          onClick={handleExportJson}
          className="flex-1 py-1.5 text-xs text-text-muted hover:text-text-secondary
                     bg-bg-tertiary/50 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1"
        >
          <IconDownload size={11} /> JSON
        </button>
      </div>
    </aside>
    </>
  )
}

function NavItem({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-sm transition-all cursor-pointer
                  ${active ? 'bg-tree/30 text-accent border-l-2 border-accent' : 'text-text-secondary hover:bg-bg-hover/50 border-l-2 border-transparent'}`}
    >
      <span className="w-4 flex items-center justify-center shrink-0">{icon}</span>
      <span style={{ fontFamily: 'var(--font-writing)' }}>{label}</span>
    </button>
  )
}

function MidnightStranger() {
  const [msg, setMsg] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const check = () => {
      const h = new Date().getHours()
      if (h >= 2 && h < 4 && Math.random() < 0.1 && !dismissed) {
        const n = 3 + Math.floor(Math.random() * 40)
        setMsg(`此刻，还有 ${n} 个创业者在某个车库里写着同样孤独的文字。`)
      }
    }
    check()
    const timer = setInterval(check, 60000)
    return () => clearInterval(timer)
  }, [dismissed])

  if (!msg) return null

  return (
    <AnimatePresence>
      <motion.div
        className="px-4 py-2 cursor-pointer"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 2 }}
        onClick={() => { setMsg(null); setDismissed(true) }}
      >
        <p className="text-[10px] text-text-muted/20 italic leading-relaxed"
          style={{ fontFamily: 'var(--font-writing)' }}>
          {msg}
        </p>
      </motion.div>
    </AnimatePresence>
  )
}
