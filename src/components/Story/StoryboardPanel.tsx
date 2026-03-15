import { useState, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { useStoryStore } from '../../stores/story-store'
import { useSettingsStore } from '../../stores/settings-store'
import type { Slot, Chapter, Story, StoryboardData } from '../../types'

interface StoryboardPanelProps {
  slots: Slot[]
  chapter: Chapter
  story: Story
  onClose: () => void
}

const EMPTY_STORYBOARD: StoryboardData = {
  sceneHeading: '',
  visualDescription: '',
  mood: [],
  moodScore: 0.5,
  moodColor: '#c4a35a',
  cameraDirection: '',
  musicCue: 'ambient',
  characters: [],
  estimatedDuration: 30,
  transitionIn: 'CUT',
  transitionOut: 'CUT',
  confirmed: false,
}

export function StoryboardPanel({ slots, chapter, story, onClose }: StoryboardPanelProps) {
  const { updateSlot, updateStory } = useStoryStore()
  const settings = useSettingsStore((s) => s.settings)
  const [generating, setGenerating] = useState(false)
  const [genSlotId, setGenSlotId] = useState<string | null>(null)
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null)

  const allConfirmed = slots.length > 0 && slots.every((s) => s.storyboardData?.confirmed)
  const anyGenerated = slots.some((s) => s.storyboardData)

  const generateForSlot = useCallback(async (slot: Slot, prevSlot: Slot | null) => {
    setGenSlotId(slot.id)
    try {
      const config = settings.aiProvider
      const prevContext = prevSlot?.storyboardData
        ? `Previous scene mood: ${prevSlot.storyboardData.mood.join(', ')}, heading: ${prevSlot.storyboardData.sceneHeading}`
        : ''

      const resp = await window.api.ai.chat([{
        role: 'user',
        content: `You are a cinematic storyboard analyst. Analyze this scene text and generate storyboard data.

Story: "${story.title}" — ${story.description || 'no description'}
Chapter: "${chapter.title}"
${prevContext}

Scene text:
"""
${slot.rawContent}
"""

Return ONLY valid JSON:
{
  "sceneHeading": "INT/EXT. LOCATION - TIME (in English or Chinese)",
  "visualDescription": "detailed visual scene description for illustration, in English",
  "mood": ["emotion1", "emotion2"],
  "moodScore": 0.0-1.0,
  "moodColor": "#hex",
  "cameraDirection": "camera movement description, e.g. WIDE -> PUSH IN",
  "musicCue": "ambient|folk|classical|jazz|cinematic",
  "characters": ["character names"],
  "estimatedDuration": seconds_number,
  "transitionIn": "CUT|FADE IN|DISSOLVE",
  "transitionOut": "CUT|FADE OUT|DISSOLVE"
}`,
      }], config, { maxTokens: 800, temperature: 0.6 })

      const cleaned = resp.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
      const parsed = JSON.parse(cleaned)

      const sbData: StoryboardData = {
        sceneHeading: parsed.sceneHeading || '',
        visualDescription: parsed.visualDescription || '',
        mood: Array.isArray(parsed.mood) ? parsed.mood : [],
        moodScore: typeof parsed.moodScore === 'number' ? parsed.moodScore : 0.5,
        moodColor: parsed.moodColor || '#c4a35a',
        cameraDirection: parsed.cameraDirection || '',
        musicCue: parsed.musicCue || 'ambient',
        characters: Array.isArray(parsed.characters) ? parsed.characters : [],
        estimatedDuration: typeof parsed.estimatedDuration === 'number' ? parsed.estimatedDuration : 30,
        transitionIn: parsed.transitionIn || 'CUT',
        transitionOut: parsed.transitionOut || 'CUT',
        confirmed: false,
      }

      await updateSlot({ id: slot.id, storyboardData: sbData })
    } catch (err) {
      console.error('Storyboard generation failed for slot', slot.id, err)
    } finally {
      setGenSlotId(null)
    }
  }, [settings.aiProvider, story, chapter, updateSlot])

  const generateAll = useCallback(async () => {
    setGenerating(true)
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i]
      if (!slot.rawContent.trim()) continue
      const prev = i > 0 ? slots[i - 1] : null
      await generateForSlot(slot, prev)
    }
    setGenerating(false)
    await updateStory({ id: story.id, pipelineState: 'storyboarding' })
  }, [slots, generateForSlot, updateStory, story.id])

  const confirmSlot = useCallback(async (slotId: string) => {
    const slot = slots.find((s) => s.id === slotId)
    if (!slot?.storyboardData) return
    await updateSlot({
      id: slotId,
      storyboardData: { ...slot.storyboardData, confirmed: true },
    })
  }, [slots, updateSlot])

  const confirmAll = useCallback(async () => {
    for (const slot of slots) {
      if (slot.storyboardData && !slot.storyboardData.confirmed) {
        await updateSlot({
          id: slot.id,
          storyboardData: { ...slot.storyboardData, confirmed: true },
        })
      }
    }
  }, [slots, updateSlot])

  const updateField = useCallback(async (slotId: string, field: keyof StoryboardData, value: any) => {
    const slot = slots.find((s) => s.id === slotId)
    if (!slot?.storyboardData) return
    await updateSlot({
      id: slotId,
      storyboardData: { ...slot.storyboardData, [field]: value, confirmed: false },
    })
  }, [slots, updateSlot])

  return (
    <div className="w-80 bg-bg-secondary/70 backdrop-blur-sm border-l border-border/30 flex flex-col shrink-0 overflow-hidden">
      <div className="px-4 py-3 border-b border-border/30 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-text-primary" style={{ fontFamily: 'var(--font-writing)' }}>
            分镜面板
          </h3>
          <p className="text-[10px] text-text-muted/50">
            {slots.length} 个场景 · {slots.filter((s) => s.storyboardData?.confirmed).length} 已确认
          </p>
        </div>
        <button onClick={onClose}
          className="w-6 h-6 rounded-md text-text-muted/40 hover:text-text-muted hover:bg-bg-tertiary/50
                     flex items-center justify-center cursor-pointer transition-all text-sm">
          ×
        </button>
      </div>

      {/* Action buttons */}
      <div className="px-3 py-2 space-y-1.5 border-b border-border/20">
        <button
          onClick={generateAll}
          disabled={generating || slots.every((s) => !s.rawContent.trim())}
          className="w-full py-2 text-xs rounded-lg transition-all cursor-pointer
                     bg-accent/10 text-accent hover:bg-accent/20
                     disabled:opacity-30 disabled:cursor-not-allowed"
          style={{ fontFamily: 'var(--font-writing)' }}
        >
          {generating ? '分析中...' : anyGenerated ? '重新生成全部' : 'AI 分镜解析'}
        </button>
        {anyGenerated && !allConfirmed && (
          <button onClick={confirmAll}
            className="w-full py-1.5 text-[10px] text-text-muted/50 hover:text-accent transition-colors cursor-pointer">
            全部确认
          </button>
        )}
      </div>

      {/* Slot storyboard cards */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3">
        {slots.map((slot, i) => (
          <SlotCard
            key={slot.id}
            slot={slot}
            index={i}
            isGenerating={genSlotId === slot.id}
            isEditing={editingSlotId === slot.id}
            onEdit={() => setEditingSlotId(editingSlotId === slot.id ? null : slot.id)}
            onConfirm={() => confirmSlot(slot.id)}
            onRegenerate={() => generateForSlot(slot, i > 0 ? slots[i - 1] : null)}
            onUpdateField={(field, value) => updateField(slot.id, field, value)}
          />
        ))}
        {slots.length === 0 && (
          <p className="text-text-muted/30 text-xs text-center py-8" style={{ fontFamily: 'var(--font-writing)' }}>
            还没有场景，在编辑器中按 ⌘+Enter 插入场景分隔线
          </p>
        )}
      </div>

      {/* Mood arc */}
      {anyGenerated && (
        <div className="px-3 py-2 border-t border-border/20">
          <div className="flex gap-0.5 h-3">
            {slots.map((s) => (
              <div key={s.id} className="flex-1 rounded-full transition-all"
                style={{
                  backgroundColor: s.storyboardData?.moodColor || '#333',
                  opacity: s.storyboardData?.confirmed ? 0.7 : 0.2,
                }}
              />
            ))}
          </div>
          <p className="text-[9px] text-text-muted/30 text-center mt-1">情绪弧线</p>
        </div>
      )}
    </div>
  )
}

