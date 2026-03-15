import { useState, useCallback, useMemo, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStoryStore } from '../../stores/story-store'
import { useSettingsStore } from '../../stores/settings-store'
import type { Slot, ScreenplayData, Story, Chapter } from '../../types'

const SCREENPLAY_PHASES = [
  { key: 'reading', label: '解读原稿', messages: ['AI 正在细读你的故事...', '逐字感受叙事脉络...', '沉浸在你创造的世界里...'] },
  { key: 'structure', label: '三幕架构', messages: ['搭建三幕式戏剧结构...', '编排叙事节奏与张力...', '安排高潮与转折点...'] },
  { key: 'writing', label: '剧本撰写', messages: ['将文字化为分镜动作...', '提炼角色对白...', '好莱坞级剧本成型中...'] },
  { key: 'polish', label: '最终润色', messages: ['剧本正在整理格式...', '检查场景衔接与连贯...', '即将完成...'] },
]

function recoverJSONArray(raw: string): any[] {
  const cleaned = raw.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
  try {
    const result = JSON.parse(cleaned)
    return Array.isArray(result) ? result : []
  } catch { /* fall through */ }

  const arrMatch = cleaned.match(/\[[\s\S]*\]/)
  if (arrMatch) {
    try { return JSON.parse(arrMatch[0]) } catch { /* fall through */ }
  }

  const start = cleaned.indexOf('[')
  if (start === -1) return []
  let text = cleaned.slice(start)

  const objects: any[] = []
  const objRegex = /\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g
  let match: RegExpExecArray | null
  while ((match = objRegex.exec(text)) !== null) {
    try {
      objects.push(JSON.parse(match[0]))
    } catch { /* skip malformed object */ }
  }
  return objects
}

interface ScreenplayViewProps {
  story: Story
  chapters: Chapter[]
  onClose: () => void
}

