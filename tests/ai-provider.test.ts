import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createAIProvider } from '../electron/services/ai-provider'
import { moodScoreToColor } from '../electron/services/ai-providers/types'

// ─── Provider Factory ────────────────────────────────────────

describe('createAIProvider', () => {
  it('creates an OpenAI provider', () => {
    const provider = createAIProvider({
      type: 'openai',
      apiKey: 'test-key',
      model: 'gpt-4o',
    })
    expect(provider.name).toBe('OpenAI')
  })

  it('creates an Ollama provider', () => {
    const provider = createAIProvider({
      type: 'ollama',
      baseUrl: 'http://localhost:11434',
      model: 'qwen2.5:7b',
    })
    expect(provider.name).toBe('Ollama')
  })

  it('creates an LM Studio provider (uses Ollama-compatible API)', () => {
    const provider = createAIProvider({
      type: 'lm-studio',
      baseUrl: 'http://localhost:1234',
      model: 'local-model',
    })
    expect(provider.name).toBe('LM Studio')
  })

  it('creates an Anthropic provider (via OpenAI-compatible layer)', () => {
    const provider = createAIProvider({
      type: 'anthropic',
      apiKey: 'test-key',
    })
    expect(provider.name).toBe('OpenAI')
  })

  it('creates a custom provider', () => {
    const provider = createAIProvider({
      type: 'custom',
      baseUrl: 'http://my-server:8080',
      apiKey: 'key',
      model: 'my-model',
    })
    expect(provider.name).toBe('OpenAI')
  })

  it('throws on unknown provider type', () => {
    expect(() =>
      createAIProvider({ type: 'unknown' as any })
    ).toThrow('Unknown AI provider type')
  })
})

// ─── Mood Score → Color Mapping ──────────────────────────────

describe('moodScoreToColor', () => {
  it('maps very negative scores to deep purple', () => {
    expect(moodScoreToColor(-0.8)).toBe('#6b21a8')
    expect(moodScoreToColor(-1.0)).toBe('#6b21a8')
  })

  it('maps moderately negative scores to deep blue', () => {
    expect(moodScoreToColor(-0.4)).toBe('#1e40af')
  })

  it('maps neutral scores to teal', () => {
    expect(moodScoreToColor(0)).toBe('#065f46')
    expect(moodScoreToColor(0.1)).toBe('#065f46')
  })

  it('maps positive scores to amber', () => {
    expect(moodScoreToColor(0.4)).toBe('#ca8a04')
  })

  it('maps very positive scores to red (passionate)', () => {
    expect(moodScoreToColor(0.8)).toBe('#dc2626')
    expect(moodScoreToColor(1.0)).toBe('#dc2626')
  })

  it('handles boundary values correctly', () => {
    expect(moodScoreToColor(-0.6)).toBe('#6b21a8')
    expect(moodScoreToColor(-0.2)).toBe('#1e40af')
    expect(moodScoreToColor(0.2)).toBe('#065f46')
    expect(moodScoreToColor(0.6)).toBe('#ca8a04')
  })
})

// ─── OpenAI Provider (mocked) ────────────────────────────────

describe('OpenAI Provider — chat (mocked)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('formats messages correctly and returns response', async () => {
    const mockCreate = vi.fn().mockResolvedValue({
      choices: [{ message: { content: '这是AI的回复' } }],
    })

    const provider = createAIProvider({
      type: 'openai',
      apiKey: 'test-key',
      model: 'gpt-4o',
    })

    // Patch the internal OpenAI client
    ;(provider as any).client = {
      chat: { completions: { create: mockCreate } },
      models: { list: vi.fn() },
    }

    const result = await provider.chat([
      { role: 'system', content: 'You are helpful' },
      { role: 'user', content: 'Hello' },
    ])

    expect(result).toBe('这是AI的回复')
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: 'You are helpful' },
          { role: 'user', content: 'Hello' },
        ],
      })
    )
  })

  it('returns empty string when no choices', async () => {
    const provider = createAIProvider({ type: 'openai', apiKey: 'key', model: 'gpt-4o' })
    ;(provider as any).client = {
      chat: { completions: { create: vi.fn().mockResolvedValue({ choices: [] }) } },
    }

    const result = await provider.chat([{ role: 'user', content: 'test' }])
    expect(result).toBe('')
  })

  it('uses Responses API for gpt-5.x models', async () => {
    const mockCreate = vi.fn().mockResolvedValue({ output_text: '来自Responses API' })
    const provider = createAIProvider({ type: 'openai', apiKey: 'key', model: 'gpt-5.4' })
    ;(provider as any).client = {
      responses: { create: mockCreate },
    }

    const result = await provider.chat([
      { role: 'system', content: 'You are helpful' },
      { role: 'user', content: 'Hello' },
    ])

    expect(result).toBe('来自Responses API')
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-5.4',
        instructions: 'You are helpful',
        input: [{ role: 'user', content: 'Hello' }],
      })
    )
  })

  it('returns empty string when Responses API returns no output_text', async () => {
    const provider = createAIProvider({ type: 'openai', apiKey: 'key', model: 'gpt-5.4' })
    ;(provider as any).client = {
      responses: { create: vi.fn().mockResolvedValue({ output_text: null }) },
    }

    const result = await provider.chat([{ role: 'user', content: 'test' }])
    expect(result).toBe('')
  })

  it('uses Responses API for o3/o4 models', async () => {
    const mockCreate = vi.fn().mockResolvedValue({ output_text: 'o4 response' })
    const provider = createAIProvider({ type: 'openai', apiKey: 'key', model: 'o4-mini' })
    ;(provider as any).client = { responses: { create: mockCreate } }

    const result = await provider.chat([{ role: 'user', content: 'test' }])
    expect(result).toBe('o4 response')
    expect(mockCreate).toHaveBeenCalled()
  })

  it('uses Chat Completions for gpt-4 models', async () => {
    const mockCreate = vi.fn().mockResolvedValue({
      choices: [{ message: { content: 'gpt-4o response' } }],
    })
    const provider = createAIProvider({ type: 'openai', apiKey: 'key', model: 'gpt-4o' })
    ;(provider as any).client = { chat: { completions: { create: mockCreate } } }

    const result = await provider.chat([{ role: 'user', content: 'test' }])
    expect(result).toBe('gpt-4o response')
    expect(mockCreate).toHaveBeenCalled()
  })
})

