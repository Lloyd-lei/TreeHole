/**
 * Hand-drawn style SVG icons — impressionist / fauvist / vintage aesthetic.
 * All icons use rough, painterly strokes with warm tones.
 */

interface IconProps {
  size?: number
  className?: string
  color?: string
}

const defaults = { size: 18, className: '', color: 'currentColor' }

export function IconQuill({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M20 2c-2 2-6 6-8 10l-1 3-3 1c2-2 1-4 0-5s-3-1-5 0l7-7c2-2 6-4 10-2z"
        stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11 15l-3 3c-1 1-2 3-1 4s3 0 4-1l3-3"
        stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function IconMirror({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <ellipse cx="12" cy="10" rx="7" ry="9" stroke={color} strokeWidth="1.3" />
      <path d="M10 19v3M14 19v3M8 22h8" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M9 7c1-1 3-1 4 0" stroke={color} strokeWidth="1" strokeLinecap="round" opacity="0.4" />
    </svg>
  )
}

export function IconPalette({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c1 0 2-1 2-2 0-.5-.2-1-.5-1.3-.3-.3-.5-.8-.5-1.2 0-1 .8-1.5 1.5-1.5H16c3.3 0 6-2.7 6-6 0-5-4.5-8-10-8z"
        stroke={color} strokeWidth="1.3" />
      <circle cx="8" cy="10" r="1.5" fill={color} opacity="0.6" />
      <circle cx="12" cy="7" r="1.5" fill={color} opacity="0.4" />
      <circle cx="16" cy="10" r="1.5" fill={color} opacity="0.5" />
      <circle cx="9" cy="14" r="1.5" fill={color} opacity="0.3" />
    </svg>
  )
}

export function IconPath({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M3 17c3-2 5-8 9-8s5 6 9 4" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="6" cy="14" r="1.5" stroke={color} strokeWidth="1" opacity="0.4" />
      <circle cx="18" cy="12" r="1.5" stroke={color} strokeWidth="1" opacity="0.4" />
      <path d="M12 6v2M12 3v1" stroke={color} strokeWidth="1.3" strokeLinecap="round" opacity="0.3" />
    </svg>
  )
}

export function IconLeaf({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M17 3c-3 0-8 2-10 7-2 4-1 8 1 10l2-2c2-2 5-3 7-3 3 0 5-2 5-5s-2-7-5-7z"
        stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 20c2-3 4-6 9-9" stroke={color} strokeWidth="1" strokeLinecap="round" opacity="0.4" />
    </svg>
  )
}

export function IconGear({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="3" stroke={color} strokeWidth="1.3" />
      <path d="M12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"
        stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function IconWind({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M2 12h15c2 0 3-1 3-3s-2-3-3-2" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M2 7h8c1 0 2-1 2-2s-1-2-2-1.5" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M2 17h10c2 0 3 1 3 3s-2 3-3 2" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function IconFlame({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 2c-3 4-7 7-7 12 0 4 3 7 7 7s7-3 7-7c0-5-4-8-7-12z"
        stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 14c-1 1-2 2-2 3.5 0 1.1.9 2.5 2 2.5s2-1.4 2-2.5c0-1.5-1-2.5-2-3.5z"
        stroke={color} strokeWidth="1" opacity="0.4" />
    </svg>
  )
}

export function IconEnvelope({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="2" y="4" width="20" height="16" rx="2" stroke={color} strokeWidth="1.3" />
      <path d="M2 4l10 8 10-8" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function IconTree({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 22V8" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12 8c-4 0-7-3-6-6 2 1 4 2 6 2s4-1 6-2c1 3-2 6-6 6z"
        stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 13c-3 0-5-2-4.5-4.5" stroke={color} strokeWidth="1" strokeLinecap="round" opacity="0.3" />
      <path d="M9 22c0-2 1-3 3-4" stroke={color} strokeWidth="1" strokeLinecap="round" opacity="0.3" />
      <path d="M15 22c0-2-1-3-3-4" stroke={color} strokeWidth="1" strokeLinecap="round" opacity="0.3" />
    </svg>
  )
}

export function IconCalendar({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="3" y="4" width="18" height="18" rx="2" stroke={color} strokeWidth="1.3" />
      <path d="M3 10h18" stroke={color} strokeWidth="1.3" />
      <path d="M8 2v4M16 2v4" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <rect x="7" y="13" width="2" height="2" rx="0.5" fill={color} opacity="0.3" />
      <rect x="11" y="13" width="2" height="2" rx="0.5" fill={color} opacity="0.5" />
      <rect x="15" y="13" width="2" height="2" rx="0.5" fill={color} opacity="0.2" />
      <rect x="7" y="17" width="2" height="2" rx="0.5" fill={color} opacity="0.4" />
    </svg>
  )
}

export function IconSparkle({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z"
        stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M19 7l.5 1.5L21 9l-1.5.5L19 11l-.5-1.5L17 9l1.5-.5L19 7z"
        stroke={color} strokeWidth="1" opacity="0.4" />
    </svg>
  )
}

export function IconFilm({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="2" y="2" width="20" height="20" rx="2" stroke={color} strokeWidth="1.3" />
      <path d="M7 2v20M17 2v20M2 7h5M17 7h5M2 12h20M2 17h5M17 17h5"
        stroke={color} strokeWidth="1" opacity="0.4" />
    </svg>
  )
}

export function IconBookOpen({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M2 3h7c2 0 3 1 3 3v15c0-1-1-2-3-2H2V3z" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M22 3h-7c-2 0-3 1-3 3v15c0-1 1-2 3-2h7V3z" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

export function IconMusic({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M9 18V5l12-2v13" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="6" cy="18" r="3" stroke={color} strokeWidth="1.3" />
      <circle cx="18" cy="16" r="3" stroke={color} strokeWidth="1.3" />
    </svg>
  )
}

export function IconLock({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="3" y="11" width="18" height="11" rx="2" stroke={color} strokeWidth="1.3" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="12" cy="16" r="1.5" fill={color} opacity="0.4" />
    </svg>
  )
}

export function IconGlobe({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="1.3" />
      <ellipse cx="12" cy="12" rx="4" ry="10" stroke={color} strokeWidth="1" opacity="0.4" />
      <path d="M2 12h20" stroke={color} strokeWidth="1" opacity="0.3" />
      <path d="M4 7h16M4 17h16" stroke={color} strokeWidth="0.8" opacity="0.2" />
    </svg>
  )
}

export function IconDownload({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 3v12M12 15l-4-4M12 15l4-4" stroke={color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 17v2c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-2" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function IconBrush({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M20 4L9 15" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M9 15c-2 0-4 1-5 3-.5 1 0 3 2 3 1.5 0 3-1 3-3V15z"
        stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M18 2l4 4" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function IconVolume({ size = defaults.size, className, color = defaults.color }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M11 5L6 9H2v6h4l5 4V5z" stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke={color} strokeWidth="1" strokeLinecap="round" opacity="0.3" />
    </svg>
  )
}