export function ScreenplayView({ story, chapters, onClose }: ScreenplayViewProps) {
  const { updateSlot, updateStory, loadAllSlotsForStory, slots } = useStoryStore()
  const settings = useSettingsStore((s) => s.settings)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [genPhaseIdx, setGenPhaseIdx] = useState(0)
  const [genMsg, setGenMsg] = useState('')
  const phaseTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!generating) {
      if (phaseTimerRef.current) clearInterval(phaseTimerRef.current)
      return
    }
    setGenPhaseIdx(0)
    setGenMsg(SCREENPLAY_PHASES[0].messages[0])

    let msgTick = 0
    phaseTimerRef.current = setInterval(() => {
      msgTick++
      const pIdx = Math.min(Math.floor(msgTick / 3), SCREENPLAY_PHASES.length - 1)
      const phase = SCREENPLAY_PHASES[pIdx]
      const mIdx = msgTick % phase.messages.length
      setGenPhaseIdx(pIdx)
      setGenMsg(phase.messages[mIdx])
    }, 3500)

    return () => { if (phaseTimerRef.current) clearInterval(phaseTimerRef.current) }
  }, [generating])

  const allSlots = useMemo(() => slots, [slots])
  const confirmedSlots = useMemo(() => allSlots.filter((s) => s.storyboardData?.confirmed), [allSlots])
  const hasScreenplay = allSlots.some((s) => s.screenplayData)

  const generateScreenplay = useCallback(async () => {
    if (confirmedSlots.length === 0) return
    setGenerating(true)
    setError(null)

    try {
      const config = settings.aiProvider

      const chapterMap: Record<string, number> = {}
      const chapterTitleMap: Record<string, string> = {}
      chapters.forEach((ch, i) => {
        chapterMap[ch.id] = i + 1
        chapterTitleMap[ch.id] = ch.title || `Chapter ${i + 1}`
      })

      const sceneSummaries = confirmedSlots.map((s, i) => ({
        index: i + 1,
        chapter: chapterTitleMap[s.chapterId] || 'Unknown',
        chapterNumber: chapterMap[s.chapterId] || 0,
        sceneHeading: s.storyboardData!.sceneHeading,
        visualDescription: s.storyboardData!.visualDescription,
        mood: s.storyboardData!.mood.join(', '),
        moodScore: s.storyboardData!.moodScore,
        characters: s.storyboardData!.characters,
        cameraDirection: s.storyboardData!.cameraDirection,
        musicCue: s.storyboardData!.musicCue,
        transitionIn: s.storyboardData!.transitionIn,
        transitionOut: s.storyboardData!.transitionOut,
        estimatedDuration: s.storyboardData!.estimatedDuration,
        fullContent: s.rawContent,
      }))

      const resp = await window.api.ai.chat([{
        role: 'user',
        content: `You are a Hollywood-level screenplay writer. Transform these storyboarded scenes into a professional screenplay.

Story: "${story.title}" — ${story.description || ''}
Total scenes: ${sceneSummaries.length}

SCENES (each includes the FULL original text, storyboard data, and chapter context):
${JSON.stringify(sceneSummaries, null, 2)}

INSTRUCTIONS:
1. For EACH scene, generate a complete screenplay entry.
2. "actionLines" MUST be derived from the original "fullContent" — expand, dramatize, and adapt it into cinematic action descriptions. Do NOT ignore or summarize the original text. Every key detail from the original must appear.
3. "dialogues" should be extracted from the original text where dialogue exists, or created where the narrative implies spoken words. Use Chinese for all dialogue lines.
4. "formattedScript" should be a complete formatted screenplay block combining action and dialogue in standard format.
5. Use camera directions from storyboard data (cameraDirection, transitionIn/Out).
6. Use three-act structure. Assign actNumber based on narrative arc position.
7. Each scene's actionLines should typically have 3-8 lines, NOT just 1-2.

Return ONLY a valid JSON array (one object per scene, same order as input):
[{
  "sceneNumber": 1,
  "actNumber": 1,
  "formattedScript": "Full formatted screenplay text",
  "dialogues": [{"character": "NAME", "line": "dialogue in Chinese", "parenthetical": "optional direction"}],
  "actionLines": ["detailed action line 1", "detailed action line 2", ...],
  "revision": 1
}]`,
      }], config, { maxTokens: 16000 })

      const scenes = recoverJSONArray(resp)

      if (scenes.length === 0) {
        setError('AI 返回了非法格式，请尝试重新生成')
        return
      }

      for (let i = 0; i < Math.min(scenes.length, confirmedSlots.length); i++) {
        const slot = confirmedSlots[i]
        const sp = scenes[i]
        const spData: ScreenplayData = {
          sceneNumber: sp.sceneNumber || i + 1,
          actNumber: sp.actNumber || 1,
          formattedScript: sp.formattedScript || '',
          dialogues: Array.isArray(sp.dialogues) ? sp.dialogues : [],
          actionLines: Array.isArray(sp.actionLines) ? sp.actionLines : [],
          confirmed: false,
          revision: sp.revision || 1,
        }
        await updateSlot({ id: slot.id, screenplayData: spData })
      }

      if (scenes.length < confirmedSlots.length) {
        setError(`AI 仅返回了 ${scenes.length}/${confirmedSlots.length} 个场景，其余场景可点击"重新生成"补全`)
      }

      await updateStory({ id: story.id, pipelineState: 'screenplay' })
      await loadAllSlotsForStory(story.id)
    } catch (err: any) {
      setError(err.message || '剧本生成失败')
    } finally {
      setGenerating(false)
    }
  }, [confirmedSlots, chapters, story, settings.aiProvider, updateSlot, updateStory, loadAllSlotsForStory])

  const confirmAll = useCallback(async () => {
    for (const slot of allSlots) {
      if (slot.screenplayData && !slot.screenplayData.confirmed) {
        await updateSlot({
          id: slot.id,
          screenplayData: { ...slot.screenplayData, confirmed: true },
        })
      }
    }
    await updateStory({ id: story.id, pipelineState: 'complete' })
  }, [allSlots, updateSlot, updateStory, story.id])

  const slotsWithScreenplay = allSlots.filter((s) => s.screenplayData)

  return (
    <motion.div
      className="fixed inset-0 z-[998] bg-bg-primary/95 backdrop-blur-sm flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-border">
        <div>
          <h2 className="text-lg font-bold text-text-primary/80" style={{ fontFamily: "'Courier Prime', monospace" }}>
            {story.title} — Screenplay
          </h2>
          <p className="text-xs text-text-muted">
            {confirmedSlots.length} confirmed scenes · {slotsWithScreenplay.length} scripted
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!hasScreenplay && confirmedSlots.length > 0 && (
            <button
              onClick={generateScreenplay}
              disabled={generating}
              className="px-4 py-2 text-xs bg-accent/15 text-accent rounded-lg hover:bg-accent/25
                         disabled:opacity-30 cursor-pointer transition-all"
              style={{ fontFamily: 'var(--font-writing)' }}
            >
              {generating ? '生成剧本中...' : '生成剧本大纲'}
            </button>
          )}
          {hasScreenplay && (
            <>
              <button onClick={generateScreenplay} disabled={generating}
                className="px-3 py-1.5 text-[10px] text-text-muted/60 hover:text-accent transition-colors cursor-pointer">
                重新生成
              </button>
              <button onClick={confirmAll}
                className="px-4 py-2 text-xs bg-accent/15 text-accent rounded-lg hover:bg-accent/25 cursor-pointer transition-all">
                全部确认
              </button>
            </>
          )}
          <button onClick={onClose}
            className="w-8 h-8 rounded-full text-text-muted/40 hover:text-text-primary hover:bg-bg-hover
                       flex items-center justify-center cursor-pointer transition-all text-lg">
            ×
          </button>
        </div>
      </div>

      {error && (
        <div className="px-8 py-2 bg-danger/10 text-danger/70 text-xs">{error}</div>
      )}

      {/* Screenplay content */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <AnimatePresence mode="wait">
          {generating ? (
            <ScreenplayGenerationOverlay
              key="gen-overlay"
              phaseIdx={genPhaseIdx}
              message={genMsg}
              sceneCount={confirmedSlots.length}
              storyTitle={story.title}
            />
          ) : (
            <motion.div
              key="screenplay-content"
              className="max-w-2xl mx-auto"
              style={{ fontFamily: "'Courier Prime', 'Courier New', monospace" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {/* Title page */}
              <div className="text-center mb-16 pt-16">
                <h1 className="text-2xl text-text-primary/70 mb-4 uppercase tracking-wider">{story.title}</h1>
                {story.description && (
                  <p className="text-sm text-text-muted/50 mb-8">{story.description}</p>
                )}
                <p className="text-xs text-text-muted/30">SCREENPLAY</p>
              </div>

              {confirmedSlots.length === 0 && (
                <div className="text-center py-20">
                  <p className="text-text-muted text-sm" style={{ fontFamily: 'var(--font-writing)' }}>
                    请先在分镜面板中确认所有场景的分镜数据
                  </p>
                </div>
              )}

              {/* Scenes */}
              {slotsWithScreenplay.map((slot, i) => (
                <SceneBlock
                  key={slot.id}
                  slot={slot}
                  index={i}
                  prevSlot={i > 0 ? slotsWithScreenplay[i - 1] : null}
                  onUpdate={updateSlot}
                  aiConfig={settings.aiProvider}
                  storyTitle={story.title}
                />
              ))}

              {/* End marker */}
              {slotsWithScreenplay.length > 0 && (
                <div className="text-center py-16">
                  <p className="text-xs text-text-muted/30 uppercase tracking-[0.5em]">The End</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

// ─── Per-scene block with copilot ──────────────────────

function SceneBlock({ slot, index, prevSlot, onUpdate, aiConfig, storyTitle }: {
  slot: Slot
  index: number
  prevSlot: Slot | null
  onUpdate: (input: any) => Promise<void>
  aiConfig: any
  storyTitle: string
}) {
  const sp = slot.screenplayData!
  const sb = slot.storyboardData
  const [copilotOpen, setCopilotOpen] = useState(false)
  const [copilotPrompt, setCopilotPrompt] = useState('')
  const [copilotLoading, setCopilotLoading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editActions, setEditActions] = useState<string[]>(sp.actionLines)
  const [editDialogues, setEditDialogues] = useState(sp.dialogues)
  const inputRef = useRef<HTMLInputElement>(null)
  const dirty = useRef(false)

  useEffect(() => {
    if (!editing) {
      setEditActions(sp.actionLines)
      setEditDialogues(sp.dialogues)
    }
  }, [sp.actionLines, sp.dialogues, editing])

  const saveEdits = useCallback(async () => {
    if (!dirty.current) { setEditing(false); return }
    const updatedSp: ScreenplayData = {
      ...sp,
      actionLines: editActions.filter((l) => l.trim()),
      dialogues: editDialogues.filter((d) => d.character.trim() || d.line.trim()),
      revision: sp.revision + 1,
      confirmed: false,
    }
    await onUpdate({ id: slot.id, screenplayData: updatedSp })
    dirty.current = false
    setEditing(false)
  }, [sp, editActions, editDialogues, slot.id, onUpdate])

  const updateActionLine = (idx: number, val: string) => {
    dirty.current = true
    setEditActions((prev) => prev.map((l, i) => (i === idx ? val : l)))
  }

  const addActionLine = () => {
    dirty.current = true
    setEditActions((prev) => [...prev, ''])
  }

  const removeActionLine = (idx: number) => {
    dirty.current = true
    setEditActions((prev) => prev.filter((_, i) => i !== idx))
  }

  const updateDialogue = (idx: number, field: 'character' | 'line' | 'parenthetical', val: string) => {
    dirty.current = true
    setEditDialogues((prev) => prev.map((d, i) => (i === idx ? { ...d, [field]: val } : d)))
  }

  const addDialogue = () => {
    dirty.current = true
    setEditDialogues((prev) => [...prev, { character: '', line: '', parenthetical: '' }])
  }

  const removeDialogue = (idx: number) => {
    dirty.current = true
    setEditDialogues((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleCopilotSubmit = useCallback(async () => {
    if (!copilotPrompt.trim() || copilotLoading) return
    setCopilotLoading(true)

    try {
      const resp = await window.api.ai.chat([{
        role: 'user',
        content: `You are a screenplay editor copilot. Modify this scene's screenplay based on the user's instruction.

Story: "${storyTitle}"
Scene heading: ${sb?.sceneHeading || 'SCENE'}

CURRENT SCREENPLAY DATA:
Action lines: ${JSON.stringify(sp.actionLines)}
Dialogues: ${JSON.stringify(sp.dialogues)}
Formatted script: ${sp.formattedScript}

ORIGINAL SOURCE TEXT:
${slot.rawContent}

STORYBOARD CONTEXT:
Mood: ${sb?.mood?.join(', ') || 'unknown'}
Camera: ${sb?.cameraDirection || ''}
Music cue: ${sb?.musicCue || ''}

USER INSTRUCTION: "${copilotPrompt}"

Apply the user's instruction and return the UPDATED screenplay data. Return ONLY valid JSON:
{
  "formattedScript": "updated full formatted screenplay",
  "dialogues": [{"character": "NAME", "line": "dialogue", "parenthetical": "optional"}],
  "actionLines": ["updated action line 1", "updated action line 2", ...]
}`,
      }], aiConfig, { maxTokens: 4000, temperature: 0.6 })

      const cleaned = resp.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
      const parsed = JSON.parse(cleaned)

      const updatedSp: ScreenplayData = {
        ...sp,
        formattedScript: parsed.formattedScript || sp.formattedScript,
        dialogues: Array.isArray(parsed.dialogues) ? parsed.dialogues : sp.dialogues,
        actionLines: Array.isArray(parsed.actionLines) ? parsed.actionLines : sp.actionLines,
        revision: sp.revision + 1,
        confirmed: false,
      }
      await onUpdate({ id: slot.id, screenplayData: updatedSp })
      setCopilotPrompt('')
    } catch (err) {
      console.error('Copilot edit failed:', err)
    } finally {
      setCopilotLoading(false)
    }
  }, [copilotPrompt, copilotLoading, sp, sb, slot, onUpdate, aiConfig, storyTitle])

  const editInputClass = 'w-full bg-transparent border-b border-border/40 focus:border-accent/40 outline-none transition-colors py-1 px-1'

  return (
    <div className="mb-12 group/scene">
      {/* Act marker */}
      {(index === 0 || prevSlot?.screenplayData?.actNumber !== sp.actNumber) && (
        <div className="text-center my-12">
          <p className="text-xs text-text-muted/40 uppercase tracking-[0.5em]">
            Act {sp.actNumber}
          </p>
        </div>
      )}

      {/* Scene heading */}
      <p className="text-sm text-text-primary/70 uppercase mb-4">
        {sb?.sceneHeading || `SCENE ${sp.sceneNumber}`}
      </p>

      {/* Script content — editable or read-only */}
      <div className="pl-4 border-l border-border/30 space-y-3">
        {editing ? (
          <>
            {/* Editable action lines */}
            {editActions.map((line, j) => (
              <div key={j} className="flex items-start gap-1.5 group/line">
                <textarea
                  value={line}
                  onChange={(e) => updateActionLine(j, e.target.value)}
                  rows={Math.max(2, Math.ceil(line.length / 50))}
                  className={`${editInputClass} text-xs text-text-secondary/70 leading-relaxed resize-y min-h-[2em]`}
                  style={{ fontFamily: "'Courier Prime', monospace" }}
                />
                <button onClick={() => removeActionLine(j)}
                  className="text-danger/0 group-hover/line:text-danger/40 hover:!text-danger/70
                             text-[10px] shrink-0 mt-1 cursor-pointer transition-colors">×</button>
              </div>
            ))}
            <button onClick={addActionLine}
              className="text-[10px] text-accent/30 hover:text-accent/60 cursor-pointer transition-colors">
              + 动作行
            </button>

            {/* Editable dialogues */}
            {editDialogues.map((d, j) => (
              <div key={`d-${j}`} className="ml-4 my-4 space-y-1.5 group/dial border-l border-accent/10 pl-3">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-text-muted/30 shrink-0">角色</span>
                  <input
                    value={d.character}
                    onChange={(e) => updateDialogue(j, 'character', e.target.value)}
                    placeholder="角色名"
                    className={`${editInputClass} text-[11px] text-accent-dim/70 uppercase tracking-wider`}
                  />
                  <button onClick={() => removeDialogue(j)}
                    className="text-danger/0 group-hover/dial:text-danger/40 hover:!text-danger/70
                               text-[10px] shrink-0 cursor-pointer transition-colors">×</button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-text-muted/30 shrink-0">提示</span>
                  <input
                    value={d.parenthetical || ''}
                    onChange={(e) => updateDialogue(j, 'parenthetical', e.target.value)}
                    placeholder="(导演提示，可选)"
                    className={`${editInputClass} text-[10px] text-text-muted/50 italic`}
                  />
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-[9px] text-text-muted/30 shrink-0 mt-1">台词</span>
                  <textarea
                    value={d.line}
                    onChange={(e) => updateDialogue(j, 'line', e.target.value)}
                    rows={Math.max(2, Math.ceil(d.line.length / 45))}
                    placeholder="台词..."
                    className={`${editInputClass} text-xs text-text-secondary/80 leading-relaxed resize-y min-h-[2.5em]`}
                    style={{ fontFamily: 'var(--font-writing)' }}
                  />
                </div>
              </div>
            ))}
            <div className="ml-8">
              <button onClick={addDialogue}
                className="text-[10px] text-accent/30 hover:text-accent/60 cursor-pointer transition-colors">
                + 对白
              </button>
            </div>
          </>
        ) : (
          <>
            {sp.actionLines.map((line, j) => (
              <p key={j} className="text-xs text-text-secondary/60 leading-relaxed break-words">
                {line}
              </p>
            ))}

            {sp.dialogues.map((d, j) => (
              <div key={j} className="ml-6 my-4">
                <p className="text-[10px] text-accent-dim/60 uppercase tracking-wider text-center">
                  {d.character}
                </p>
                {d.parenthetical && (
                  <p className="text-[10px] text-text-muted/40 text-center italic">
                    ({d.parenthetical})
                  </p>
                )}
                <p className="text-xs text-text-secondary/70 text-center leading-relaxed mt-0.5 break-words">
                  {d.line}
                </p>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Transition */}
      {sb?.transitionOut && sb.transitionOut !== 'CUT' && (
        <p className="text-right text-[10px] text-text-muted/30 uppercase mt-4">
          {sb.transitionOut}
        </p>
      )}

      {/* Footer: scene info + edit/copilot toggles */}
      <div className="mt-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-1.5 h-1.5 rounded-full ${sp.confirmed ? 'bg-accent/60' : 'bg-border/50'}`} />
          <span className="text-[9px] text-text-muted/30">
            Scene {sp.sceneNumber} · Rev {sp.revision}
            {sp.confirmed && ' · Confirmed'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <button onClick={() => { dirty.current = false; setEditing(false) }}
                className="text-[9px] px-2 py-1 rounded text-text-muted/40 hover:text-text-secondary cursor-pointer transition-colors">
                取消
              </button>
              <button onClick={saveEdits}
                className="text-[9px] px-2 py-1 rounded bg-accent/15 text-accent hover:bg-accent/25 cursor-pointer transition-colors">
                保存
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setEditing(true)}
                className="text-[9px] px-2 py-1 rounded text-text-muted/30 hover:text-text-secondary hover:bg-bg-hover
                           opacity-0 group-hover/scene:opacity-100 cursor-pointer transition-all">
                编辑
              </button>
              <button
                onClick={() => { setCopilotOpen(!copilotOpen); setTimeout(() => inputRef.current?.focus(), 100) }}
                className={`text-[9px] px-2 py-1 rounded transition-colors cursor-pointer
                  ${copilotOpen ? 'text-accent bg-accent/10' : 'text-text-muted/30 hover:text-text-secondary hover:bg-bg-hover'}`}
              >
                {copilotOpen ? '收起' : 'AI 改写'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Copilot prompt bar */}
      {copilotOpen && !editing && (
        <motion.div
          className="mt-3 flex items-center gap-2"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
        >
          <input
            ref={inputRef}
            value={copilotPrompt}
            onChange={(e) => setCopilotPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCopilotSubmit() }}
            placeholder="例: 让对白更紧张 / 增加内心独白 / 加入环境描写..."
            className="flex-1 bg-bg-secondary border border-border/40 rounded-lg px-3 py-2
                       text-[11px] text-text-secondary placeholder:text-text-muted/30 outline-none
                       focus:border-accent/30 transition-colors"
            style={{ fontFamily: 'var(--font-writing)' }}
            disabled={copilotLoading}
          />
          <button
            onClick={handleCopilotSubmit}
            disabled={copilotLoading || !copilotPrompt.trim()}
            className="px-3 py-2 text-[10px] bg-accent/15 text-accent rounded-lg
                       hover:bg-accent/25 disabled:opacity-30 cursor-pointer transition-all shrink-0"
          >
            {copilotLoading ? '...' : '改写'}
          </button>
        </motion.div>
      )}
    </div>
  )
}

// ─── Generation overlay ──────────────────────────────────

function ScreenplayGenerationOverlay({ phaseIdx, message, sceneCount, storyTitle }: {
  phaseIdx: number
  message: string
  sceneCount: number
  storyTitle: string
}) {
  return (
    <motion.div
      className="flex-1 flex flex-col items-center justify-center p-8"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="max-w-md w-full space-y-10">
        {/* Film reel icon */}
        <div className="flex justify-center">
          <motion.div
            className="w-16 h-16 rounded-full border-2 border-accent/20 flex items-center justify-center"
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          >
            <motion.div
              className="w-8 h-8 rounded-full border-2 border-accent/30"
              animate={{ rotate: -360 }}
              transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
            >
              <div className="w-full h-full rounded-full bg-bg-tertiary/50 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-accent/60" />
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Title */}
        <div className="text-center">
          <p className="text-xs text-text-muted/40 uppercase tracking-[0.3em] mb-2"
            style={{ fontFamily: "'Courier Prime', monospace" }}>
            {storyTitle}
          </p>
          <p className="text-[10px] text-text-muted/20">
            {sceneCount} scenes → Screenplay
          </p>
        </div>

        {/* Phase progress */}
        <div className="flex items-center justify-between gap-1">
          {SCREENPLAY_PHASES.map((p, i) => (
            <div key={p.key} className="flex items-center gap-1.5 flex-1">
              <motion.div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 transition-all duration-700
                  ${i < phaseIdx
                    ? 'bg-accent/30 text-accent'
                    : i === phaseIdx
                      ? 'bg-accent text-bg-primary'
                      : 'bg-bg-tertiary/40 text-text-muted/25'}`}
                animate={i === phaseIdx ? { scale: [1, 1.1, 1] } : {}}
                transition={{ duration: 2, repeat: Infinity }}
              >
                {i < phaseIdx ? '✓' : i + 1}
              </motion.div>
              <span className={`text-[10px] hidden sm:block transition-colors duration-500
                ${i === phaseIdx ? 'text-text-primary/70' : 'text-text-muted/25'}`}
                style={{ fontFamily: 'var(--font-writing)' }}>
                {p.label}
              </span>
              {i < SCREENPLAY_PHASES.length - 1 && (
                <div className={`flex-1 h-px mx-1 transition-colors duration-500
                  ${i < phaseIdx ? 'bg-accent/30' : 'bg-border/30'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Animated message */}
        <div className="text-center space-y-3">
          <AnimatePresence mode="wait">
            <motion.p
              key={message}
              className="text-sm text-text-secondary/60"
              style={{ fontFamily: 'var(--font-writing)' }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.4 }}
            >
              {message}
            </motion.p>
          </AnimatePresence>

          {/* Typewriter dots */}
          <div className="flex justify-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-accent/40"
                animate={{ opacity: [0.2, 0.8, 0.2], scale: [0.8, 1.2, 0.8] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.3 }}
              />
            ))}
          </div>
        </div>

        {/* Decorative film strip */}
        <div className="flex justify-center gap-1 opacity-20">
          {Array.from({ length: 12 }).map((_, i) => (
            <motion.div
              key={i}
              className="w-3 h-5 border border-accent/30 rounded-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.1, 0.4, 0.1] }}
              transition={{ duration: 2, repeat: Infinity, delay: i * 0.15 }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  )
}