function SlotCard({ slot, index, isGenerating, isEditing, onEdit, onConfirm, onRegenerate, onUpdateField }: {
  slot: Slot
  index: number
  isGenerating: boolean
  isEditing: boolean
  onEdit: () => void
  onConfirm: () => void
  onRegenerate: () => void
  onUpdateField: (field: keyof StoryboardData, value: any) => void
}) {
  const sb = slot.storyboardData
  const preview = slot.rawContent.slice(0, 60) + (slot.rawContent.length > 60 ? '...' : '')

  return (
    <motion.div
      className={`rounded-xl border transition-all ${
        sb?.confirmed ? 'border-accent/20 bg-accent/5' :
        sb ? 'border-border/30 bg-bg-tertiary/30' :
        'border-border/10 bg-bg-tertiary/20'
      }`}
      layout
    >
      {/* Header */}
      <div className="px-3 py-2 flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-text-muted/40 font-mono">{String(index + 1).padStart(2, '0')}</span>
            {sb?.confirmed && <span className="text-[9px] text-accent/60">✓</span>}
          </div>
          <p className="text-[11px] text-text-secondary/60 mt-0.5 line-clamp-2" style={{ fontFamily: 'var(--font-writing)' }}>
            {preview || '(空)'}
          </p>
        </div>
        {sb && (
          <div className="w-3 h-3 rounded-full shrink-0 mt-1" style={{ backgroundColor: sb.moodColor }} />
        )}
      </div>

      {/* Loading state */}
      {isGenerating && (
        <div className="px-3 pb-3">
          <motion.div className="h-1 bg-accent/20 rounded-full overflow-hidden">
            <motion.div className="h-full bg-accent/50 rounded-full"
              animate={{ x: ['-100%', '100%'] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              style={{ width: '50%' }}
            />
          </motion.div>
          <p className="text-[9px] text-text-muted/40 mt-1">分析中...</p>
        </div>
      )}

      {/* Storyboard data */}
      {sb && !isGenerating && (
        <div className="px-3 pb-2 space-y-1.5">
          <div className="text-[10px] space-y-1">
            <div className="flex items-start gap-1">
              <span className="text-text-muted/40 shrink-0 w-10">场景</span>
              {isEditing ? (
                <input value={sb.sceneHeading} onChange={(e) => onUpdateField('sceneHeading', e.target.value)}
                  className="flex-1 bg-bg-tertiary/50 rounded px-1 py-0.5 text-text-primary outline-none text-[10px]" />
              ) : (
                <span className="text-text-secondary/80">{sb.sceneHeading}</span>
              )}
            </div>
            <div className="flex items-start gap-1">
              <span className="text-text-muted/40 shrink-0 w-10">镜头</span>
              {isEditing ? (
                <input value={sb.cameraDirection} onChange={(e) => onUpdateField('cameraDirection', e.target.value)}
                  className="flex-1 bg-bg-tertiary/50 rounded px-1 py-0.5 text-text-primary outline-none text-[10px]" />
              ) : (
                <span className="text-text-secondary/60">{sb.cameraDirection}</span>
              )}
            </div>
            <div className="flex items-start gap-1">
              <span className="text-text-muted/40 shrink-0 w-10">情绪</span>
              <div className="flex flex-wrap gap-1">
                {sb.mood.map((m, i) => (
                  <span key={i} className="px-1.5 py-0.5 rounded-full text-[9px]"
                    style={{ backgroundColor: sb.moodColor + '15', color: sb.moodColor }}>
                    {m}
                  </span>
                ))}
                <span className="text-text-muted/30">({sb.moodScore.toFixed(1)})</span>
              </div>
            </div>
            <div className="flex items-start gap-1">
              <span className="text-text-muted/40 shrink-0 w-10">配乐</span>
              {isEditing ? (
                <select value={sb.musicCue} onChange={(e) => onUpdateField('musicCue', e.target.value)}
                  className="bg-bg-tertiary/50 rounded px-1 py-0.5 text-text-primary outline-none text-[10px]">
                  {['ambient', 'folk', 'classical', 'jazz', 'cinematic'].map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              ) : (
                <span className="text-text-secondary/60">{sb.musicCue}</span>
              )}
            </div>
            <div className="flex items-start gap-1">
              <span className="text-text-muted/40 shrink-0 w-10">时长</span>
              <span className="text-text-secondary/60">~{sb.estimatedDuration}s</span>
            </div>
            {sb.characters.length > 0 && (
              <div className="flex items-start gap-1">
                <span className="text-text-muted/40 shrink-0 w-10">角色</span>
                <span className="text-text-secondary/60">{sb.characters.join(', ')}</span>
              </div>
            )}
          </div>

          {isEditing && (
            <div className="pt-1">
              <label className="text-[9px] text-text-muted/40">画面描述 (DALL-E)</label>
              <textarea
                value={sb.visualDescription}
                onChange={(e) => onUpdateField('visualDescription', e.target.value)}
                className="w-full bg-bg-tertiary/50 rounded px-2 py-1 text-text-primary outline-none text-[10px] resize-none mt-0.5"
                rows={3}
              />
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 pt-1">
            {!sb.confirmed && (
              <button onClick={onConfirm}
                className="px-2 py-1 text-[9px] bg-accent/15 text-accent rounded-md hover:bg-accent/25 cursor-pointer transition-colors">
                确认
              </button>
            )}
            <button onClick={onEdit}
              className="px-2 py-1 text-[9px] text-text-muted/50 hover:text-text-secondary rounded-md hover:bg-bg-tertiary/50 cursor-pointer transition-colors">
              {isEditing ? '完成' : '编辑'}
            </button>
            <button onClick={onRegenerate}
              className="px-2 py-1 text-[9px] text-text-muted/50 hover:text-text-secondary rounded-md hover:bg-bg-tertiary/50 cursor-pointer transition-colors">
              重新生成
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}
