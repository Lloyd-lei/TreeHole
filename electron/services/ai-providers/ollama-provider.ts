import type { AIMessage, MoodAnalysis, AIReflection } from '../../../shared/types'
import type { AIProvider, ChatOptions, ProviderConfig } from './types'
import {
  MIRROR_SYSTEM_PROMPT,
  MOOD_ANALYSIS_PROMPT,
  SOUL_QUESTION_PROMPT,
  moodScoreToColor,
} from './types'

/**
 * Ollama provider — local LLM inference.
 * Also works with LM Studio since they share the OpenAI-compatible API format.
 */
export class OllamaProvider implements AIProvider {
  readonly name: string
  private baseUrl: string
  private model: string

  constructor(config: ProviderConfig, providerName = 'Ollama') {
    this.baseUrl = config.baseUrl.replace(/\/$/, '')
    this.model = config.model || 'qwen2.5:7b'
    this.name = providerName
  }

  async chat(messages: AIMessage[], options?: ChatOptions): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        stream: false,
        options: {
          temperature: options?.temperature ?? 0.7,
          num_predict: options?.maxTokens ?? 1000,
        },
      }),
    })

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    return data.message?.content ?? ''
  }

  async reflect(entryContent: string, recentEntries?: string[]): Promise<AIReflection> {
    const contextBlock = recentEntries?.length
      ? `\n\n最近的日记片段（供参考关联）：\n${recentEntries.map((e, i) => `[${i + 1}] ${e.slice(0, 200)}`).join('\n')}`
      : ''

    const response = await this.chat([
      { role: 'system', content: MIRROR_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `今天的日记：\n\n${entryContent}${contextBlock}\n\n请给出你的反思。返回JSON格式：
{
  "questions": ["问题1", "问题2", ...],
  "moodScore": <-1到1>,
  "emotionalTags": ["标签1", "标签2"],
  "connectionToPast": "与过往日记的关联观察，如果没有则为null"
}`,
      },
    ])

    try {
      const parsed = JSON.parse(this.extractJson(response))
      return {
        questions: parsed.questions ?? [],
        moodScore: parsed.moodScore ?? 0,
        moodColor: moodScoreToColor(parsed.moodScore ?? 0),
        emotionalTags: parsed.emotionalTags ?? [],
        connectionToPast: parsed.connectionToPast ?? null,
      }
    } catch {
      return {
        questions: [response],
        moodScore: 0,
        moodColor: moodScoreToColor(0),
        emotionalTags: [],
        connectionToPast: null,
      }
    }
  }

  async analyzeMood(content: string): Promise<MoodAnalysis> {
    const response = await this.chat(
      [
        { role: 'system', content: MOOD_ANALYSIS_PROMPT },
        { role: 'user', content },
      ],
      { temperature: 0.3 }
    )

    try {
      const parsed = JSON.parse(this.extractJson(response))
      const score = Math.max(-1, Math.min(1, parsed.score ?? 0))
      return {
        score,
        color: moodScoreToColor(score),
        tags: parsed.tags ?? [],
      }
    } catch {
      return { score: 0, color: moodScoreToColor(0), tags: [] }
    }
  }

  async generateSoulQuestion(recentEntries: string[]): Promise<string> {
    const entrySummary = recentEntries
      .map((e, i) => `[${i + 1}] ${e.slice(0, 300)}`)
      .join('\n\n')

    return this.chat([
      { role: 'system', content: SOUL_QUESTION_PROMPT },
      { role: 'user', content: entrySummary },
    ])
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) })
      return response.ok
    } catch {
      return false
    }
  }

  private extractJson(text: string): string {
    const match = text.match(/\{[\s\S]*\}/)
    return match ? match[0] : text
  }
}
