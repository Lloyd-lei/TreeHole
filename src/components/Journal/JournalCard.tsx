import { useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDiaryStore } from '../../stores/diary-store'
import { useSettingsStore } from '../../stores/settings-store'
import type { JournalCardData } from '../../types'

export function JournalCard() {
  const { activeEntryId, updateEntry } = useDiaryStore()
  const activeEntry = useDiaryStore((s) => {
    const id = s.activeEntryId
    return s.entries.find((e) => e.id === id)
  })
  const settings = useSettingsStore((s) => s.settings)
  const [cardData, setCardData] = useState<JournalCardData | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resolvedImageUrl, setResolvedImageUrl] = useState<string | null>(null)

  useEffect(() => {
    if (activeEntry?.media?.journalCard) {
      setCardData(activeEntry.media.journalCard)
    } else {
      setCardData(null)
    }
  }, [activeEntry?.id, activeEntry?.media?.journalCard])

  useEffect(() => {
    if (!cardData?.imageUrl) { setResolvedImageUrl(null); return }
    const url = cardData.imageUrl
    if (url.startsWith('data:') || url.startsWith('http')) {
      setResolvedImageUrl(url)
    } else {
      const filePath = url.replace(/^file:\/\//, '')
      window.api.media.read(filePath).then((dataUrl) => setResolvedImageUrl(dataUrl)).catch(() => setResolvedImageUrl(null))
    }
  }, [cardData?.imageUrl])

  const generateCard = useCallback(async () => {
    if (!activeEntry?.content?.trim() || !activeEntryId) return
    setIsGenerating(true)
    setError(null)

    try {
      const config = settings.aiProvider
      const prompt = `You are a cinematic art director. Based on this diary entry, create a journal card visual style inspired by the epic, oil-painting aesthetic of Yellowstone, Succession, and Once Upon a Time in America opening credits — vast landscapes, golden hour, painterly textures, deep shadows, amber/sepia tones.

Entry: "${activeEntry.content.slice(0, 600)}"

Return ONLY valid JSON:
{
  "mood": "2-3 Chinese characters for the mood",
  "haiku": "a 3-line Chinese poem (use \\n between lines) that captures the cinematic essence",
  "accentEmoji": "one emoji",
  "layoutType": "one of: classic, minimal, poetic, bold",
  "textColor": "hex color (warm, muted)",
  "bgColors": ["hex start", "hex end"] (think oil painting: deep amber, burnt sienna, forest shadows)
}`

      const response = await window.api.ai.chat(
        [{ role: 'user', content: prompt }],
        config
      )

      const cleaned = response.replace(/```json?\n?/g, '').replace(/```/g, '').trim()
      const parsed = JSON.parse(cleaned)

      const card: JournalCardData = {
        mood: parsed.mood || '沉思',
        haiku: parsed.haiku || '',
        accentEmoji: parsed.accentEmoji || '🌾',
        layoutType: parsed.layoutType || 'poetic',
        textColor: parsed.textColor || '#e2ddd5',
        bgGradient: `linear-gradient(135deg, ${parsed.bgColors?.[0] || '#2a1f14'} 0%, ${parsed.bgColors?.[1] || '#1a1610'} 100%)`,
        borderColor: `${parsed.textColor || '#c4a35a'}25`,
        imageUrl: null,
        generatedAt: new Date().toISOString(),
      }

      try {
        const artPrompt = `Cinematic oil painting, 16:9 aspect ratio. Mood: "${card.mood}". Style: golden hour vast American landscape, painterly brushstrokes like Yellowstone TV opening. Deep amber shadows, warm highlights, epic scale. A lone figure or silhouette optional. Texture of aged canvas. No text, no words.`
        const result = await window.api.ai.generateImage(
          artPrompt,
          card.mood,
          config.apiKey || ''
        )
        card.imageUrl = result.localPath ? `file://${result.localPath}` : result.url
      } catch {
        // Image is optional
      }

      setCardData(card)

      const existingMedia = activeEntry.media || { images: [], audio: [], journalCard: null }
      const newImages = card.imageUrl && !card.imageUrl.startsWith('http')
        ? [...new Set([...existingMedia.images, card.imageUrl.replace('file://', '')])]
        : existingMedia.images
      await updateEntry({
        id: activeEntryId,
        media: { images: newImages, journalCard: card },
      })
    } catch (err: any) {
      setError(err.message || '生成失败')
    } finally {
      setIsGenerating(false)
    }
  }, [activeEntry, activeEntryId, settings.aiProvider, updateEntry])

  if (!activeEntry) return null

  return (
    <div className="space-y-4">
      <button
        onClick={generateCard}
        disabled={isGenerating || !activeEntry.content?.trim()}
        className="w-full py-3 px-4 rounded-xl text-sm font-medium transition-all cursor-pointer
                   bg-tree/30 text-accent hover:bg-tree/50 disabled:opacity-40 disabled:cursor-not-allowed
                   border border-accent/10 hover:border-accent/30"
        style={{ fontFamily: 'var(--font-writing)' }}
      >
        {isGenerating ? (
          <motion.span
            animate={{ opacity: [1, 0.4, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            🎬 AI 正在绘制史诗画卷...
          </motion.span>
        ) : cardData ? (
          '🎬 重新生成手帐'
        ) : (
          '🎬 生成 AI 手帐'
        )}
      </button>

      {error && <p className="text-danger/80 text-xs text-center">{error}</p>}

      <AnimatePresence>
        {cardData && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="rounded-2xl overflow-hidden border shadow-2xl"
            style={{
              background: cardData.bgGradient,
              borderColor: cardData.borderColor,
            }}
          >
            {/* Cinematic image */}
            {resolvedImageUrl && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2, duration: 1 }}
                className="relative"
                style={{ aspectRatio: '16/9' }}
              >
                <img
                  src={resolvedImageUrl}
                  alt=""
                  className="w-full h-full object-cover"
                  style={{ filter: 'saturate(0.75) contrast(1.1) brightness(0.9)' }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, ${cardData.bgGradient.includes('#') ? cardData.bgGradient.split(',')[1]?.split(' ')[1] || '#1a1610' : '#1a1610'} 0%, transparent 60%)`,
                  }}
                />
                {/* Mood overlay text */}
                <div className="absolute bottom-3 left-5 right-5 flex items-end justify-between">
                  <motion.span
                    className="text-3xl"
                    animate={{ rotate: [0, 3, -3, 0] }}
                    transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    {cardData.accentEmoji}
                  </motion.span>
                  <span
                    className="text-xs font-medium tracking-[0.3em] uppercase"
                    style={{ color: cardData.textColor, opacity: 0.6 }}
                  >
                    {cardData.mood}
                  </span>
                </div>
              </motion.div>
            )}

            {/* No-image header */}
            {!resolvedImageUrl && (
              <div className="px-6 pt-5 pb-3 flex items-center justify-between">
                <motion.span
                  className="text-2xl"
                  animate={{ rotate: [0, 5, -5, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                >
                  {cardData.accentEmoji}
                </motion.span>
                <span
                  className="text-xs font-medium tracking-[0.3em]"
                  style={{ color: cardData.textColor, opacity: 0.5 }}
                >
                  {cardData.mood}
                </span>
              </div>
            )}

            {/* Title */}
            {activeEntry.title && (
              <div className="px-6 pt-4">
                <h3
                  className="text-lg font-bold"
                  style={{ color: cardData.textColor, fontFamily: 'var(--font-writing)' }}
                >
                  {activeEntry.title}
                </h3>
              </div>
            )}

            {/* Content excerpt */}
            <div className="px-6 py-4">
              <p
                className="leading-relaxed"
                style={{
                  color: cardData.textColor,
                  opacity: 0.8,
                  fontFamily: 'var(--font-writing)',
                  fontSize: cardData.layoutType === 'bold' ? '1.05rem' : '0.95rem',
                  lineHeight: '2.1',
                }}
              >
                {activeEntry.content.slice(0, 280)}
                {activeEntry.content.length > 280 && '…'}
              </p>
            </div>

            {/* Haiku */}
            {cardData.haiku && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="mx-6 mb-5 px-4 py-3 rounded-lg"
                style={{
                  background: `${cardData.textColor}06`,
                  borderLeft: `2px solid ${cardData.textColor}18`,
                }}
              >
                <p
                  className="text-sm italic whitespace-pre-line"
                  style={{
                    color: cardData.textColor,
                    opacity: 0.45,
                    fontFamily: 'var(--font-writing)',
                    lineHeight: '2',
                  }}
                >
                  {cardData.haiku}
                </p>
              </motion.div>
            )}

            {/* Date & decorative line */}
            <div className="px-6 pb-5 flex items-center justify-between">
              <motion.div
                className="h-px flex-1 rounded-full mr-4"
                style={{ background: `${cardData.textColor}12` }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.8, duration: 1 }}
              />
              <span
                className="text-[10px] tracking-widest"
                style={{ color: cardData.textColor, opacity: 0.25 }}
              >
                {new Date(activeEntry.createdAt).toLocaleDateString('zh-CN', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Saved media gallery */}
      {activeEntry.media && (activeEntry.media.images.length > 0 || activeEntry.media.audio.length > 0) && (
        <div className="space-y-3 pt-2">
          <h4 className="text-xs text-text-muted/50 italic" style={{ fontFamily: 'var(--font-writing)' }}>
            已保存的素材
          </h4>
          {activeEntry.media.images.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {activeEntry.media.images.map((img, i) => (
                <MediaImage key={i} path={img} />
              ))}
            </div>
          )}
          {activeEntry.media.audio.length > 0 && (
            <div className="space-y-2">
              {activeEntry.media.audio.map((aud, i) => (
                <MediaAudio key={i} path={aud} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MediaImage({ path }: { path: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (path.startsWith('data:') || path.startsWith('http')) { setSrc(path); return }
    const filePath = path.replace(/^file:\/\//, '')
    window.api.media.read(filePath).then(setSrc).catch(() => setSrc(null))
  }, [path])
  if (!src) return null
  return (
    <div className="rounded-lg overflow-hidden border border-border/20">
      <img src={src} alt="" className="w-full h-20 object-cover" style={{ filter: 'saturate(0.7) brightness(0.85)' }} />
    </div>
  )
}

function MediaAudio({ path }: { path: string }) {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    if (path.startsWith('data:') || path.startsWith('http')) { setSrc(path); return }
    const filePath = path.replace(/^file:\/\//, '')
    window.api.media.read(filePath).then(setSrc).catch(() => setSrc(null))
  }, [path])
  if (!src) return null
  return <audio controls src={src} className="w-full h-8" />
}
