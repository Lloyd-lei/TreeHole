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
        rotate: [0, 0.15, -0.15, 0.1, -0.1, 0],
        x: [0, 0.5, -0.5, 0.3, -0.3, 0],
      }}
      transition={{
        duration: 6,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      className="relative"
    >
      {children}

      <motion.div
        className="fixed top-14 right-3 z-40 pointer-events-none select-none
                   bg-bg-secondary/60 backdrop-blur-sm rounded-full px-2.5 py-1
                   border border-border/20 flex items-center gap-1.5"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 5, repeat: Infinity }}
      >
        <span className="text-[10px]">🌙</span>
        <span className="text-[9px] text-text-muted/50 italic">微醺</span>
      </motion.div>
    </motion.div>
  )
}
