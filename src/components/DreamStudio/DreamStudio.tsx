import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'
import { useSettingsStore } from '../../stores/settings-store'

type Tab = 'voice' | 'image' | 'tts'

export function DreamStudio() {
  const [tab, setTab] = useState<Tab>('voice')
  const activeEntry = useDiaryStore((s) => {
    const id = s.activeEntryId
    return s.entries.find((e) => e.id === id)
  })
  const settings = useSettingsStore((s) => s.settings)
  const aiConfig = settings.aiProvider
  const needsKey = aiConfig.type === 'openai' || aiConfig.type === 'anthropic' || aiConfig.type === 'custom'

  return (
    <div className="h-full flex flex-col px-16 py-8 overflow-y-auto">
      <div className="max-w-2xl mx-auto w-full">
        <h2 className="text-2xl font-bold text-text-primary mb-2">🎨 造梦工坊</h2>
        <p className="text-text-secondary text-sm mb-6">多模态 AI 创作空间</p>

        {/* Tab bar */}
        <div className="flex gap-2 mb-8">
          {([
            { id: 'voice', label: '🎙 语音日记', tip: 'Whisper 转写' },
            { id: 'image', label: '🖼 心情插画', tip: 'DALL-E 生成' },
            { id: 'tts', label: '🔊 朗读回放', tip: 'AI 语音' },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm transition-colors cursor-pointer
                ${tab === t.id ? 'bg-accent/20 text-accent' : 'bg-bg-secondary text-text-secondary hover:bg-bg-tertiary'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {needsKey && !aiConfig.apiKey && (
          <div className="bg-accent/10 text-accent rounded-xl p-4 mb-6 text-sm">
            造梦工坊需要 API Key。请在设置中配置，或在 .env 文件中设置 OPENAI_API_KEY。
          </div>
        )}

        <AnimatePresence mode="wait">
          {tab === 'voice' && <VoiceRecorder key="voice" config={aiConfig} />}
          {tab === 'image' && (
            <ImageGenerator
              key="image"
              config={aiConfig}
              content={activeEntry?.content ?? ''}
            />
          )}
          {tab === 'tts' && (
            <TTSPlayer key="tts" config={aiConfig} content={activeEntry?.content ?? ''} />
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function VoiceRecorder({ config }: { config: any }) {
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const { activeEntryId, updateEntry } = useDiaryStore()

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      chunksRef.current = []
      recorder.ondataavailable = (e) => chunksRef.current.push(e.data)
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        const buffer = await blob.arrayBuffer()

        setIsLoading(true)
        setError(null)
        try {
          const result = await window.api.ai.transcribe(buffer, config)
          setTranscript(result.text)
          if (activeEntryId && result.text) {
            const entry = useDiaryStore.getState().entries.find((e) => e.id === activeEntryId)
            const newContent = entry?.content ? `${entry.content}\n\n${result.text}` : result.text
            await updateEntry({ id: activeEntryId, content: newContent })
          }
        } catch (err: any) {
          setError(err.message || '转写失败')
        } finally {
          setIsLoading(false)
        }
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
    } catch (err: any) {
      setError('无法访问麦克风: ' + err.message)
    }
  }, [config, activeEntryId, updateEntry])

  const stopRecording = useCallback(() => {
    mediaRecorderRef.current?.stop()
    setIsRecording(false)
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="space-y-6"
    >
      <div className="bg-bg-secondary rounded-xl p-8 border border-border text-center">
        <motion.button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isLoading}
          className={`w-24 h-24 rounded-full flex items-center justify-center text-4xl mx-auto
                      transition-colors cursor-pointer
                      ${isRecording ? 'bg-danger/20 text-danger' : 'bg-accent/10 text-accent hover:bg-accent/20'}`}
          animate={isRecording ? { scale: [1, 1.1, 1] } : {}}
          transition={isRecording ? { duration: 1, repeat: Infinity } : {}}
        >
          {isLoading ? '⏳' : isRecording ? '⏹' : '🎙'}
        </motion.button>
        <p className="text-text-secondary text-sm mt-4">
          {isLoading
            ? 'Whisper 正在转写...'
            : isRecording
              ? '正在录音... 点击停止'
              : '点击开始录制语音日记'}
        </p>
      </div>

      {error && (
        <div className="bg-danger/10 text-danger rounded-xl p-4 text-sm">{error}</div>
      )}

      {transcript && (
        <div className="bg-bg-secondary rounded-xl p-5 border border-border">
          <div className="text-xs text-accent mb-2">转写结果（已追加到当前日记）</div>
          <p className="text-text-primary text-sm leading-relaxed">{transcript}</p>
        </div>
      )}
    </motion.div>
  )
}

function ImageGenerator({ config, content }: { config: any; content: string }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { activeEntryId, updateEntry, entries } = useDiaryStore()

  const generate = useCallback(async () => {
    if (!content.trim()) return
    setIsLoading(true)
    setError(null)
    try {
      const result = await window.api.ai.generateImage(content, '根据日记内容感知情绪', config)
      const url = result.localPath ? `file://${result.localPath}` : result.url
      setImageUrl(url)

      if (activeEntryId && result.localPath) {
        const entry = entries.find((e) => e.id === activeEntryId)
        const existing = entry?.media?.images ?? []
        await updateEntry({
          id: activeEntryId,
          media: { images: [...new Set([...existing, result.localPath])] },
        })
      }
    } catch (err: any) {
      setError(err.message || '生成失败')
    } finally {
      setIsLoading(false)
    }
  }, [content, config, activeEntryId, entries, updateEntry])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="space-y-6"
    >
      <div className="bg-bg-secondary rounded-xl p-5 border border-border">
        <p className="text-text-secondary text-sm mb-4">
          {content.trim()
            ? `基于当前日记内容生成抽象艺术插画`
            : '先写一篇日记，再来生成心情插画'}
        </p>
        <button
          onClick={generate}
          disabled={isLoading || !content.trim()}
          className="px-6 py-2 bg-accent/10 text-accent rounded-lg text-sm
                     hover:bg-accent/20 disabled:opacity-40 transition-colors cursor-pointer"
        >
          {isLoading ? '🎨 AI 正在创作...' : '生成心情插画'}
        </button>
      </div>

      {error && (
        <div className="bg-danger/10 text-danger rounded-xl p-4 text-sm">{error}</div>
      )}

      {imageUrl && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-xl overflow-hidden border border-border"
        >
          <img src={imageUrl} alt="心情插画" className="w-full" />
        </motion.div>
      )}
    </motion.div>
  )
}

function TTSPlayer({ config, content }: { config: any; content: string }) {
  const [isLoading, setIsLoading] = useState(false)
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedVoice, setSelectedVoice] = useState('nova')
  const { activeEntryId, updateEntry, entries } = useDiaryStore()

  const voices = [
    { id: 'nova', label: 'Nova (温柔)' },
    { id: 'alloy', label: 'Alloy (中性)' },
    { id: 'echo', label: 'Echo (深沉)' },
    { id: 'shimmer', label: 'Shimmer (明亮)' },
    { id: 'fable', label: 'Fable (叙事)' },
    { id: 'onyx', label: 'Onyx (磁性)' },
  ]

  const generate = useCallback(async () => {
    const text = content.trim().slice(0, 4000)
    if (!text) return
    setIsLoading(true)
    setError(null)
    try {
      const filePath = await window.api.ai.tts(text, config, selectedVoice)
      setAudioSrc(`file://${filePath}`)

      if (activeEntryId && filePath) {
        const entry = entries.find((e) => e.id === activeEntryId)
        const existing = entry?.media?.audio ?? []
        await updateEntry({
          id: activeEntryId,
          media: { audio: [...new Set([...existing, filePath])] },
        })
      }
    } catch (err: any) {
      setError(err.message || 'TTS 生成失败')
    } finally {
      setIsLoading(false)
    }
  }, [content, config, selectedVoice, activeEntryId, entries, updateEntry])

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="space-y-6"
    >
      <div className="bg-bg-secondary rounded-xl p-5 border border-border space-y-4">
        <p className="text-text-secondary text-sm">
          让 AI 朗读你的日记，深夜特别治愈
        </p>

        <div className="flex flex-wrap gap-2">
          {voices.map((v) => (
            <button
              key={v.id}
              onClick={() => setSelectedVoice(v.id)}
              className={`px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer
                ${selectedVoice === v.id ? 'bg-accent/20 text-accent' : 'bg-bg-tertiary text-text-secondary'}`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <button
          onClick={generate}
          disabled={isLoading || !content.trim()}
          className="px-6 py-2 bg-accent/10 text-accent rounded-lg text-sm
                     hover:bg-accent/20 disabled:opacity-40 transition-colors cursor-pointer"
        >
          {isLoading ? '🔊 正在生成语音...' : '朗读当前日记'}
        </button>
      </div>

      {error && (
        <div className="bg-danger/10 text-danger rounded-xl p-4 text-sm">{error}</div>
      )}

      {audioSrc && (
        <div className="bg-bg-secondary rounded-xl p-5 border border-border">
          <audio controls src={audioSrc} className="w-full" />
        </div>
      )}
    </motion.div>
  )
}
