import { useEffect, useRef, useCallback, useState } from 'react'

interface EasterEggState {
  isIdle: boolean
  idleDuration: number
  showBreathing: boolean
  showQuote: boolean
  quote: string | null
  showFlash: boolean
  flashMessage: string | null
  echoText: string | null
}

const PHILOSOPHICAL_QUOTES = [
  '"The only way to do great work is to love what you do." — Steve Jobs',
  '"创业就是在黑暗中跳舞。" — 未知',
  '"Move fast and break things." — Mark Zuckerberg',
  '"Stay hungry, stay foolish." — Steve Jobs',
  '"If you\'re going through hell, keep going." — Winston Churchill',
  '"不是因为看到了希望才坚持，而是坚持了才看到希望。"',
  '"The best time to plant a tree was 20 years ago. The second best time is now."',
  '"你来硅谷不是为了安全的。"',
  '"Entrepreneurship is living a few years of your life like most people won\'t."',
  '"当你觉得自己快要放弃的时候，其实已经走了一半了。"',
]

const TRIGGER_RESPONSES: Record<string, string> = {
  'i give up': '每个伟大的创业者都说过这句话。你不是第一个，也不会是最后一个。但你还在这里。',
  '我不行了': '你可以不行。但明天醒来，你又会觉得行了。',
  'fuck': '说出来就好了 🫂',
  '操': '骂完了？喝口水，继续干。',
  '崩溃': '崩溃是重建的前奏。',
}

export function useEasterEggs(editorContent: string) {
  const [state, setState] = useState<EasterEggState>({
    isIdle: false,
    idleDuration: 0,
    showBreathing: false,
    showQuote: false,
    quote: null,
    showFlash: false,
    flashMessage: null,
    echoText: null,
  })

  const lastActivityRef = useRef(Date.now())
  const idleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const resetIdle = useCallback(() => {
    lastActivityRef.current = Date.now()
    setState((s) => ({
      ...s,
      isIdle: false,
      idleDuration: 0,
      showBreathing: false,
      showQuote: false,
    }))
  }, [])

  useEffect(() => {
    idleTimerRef.current = setInterval(() => {
      const elapsed = (Date.now() - lastActivityRef.current) / 1000

      if (elapsed >= 120 && !state.showQuote) {
        const quote = PHILOSOPHICAL_QUOTES[Math.floor(Math.random() * PHILOSOPHICAL_QUOTES.length)]
        setState((s) => ({ ...s, isIdle: true, idleDuration: elapsed, showQuote: true, quote }))
      } else if (elapsed >= 30 && !state.showBreathing) {
        setState((s) => ({ ...s, isIdle: true, idleDuration: elapsed, showBreathing: true }))
      }
    }, 5000)

    return () => {
      if (idleTimerRef.current) clearInterval(idleTimerRef.current)
    }
  }, [state.showBreathing, state.showQuote])

  const echoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevContentRef = useRef('')

  useEffect(() => {
    if (!editorContent) return

    const lower = editorContent.toLowerCase().trim()
    const lastLine = lower.split('\n').pop()?.trim() ?? ''

    for (const [trigger, message] of Object.entries(TRIGGER_RESPONSES)) {
      if (lastLine.includes(trigger)) {
        setState((s) => ({ ...s, showFlash: true, flashMessage: message }))
        setTimeout(() => {
          setState((s) => ({ ...s, showFlash: false, flashMessage: null }))
        }, 4000)
        break
      }
    }

    if (editorContent.endsWith('...') || editorContent.endsWith('……')) {
      const lines = prevContentRef.current.replace(/<[^>]*>/g, '').split('\n').filter((l) => l.trim())
      const prevLine = lines.length > 0 ? lines[lines.length - 1].trim() : null
      if (prevLine && prevLine.length > 2 && prevLine !== '...' && prevLine !== '……') {
        if (echoTimerRef.current) clearTimeout(echoTimerRef.current)
        echoTimerRef.current = setTimeout(() => {
          setState((s) => ({ ...s, echoText: prevLine }))
          setTimeout(() => setState((s) => ({ ...s, echoText: null })), 5000)
        }, 2500)
      }
    } else {
      if (echoTimerRef.current) clearTimeout(echoTimerRef.current)
    }
    prevContentRef.current = editorContent
  }, [editorContent])

  return { ...state, resetIdle }
}
