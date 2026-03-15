import { useEffect, useState, useRef } from 'react'

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

export function useKonamiCode() {
  const [activated, setActivated] = useState(false)
  const bufferRef = useRef<string[]>([])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      bufferRef.current.push(e.key)
      if (bufferRef.current.length > KONAMI.length) {
        bufferRef.current = bufferRef.current.slice(-KONAMI.length)
      }
      if (bufferRef.current.length === KONAMI.length &&
        bufferRef.current.every((k, i) => k.toLowerCase() === KONAMI[i].toLowerCase())) {
        setActivated(true)
        bufferRef.current = []
        setTimeout(() => setActivated(false), 12000)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return activated
}
