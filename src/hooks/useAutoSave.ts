import { useEffect, useRef, useCallback } from 'react'
import type { UpdateEntryInput } from '../types'

/**
 * Auto-save hook: debounces updates and saves to database.
 * Saves after `delayMs` of inactivity (default 800ms).
 */
export function useAutoSave(
  entryId: string | null,
  onSave: (input: UpdateEntryInput) => Promise<void>,
  delayMs = 800
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRef = useRef<UpdateEntryInput | null>(null)

  const save = useCallback(
    (input: Omit<UpdateEntryInput, 'id'>) => {
      if (!entryId) return

      const fullInput = { ...input, id: entryId }
      pendingRef.current = fullInput

      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        if (pendingRef.current) {
          onSave(pendingRef.current)
          pendingRef.current = null
        }
      }, delayMs)
    },
    [entryId, onSave, delayMs]
  )

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      if (pendingRef.current) {
        onSave(pendingRef.current)
      }
    }
  }, [onSave])

  return save
}
