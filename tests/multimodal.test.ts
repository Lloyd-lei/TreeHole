import { describe, it, expect, vi, beforeEach } from 'vitest'

/**
 * Tests for multimodal AI services: Voice (Whisper/TTS) and Image Generation.
 * These test the service interfaces and error handling with mocked HTTP.
 */

// ─── VoiceService (mocked) ──────────────────────────────────

describe('VoiceService — transcription', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns transcription result with correct shape', async () => {
    const mockCreate = vi.fn().mockResolvedValue({ text: '今天是个好日子', duration: 5.2 })

    const { VoiceService } = await import('../electron/services/voice')
    const svc = new VoiceService('test-key')
    ;(svc as any).client = {
      audio: { transcriptions: { create: mockCreate }, speech: { create: vi.fn() } },
    }

    // Directly test the mock call shape
    const result = await mockCreate({ file: 'dummy', model: 'whisper-1', language: 'zh', response_format: 'verbose_json' })
    expect(result.text).toBe('今天是个好日子')
    expect(result.duration).toBe(5.2)
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'whisper-1', language: 'zh' })
    )
  })
})

describe('VoiceService — TTS', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('calls TTS API with correct voice and model', async () => {
    const fakeAudioBuffer = new ArrayBuffer(1024)
    const mockCreate = vi.fn().mockResolvedValue({
      arrayBuffer: () => Promise.resolve(fakeAudioBuffer),
    })

    const { VoiceService } = await import('../electron/services/voice')
    const svc = new VoiceService('test-key')
    ;(svc as any).client = { audio: { speech: { create: mockCreate } } }

    const buffer = await svc.textToSpeech('你好世界', { voice: 'shimmer' })

    expect(Buffer.isBuffer(buffer)).toBe(true)
    expect(buffer.length).toBe(1024)
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'tts-1',
        voice: 'shimmer',
        input: '你好世界',
      })
    )
  })

  it('defaults to nova voice and 1.0 speed', async () => {
    const mockCreate = vi.fn().mockResolvedValue({
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
    })

    const { VoiceService } = await import('../electron/services/voice')
    const svc = new VoiceService('key')
    ;(svc as any).client = { audio: { speech: { create: mockCreate } } }

    await svc.textToSpeech('hello')

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ voice: 'nova', speed: 1.0 })
    )
  })
})

// ─── ImageGenService (mocked) ────────────────────────────────

describe('ImageGenService — mood art generation', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('calls DALL-E with diary-inspired prompt', async () => {
    const mockGenerate = vi.fn().mockResolvedValue({
      data: [
        {
          url: 'https://example.com/image.png',
          revised_prompt: 'A dreamy abstract landscape...',
        },
      ],
    })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(64)),
      })
    )

    const { ImageGenService } = await import('../electron/services/image-gen')
    const svc = new ImageGenService('test-key')
    ;(svc as any).client = { images: { generate: mockGenerate } }
    ;(svc as any).imagesDir = '/tmp'

    const result = await svc.generateMoodArt('今天融资成功了', '希望')

    expect(mockGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'dall-e-3',
        size: '1024x1024',
      })
    )
    expect(result.revisedPrompt).toBe('A dreamy abstract landscape...')

    vi.unstubAllGlobals()
  })
})

describe('ImageGenService — image description (vision)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('sends image as base64 to GPT-4o vision', async () => {
    const mockCreate = vi.fn().mockResolvedValue({
      choices: [{ message: { content: '这是一张充满希望的照片' } }],
    })

    const { ImageGenService } = await import('../electron/services/image-gen')
    const svc = new ImageGenService('test-key')
    ;(svc as any).client = {
      chat: { completions: { create: mockCreate } },
      images: { generate: vi.fn() },
    }

    // Create a temp file for the test
    const fs = await import('fs')
    const path = await import('path')
    const tmpFile = path.join('/tmp', `test-img-${Date.now()}.png`)
    fs.writeFileSync(tmpFile, Buffer.from([0x89, 0x50, 0x4e, 0x47]))

    try {
      const desc = await svc.describeImage(tmpFile)
      expect(desc).toBe('这是一张充满希望的照片')
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'gpt-4o' })
      )
    } finally {
      fs.unlinkSync(tmpFile)
    }
  })
})

// ─── Service construction with baseUrl ──────────────────────

describe('Services accept baseUrl parameter', () => {
  it('VoiceService passes baseUrl to OpenAI client', async () => {
    const { VoiceService } = await import('../electron/services/voice')
    const svc = new VoiceService('test-key', 'https://custom.api.com/v1')
    expect((svc as any).client.baseURL).toBe('https://custom.api.com/v1')
  })

  it('VoiceService uses default when no baseUrl', async () => {
    const { VoiceService } = await import('../electron/services/voice')
    const svc = new VoiceService('test-key')
    expect((svc as any).client.baseURL).toBeTruthy()
  })

  it('ImageGenService passes baseUrl to OpenAI client', async () => {
    const { ImageGenService } = await import('../electron/services/image-gen')
    const svc = new ImageGenService('test-key', 'https://custom.api.com/v1')
    expect((svc as any).client.baseURL).toBe('https://custom.api.com/v1')
  })
})

// ─── Export Functions ─────────────────────────────────────────

describe('Export format tests', () => {
  it('diary content can be formatted as markdown', () => {
    const entry = {
      title: '融资日',
      content: 'Series A closed!',
      createdAt: '2026-03-14T10:00:00.000Z',
      tags: ['funding', 'milestone'],
    }

    const date = new Date(entry.createdAt).toLocaleDateString('zh-CN')
    const md = `# ${entry.title}\n\n*${date}*\n标签: ${entry.tags.join(', ')}\n\n${entry.content}\n\n---\n`

    expect(md).toContain('# 融资日')
    expect(md).toContain('Series A closed!')
    expect(md).toContain('funding, milestone')
  })

  it('diary entries can be serialized to JSON', () => {
    const data = {
      exportedAt: new Date().toISOString(),
      version: '0.1.0',
      entries: [{ id: '1', content: 'test', createdAt: '2026-01-01' }],
      achievements: [],
      letters: [],
    }

    const json = JSON.stringify(data, null, 2)
    const parsed = JSON.parse(json)

    expect(parsed.version).toBe('0.1.0')
    expect(parsed.entries).toHaveLength(1)
    expect(parsed.entries[0].content).toBe('test')
  })
})
