import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

/**
 * Drunk Mode wrapper: applies visual wobble effects to children.
 * Activated after midnight when enabled in settings.
 */
export function DrunkModeWrapper({
  enabled,
  children,
}: {
  enabled: boolean
  children: React.ReactNode
}) {
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    if (!enabled) {
      setIsActive(false)
      return
    }

    const check = () => {
      const hour = new Date().getHours()
      setIsActive(hour >= 0 && hour < 6)
    }
    check()
    const timer = setInterval(check, 60000)
    return () => clearInterval(timer)
  }, [enabled])

  if (!isActive) return <>{children}</>

  return (
    <motion.div
      animate={{
        rotate: [0, 0.3, -0.3, 0.2, -0.2, 0],
        x: [0, 1, -1, 0.5, -0.5, 0],
      }}
      transition={{
        duration: 4,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      className="relative"
    >
      {children}

      {/* Subtle "drink" indicator */}
      <motion.div
        className="fixed bottom-6 left-6 text-lg z-40 pointer-events-none select-none"
        animate={{ opacity: [0.3, 0.6, 0.3], rotate: [0, 10, -10, 0] }}
        transition={{ duration: 3, repeat: Infinity }}
      >
        🍺
      </motion.div>
    </motion.div>
  )
}
