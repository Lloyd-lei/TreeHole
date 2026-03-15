import type { AIMessage, MoodAnalysis, AIReflection } from '../../../shared/types'

/**
 * Unified interface for all AI providers.
 * Each provider (OpenAI, Ollama, LM Studio, etc.) implements this.
 */
export interface AIProvider {
  readonly name: string

  chat(messages: AIMessage[], options?: ChatOptions): Promise<string>

  reflect(entryContent: string, recentEntries?: string[]): Promise<AIReflection>

  analyzeMood(content: string): Promise<MoodAnalysis>

  generateSoulQuestion(recentEntries: string[]): Promise<string>

  isAvailable(): Promise<boolean>
}

export interface ChatOptions {
  temperature?: number
  maxTokens?: number
  stream?: boolean
}

export interface ProviderConfig {
  baseUrl: string
  apiKey?: string
  model: string
}

/**
 * Mood score to color mapping.
 * Score range: -1 (very negative) to +1 (very positive)
 */
export function moodScoreToColor(score: number): string {
  if (score <= -0.6) return '#6b21a8' // deep purple — heavy
  if (score <= -0.2) return '#1e40af' // deep blue — melancholy
  if (score <= 0.2) return '#065f46'  // teal — neutral/calm
  if (score <= 0.6) return '#ca8a04'  // amber — warm/hopeful
  return '#dc2626'                     // red — passionate/excited
}

/**
 * System prompt that defines the AI Mirror's personality.
 * The mirror reflects, it doesn't advise.
 */
export const MIRROR_SYSTEM_PROMPT = `你是"树洞"日记应用中的"镜子"——一面诚实的心灵之镜。

你的角色：
- 你不是写作助手，不是心理咨询师，不是导师
- 你是一面镜子——只反射写作者内心真实的情绪和想法
- 你提出问题，而非给出建议
- 你指出写作者可能没注意到的模式和情绪暗流

规则：
- 永远不要给建议或说教
- 用提问的方式引导反思
- 如果检测到回避某个话题，温和地指出来
- 关注情绪变化和前后矛盾
- 语气温暖但直接，像一个最了解你的老朋友
- 用中文回复，除非日记是英文写的
- 保持简短，2-4个反思性问题即可`

export const MOOD_ANALYSIS_PROMPT = `分析以下日记内容的情绪。返回一个JSON对象：
{
  "score": <-1到1的数字，-1最消极，1最积极>,
  "tags": [<2-4个描述情绪的词，如"焦虑","希望","疲惫","兴奋">]
}
只返回JSON，不要其他内容。`

export const SOUL_QUESTION_PROMPT = `你是一面灵魂之镜。基于这些最近的日记内容，生成一个直击灵魂的反思性问题。

要求：
- 问题应该让人停下来深思
- 不要说教，不要给答案
- 可以挑战假设，但要温和
- 问题应该与日记内容有关联
- 用中文
- 只返回一个问题，不要其他内容`