// ─── Ollama Provider (mocked fetch) ─────────────────────────

describe('Ollama Provider — chat (mocked)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('calls Ollama API with correct format', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ message: { content: '本地模型回复' } }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const provider = createAIProvider({
      type: 'ollama',
      baseUrl: 'http://localhost:11434',
      model: 'qwen2.5:7b',
    })

    const result = await provider.chat([{ role: 'user', content: '你好' }])
    expect(result).toBe('本地模型回复')

    expect(mockFetch).toHaveBeenCalledWith(
      'http://localhost:11434/api/chat',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"model":"qwen2.5:7b"'),
      })
    )

    vi.unstubAllGlobals()
  })

  it('throws on API error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: 'Internal Server Error' })
    )

    const provider = createAIProvider({
      type: 'ollama',
      baseUrl: 'http://localhost:11434',
      model: 'qwen2.5:7b',
    })

    await expect(provider.chat([{ role: 'user', content: 'test' }])).rejects.toThrow(
      'Ollama API error: 500'
    )

    vi.unstubAllGlobals()
  })

  it('checks availability via /api/tags', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))

    const provider = createAIProvider({
      type: 'ollama',
      baseUrl: 'http://localhost:11434',
    })
    const available = await provider.isAvailable()
    expect(available).toBe(true)

    vi.unstubAllGlobals()
  })

  it('returns false when Ollama is down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')))

    const provider = createAIProvider({
      type: 'ollama',
      baseUrl: 'http://localhost:11434',
    })
    const available = await provider.isAvailable()
    expect(available).toBe(false)

    vi.unstubAllGlobals()
  })
})

// ─── Mood Analysis (mocked) ─────────────────────────────────

describe('AI Provider — analyzeMood (mocked)', () => {
  it('parses mood JSON response', async () => {
    const provider = createAIProvider({ type: 'openai', apiKey: 'key' })
    ;(provider as any).client = {
      responses: {
        create: vi.fn().mockResolvedValue({
          output_text: '{"score": 0.5, "tags": ["希望", "期待"]}',
        }),
      },
    }

    const mood = await provider.analyzeMood('今天融资成功了，很开心')
    expect(mood.score).toBe(0.5)
    expect(mood.tags).toContain('希望')
    expect(mood.color).toBe('#ca8a04')
  })

  it('returns default mood when JSON parsing fails', async () => {
    const provider = createAIProvider({ type: 'openai', apiKey: 'key' })
    ;(provider as any).client = {
      responses: {
        create: vi.fn().mockResolvedValue({
          output_text: 'not valid json at all',
        }),
      },
    }

    const mood = await provider.analyzeMood('something')
    expect(mood.score).toBe(0)
    expect(mood.color).toBe('#065f46')
    expect(mood.tags).toEqual([])
  })

  it('clamps mood score to [-1, 1] range', async () => {
    const provider = createAIProvider({ type: 'openai', apiKey: 'key' })
    ;(provider as any).client = {
      responses: {
        create: vi.fn().mockResolvedValue({
          output_text: '{"score": 5.0, "tags": ["超级开心"]}',
        }),
      },
    }

    const mood = await provider.analyzeMood('极度开心')
    expect(mood.score).toBe(1)
  })
})
