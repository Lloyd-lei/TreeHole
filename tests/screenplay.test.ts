import { describe, it, expect } from 'vitest'
import type { ScreenplayData, StoryboardData, Slot } from '../shared/types'

// ─── Helpers that mirror ScreenplayView logic ───────────

function buildSceneSummaries(
  confirmedSlots: Pick<Slot, 'rawContent' | 'chapterId' | 'storyboardData'>[],
  chapters: { id: string; title: string; orderIndex: number }[]
) {
  const chapterMap: Record<string, number> = {}
  const chapterTitleMap: Record<string, string> = {}
  chapters.forEach((ch, i) => {
    chapterMap[ch.id] = i + 1
    chapterTitleMap[ch.id] = ch.title || `Chapter ${i + 1}`
  })

  return confirmedSlots.map((s, i) => ({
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
}

function parseScreenplayResponse(raw: string): ScreenplayData[] {
  const cleaned = raw.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
  let parsed: any[]
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    const arrMatch = cleaned.match(/\[[\s\S]*\]/)
    parsed = arrMatch ? JSON.parse(arrMatch[0]) : []
  }
  if (!Array.isArray(parsed)) return []

  return parsed.map((sp, i) => ({
    sceneNumber: sp.sceneNumber || i + 1,
    actNumber: sp.actNumber || 1,
    formattedScript: sp.formattedScript || '',
    dialogues: Array.isArray(sp.dialogues) ? sp.dialogues : [],
    actionLines: Array.isArray(sp.actionLines) ? sp.actionLines : [],
    confirmed: false,
    revision: sp.revision || 1,
  }))
}

function applyCopilotEdit(current: ScreenplayData, aiResponse: any): ScreenplayData {
  return {
    ...current,
    formattedScript: aiResponse.formattedScript || current.formattedScript,
    dialogues: Array.isArray(aiResponse.dialogues) ? aiResponse.dialogues : current.dialogues,
    actionLines: Array.isArray(aiResponse.actionLines) ? aiResponse.actionLines : current.actionLines,
    revision: current.revision + 1,
    confirmed: false,
  }
}

// ─── Scene summary construction ─────────────────────────

describe('Screenplay — Scene Summary Construction', () => {
  const makeSb = (heading: string): StoryboardData => ({
    sceneHeading: heading,
    visualDescription: 'a dark room',
    mood: ['tense', 'anxious'],
    moodScore: 0.7,
    moodColor: '#c44',
    cameraDirection: 'CLOSE UP',
    musicCue: 'cinematic',
    characters: ['protagonist'],
    estimatedDuration: 30,
    transitionIn: 'CUT',
    transitionOut: 'DISSOLVE',
    confirmed: true,
  })

  it('includes full rawContent without truncation', () => {
    const longContent = '这是一段很长的内容'.repeat(200)
    const slots = [{
      rawContent: longContent,
      chapterId: 'ch1',
      storyboardData: makeSb('INT. OFFICE - DAY'),
    }]
    const chapters = [{ id: 'ch1', title: '第一章', orderIndex: 0 }]

    const summaries = buildSceneSummaries(slots, chapters)
    expect(summaries[0].fullContent).toBe(longContent)
    expect(summaries[0].fullContent.length).toBe(longContent.length)
  })

  it('includes all storyboard fields', () => {
    const slots = [{
      rawContent: '场景内容',
      chapterId: 'ch1',
      storyboardData: makeSb('EXT. BEACH - SUNSET'),
    }]
    const chapters = [{ id: 'ch1', title: '开篇', orderIndex: 0 }]

    const summaries = buildSceneSummaries(slots, chapters)
    const s = summaries[0]

    expect(s.sceneHeading).toBe('EXT. BEACH - SUNSET')
    expect(s.visualDescription).toBe('a dark room')
    expect(s.mood).toBe('tense, anxious')
    expect(s.moodScore).toBe(0.7)
    expect(s.cameraDirection).toBe('CLOSE UP')
    expect(s.musicCue).toBe('cinematic')
    expect(s.transitionIn).toBe('CUT')
    expect(s.transitionOut).toBe('DISSOLVE')
    expect(s.estimatedDuration).toBe(30)
    expect(s.characters).toEqual(['protagonist'])
  })

  it('includes chapter context for each slot', () => {
    const slots = [
      { rawContent: 'scene 1', chapterId: 'ch1', storyboardData: makeSb('INT. A') },
      { rawContent: 'scene 2', chapterId: 'ch2', storyboardData: makeSb('EXT. B') },
    ]
    const chapters = [
      { id: 'ch1', title: '序幕', orderIndex: 0 },
      { id: 'ch2', title: '发展', orderIndex: 1 },
    ]

    const summaries = buildSceneSummaries(slots, chapters)
    expect(summaries[0].chapter).toBe('序幕')
    expect(summaries[0].chapterNumber).toBe(1)
    expect(summaries[1].chapter).toBe('发展')
    expect(summaries[1].chapterNumber).toBe(2)
  })
})

// ─── AI response parsing ────────────────────────────────

describe('Screenplay — AI Response Parsing', () => {
  it('parses a clean JSON array', () => {
    const raw = JSON.stringify([
      {
        sceneNumber: 1, actNumber: 1,
        formattedScript: 'INT. ROOM\n\nAction here.',
        dialogues: [{ character: 'KEVIN', line: '走吧', parenthetical: '站起来' }],
        actionLines: ['Kevin stands up', 'He walks to the door'],
        revision: 1,
      },
      {
        sceneNumber: 2, actNumber: 1,
        formattedScript: 'EXT. STREET\n\nRain falls.',
        dialogues: [],
        actionLines: ['Rain pours down'],
        revision: 1,
      },
    ])

    const result = parseScreenplayResponse(raw)
    expect(result).toHaveLength(2)
    expect(result[0].sceneNumber).toBe(1)
    expect(result[0].dialogues[0].character).toBe('KEVIN')
    expect(result[0].actionLines).toHaveLength(2)
    expect(result[1].sceneNumber).toBe(2)
    expect(result[1].confirmed).toBe(false)
  })

  it('handles markdown-wrapped JSON', () => {
    const raw = '```json\n[{"sceneNumber":1,"actNumber":1,"formattedScript":"test","dialogues":[],"actionLines":["act"],"revision":1}]\n```'
    const result = parseScreenplayResponse(raw)
    expect(result).toHaveLength(1)
    expect(result[0].formattedScript).toBe('test')
  })

  it('handles JSON with surrounding text', () => {
    const raw = 'Here is the screenplay:\n[{"sceneNumber":1,"actNumber":2,"formattedScript":"s","dialogues":[],"actionLines":[],"revision":1}]\nDone!'
    const result = parseScreenplayResponse(raw)
    expect(result).toHaveLength(1)
    expect(result[0].actNumber).toBe(2)
  })

  it('returns empty array for garbage input', () => {
    expect(parseScreenplayResponse('not json at all')).toEqual([])
  })

  it('fills default values for missing fields', () => {
    const raw = '[{"formattedScript":"minimal"}]'
    const result = parseScreenplayResponse(raw)
    expect(result[0].sceneNumber).toBe(1)
    expect(result[0].actNumber).toBe(1)
    expect(result[0].dialogues).toEqual([])
    expect(result[0].actionLines).toEqual([])
    expect(result[0].revision).toBe(1)
    expect(result[0].confirmed).toBe(false)
  })
})

// ─── Copilot edit flow ──────────────────────────────────

describe('Screenplay — Copilot Edit Flow', () => {
  const baseSp: ScreenplayData = {
    sceneNumber: 1,
    actNumber: 1,
    formattedScript: 'INT. ROOM\n\nOriginal script.',
    dialogues: [{ character: 'A', line: '原始台词' }],
    actionLines: ['Original action'],
    confirmed: false,
    revision: 1,
  }

  it('increments revision on copilot edit', () => {
    const aiResponse = {
      formattedScript: 'INT. ROOM\n\nUpdated script.',
      dialogues: [{ character: 'A', line: '修改后的台词' }],
      actionLines: ['Updated action'],
    }

    const updated = applyCopilotEdit(baseSp, aiResponse)
    expect(updated.revision).toBe(2)
    expect(updated.formattedScript).toContain('Updated')
    expect(updated.dialogues[0].line).toBe('修改后的台词')
    expect(updated.actionLines[0]).toBe('Updated action')
  })

  it('sets confirmed to false after edit', () => {
    const confirmed = { ...baseSp, confirmed: true }
    const updated = applyCopilotEdit(confirmed, { formattedScript: 'new' })
    expect(updated.confirmed).toBe(false)
  })

  it('preserves existing fields when AI response is partial', () => {
    const updated = applyCopilotEdit(baseSp, { formattedScript: 'new script only' })
    expect(updated.formattedScript).toBe('new script only')
    expect(updated.dialogues).toEqual(baseSp.dialogues)
    expect(updated.actionLines).toEqual(baseSp.actionLines)
  })

  it('preserves sceneNumber and actNumber', () => {
    const custom = { ...baseSp, sceneNumber: 5, actNumber: 3 }
    const updated = applyCopilotEdit(custom, { formattedScript: 'edited' })
    expect(updated.sceneNumber).toBe(5)
    expect(updated.actNumber).toBe(3)
  })

  it('handles multiple sequential edits', () => {
    let current = baseSp
    const edits = [
      { formattedScript: 'edit 1', actionLines: ['action edit 1'] },
      { formattedScript: 'edit 2', dialogues: [{ character: 'B', line: '新角色' }] },
      { formattedScript: 'edit 3' },
    ]

    for (const edit of edits) {
      current = applyCopilotEdit(current, edit)
    }

    expect(current.revision).toBe(4)
    expect(current.formattedScript).toBe('edit 3')
    expect(current.dialogues[0].character).toBe('B')
    expect(current.actionLines[0]).toBe('action edit 1')
  })
})
