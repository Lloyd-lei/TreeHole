import OpenAI from 'openai'
import fs from 'fs'
import path from 'path'
import { app } from 'electron'

/**
 * Voice services: Whisper transcription + TTS playback.
 * Supports OpenAI cloud API. Local whisper.cpp can be added later.
 */

export interface TranscriptionResult {
  text: string
  duration: number
}

export interface TTSOptions {
  voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer'
  speed?: number
}

export class VoiceService {
  private client: OpenAI

  constructor(apiKey: string, baseUrl?: string) {
    this.client = new OpenAI({
      apiKey,
      baseURL: baseUrl || undefined,
    })
  }

  async transcribe(audioFilePath: string): Promise<TranscriptionResult> {
    const fileStream = fs.createReadStream(audioFilePath)
    const response = await this.client.audio.transcriptions.create({
      file: fileStream,
      model: 'whisper-1',
      language: 'zh',
      response_format: 'verbose_json',
    })

    return {
      text: response.text,
      duration: (response as any).duration ?? 0,
    }
  }

  async transcribeBuffer(buffer: Buffer, filename = 'recording.webm'): Promise<TranscriptionResult> {
    const tmpPath = path.join(app.getPath('temp'), `treehole-${Date.now()}-${filename}`)
    fs.writeFileSync(tmpPath, buffer)
    try {
      return await this.transcribe(tmpPath)
    } finally {
      fs.unlinkSync(tmpPath)
    }
  }

  async textToSpeech(text: string, options: TTSOptions = {}): Promise<Buffer> {
    const response = await this.client.audio.speech.create({
      model: 'tts-1',
      voice: options.voice ?? 'nova',
      input: text,
      speed: options.speed ?? 1.0,
    })

    const arrayBuffer = await response.arrayBuffer()
    return Buffer.from(arrayBuffer)
  }

  async textToSpeechFile(text: string, options: TTSOptions = {}): Promise<string> {
    const buffer = await this.textToSpeech(text, options)
    const outPath = path.join(app.getPath('temp'), `treehole-tts-${Date.now()}.mp3`)
    fs.writeFileSync(outPath, buffer)
    return outPath
  }
}
