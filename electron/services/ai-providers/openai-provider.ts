import OpenAI from 'openai'
import type { AIMessage, MoodAnalysis, AIReflection } from '../../../shared/types'
import type { AIProvider, ChatOptions, ProviderConfig } from './types'
import {
  MIRROR_SYSTEM_PROMPT,
  MOOD_ANALYSIS_PROMPT,
  SOUL_QUESTION_PROMPT,
  moodScoreToColor,
} from './types'

export class OpenAIProvider implements AIProvider {
  readonly name = 'OpenAI'
  private client: OpenAI
  private model: string

  constructor(config: ProviderConfig) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl || undefined,
    })
    this.model = config.model || 'gpt-5.4'
  }

  private useResponsesAPI(): boolean {
    return /^gpt-5/.test(this.model) || /^o[34]/.test(this.model)
  }

  async chat(messages: AIMessage[], options?: ChatOptions): Promise<string> {
    if (this.useResponsesAPI()) {
      const sysMsg = messages.find((m) => m.role === 'system')
      const nonSysMessages = messages.filter((m) => m.role !== 'system')

      const response = await this.client.responses.create({
        model: this.model,
        instructions: sysMsg?.content || undefined,
        input: nonSysMessages.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        })),
        max_output_tokens: options?.maxTokens ?? 1000,
      })
      return response.output_text ?? ''
    }

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 1000,
    })
    return response.choices[0]?.message?.content ?? ''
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
      await this.client.models.list()
      return true
    } catch {
      return false
    }
  }

  private extractJson(text: string): string {
    const match = text.match(/\{[\s\S]*\}/)
    return match ? match[0] : text
  }
}
