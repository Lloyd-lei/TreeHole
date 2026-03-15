import type { AIProviderConfig } from '../../shared/types'
import type { AIProvider } from './ai-providers/types'
import { OpenAIProvider } from './ai-providers/openai-provider'
import { OllamaProvider } from './ai-providers/ollama-provider'

/**
 * Factory that creates the correct AI provider based on configuration.
 * Supports OpenAI, Ollama, LM Studio (Ollama-compatible), Anthropic (via OpenAI-compat), and custom endpoints.
 */
export function createAIProvider(config: AIProviderConfig): AIProvider {
  switch (config.type) {
    case 'openai':
      return new OpenAIProvider({
        baseUrl: config.baseUrl || 'https://api.openai.com/v1',
        apiKey: config.apiKey,
        model: config.model || 'gpt-5.4',
      })

    case 'ollama':
      return new OllamaProvider({
        baseUrl: config.baseUrl || 'http://localhost:11434',
        model: config.model || 'qwen2.5:7b',
      })

    case 'lm-studio':
      return new OllamaProvider(
        {
          baseUrl: config.baseUrl || 'http://localhost:1234',
          model: config.model || 'default',
        },
        'LM Studio'
      )

    case 'anthropic':
      return new OpenAIProvider({
        baseUrl: config.baseUrl || 'https://api.anthropic.com/v1',
        apiKey: config.apiKey,
        model: config.model || 'claude-sonnet-4-20250514',
      })

    case 'custom':
      return new OpenAIProvider({
        baseUrl: config.baseUrl || '',
        apiKey: config.apiKey,
        model: config.model || 'default',
      })

    default:
      throw new Error(`Unknown AI provider type: ${config.type}`)
  }
}
