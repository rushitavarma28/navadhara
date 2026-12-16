import type { CSSProperties, ReactNode } from 'react'

export type IconName =
  | 'credits'
  | 'materials'
  | 'tech'
  | 'people'
  | 'happy'
  | 'energy'
  | 'water'
  | 'jobs'
  | 'build'
  | 'city'
  | 'missions'
  | 'events'
  | 'alerts'
  | 'research'
  | 'settings'
  | 'save'
  | 'help'
  | 'close'
  | 'play'
  | 'pause'
  | 'fast'
  | 'walk'
  | 'camera'
  | 'rotate'
  | 'trash'
  | 'upgrade'
  | 'check'
  | 'lock'
  | 'clock'
  | 'weather'
  | 'pin'
  | 'arrow'
  | 'spark'
  | 'menu'
  | 'volume'
  | 'globe'
  | 'map'
  | 'star'
  | 'leaf'
  | 'money'
  | 'chat'
  | 'chevron'
  | 'plus'
  | 'minus'
  | 'avatar'
  | 'bell'
  | 'search'
  | 'kite'

const paths: Record<IconName, ReactNode> = {
  credits: <text x="12" y="17" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor" stroke="none">₹</text>,
  materials: <path d="M12 3l7 4v9l-7 4-7-4V7l7-4zM5 7l7 4 7-4M12 11v9" />,
  tech: <path d="M12 3l2.6 5.6L21 10l-4.5 4 1.2 6-5.7-3.4L6.3 20l1.2-6L3 10l6.4-1.4L12 3z" />,
  people: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" /><circle cx="17" cy="9" r="2.2" /><path d="M15.5 14.7c2.6.3 4.5 2.3 4.5 5" /></>,
  happy: <><circle cx="12" cy="12" r="8.5" /><path d="M8.2 14.4c.9 1.6 2.2 2.4 3.8 2.4s2.9-.8 3.8-2.4" /><path d="M9 9.6h.01M15 9.6h.01" strokeWidth="2.4" /></>,
  energy: <path d="M13 2L5 13h5l-1 9 8-11h-5l1-9z" />,
  water: <path d="M12 3c3.4 4.1 5.5 7.1 5.5 9.8A5.5 5.5 0 016.5 12.8C6.5 10.1 8.6 7.1 12 3z" />,
  jobs: <><rect x="3" y="7" width="18" height="12" rx="2" /><path d="M9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M3 12h18M10 12v2h4v-2" /></>,
  build: <path d="M3 21h18M5 21V8l7-4 7 4v13M9 12h2M13 12h2M9 16h2M13 16h2M10 21v-3h4v3" />,
  city: <path d="M3 21V10l5-3v14M8 21V6l6-3v18M14 21V12l6-2v11M5 13h.01M5 17h.01M11 9h.01M11 13h.01M11 17h.01M17 15h.01M17 18h.01" />,
  missions: <><path d="M9 5h11M9 12h11M9 19h11" /><path d="M4.5 5l1.2 1.2L8 4M4.5 12l1.2 1.2L8 11M4.5 19l1.2 1.2L8 18" /></>,
  events: <><path d="M12 3l2.2 4.7 5 .7-3.6 3.6.9 5.1-4.5-2.5-4.5 2.5.9-5.1L4.8 8.4l5-.7L12 3z" /><path d="M5 21l1.5-3M19 21l-1.5-3" /></>,
  alerts: <><path d="M12 3a6 6 0 00-6 6v4l-2 3h16l-2-3V9a6 6 0 00-6-6z" /><path d="M10 19a2 2 0 004 0" /></>,
  research: <><circle cx="12" cy="12" r="2.4" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(30 12 12)" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(-30 12 12)" /><ellipse cx="12" cy="12" rx="9.5" ry="4" transform="rotate(90 12 12)" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.2a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.2a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3h0a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.2a1.6 1.6 0 001 1.5h0a1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8v0a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.2a1.6 1.6 0 00-1.5 1z" /></>,
  save: <><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z" /><path d="M7 3v6h8V3M8 21v-7h8v7" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.3 9a2.8 2.8 0 015.4 1c0 1.8-2.6 2-2.6 3.6" /><path d="M12 17.6h.01" strokeWidth="2.5" /></>,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  play: <path d="M7 4l13 8-13 8V4z" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="2.6" />,
  fast: <path d="M4 5l7 7-7 7M12 5l7 7-7 7" />,
  walk: <><circle cx="13" cy="4" r="2" /><path d="M11 8l-2 5 3 2 1 5M9 13l-3 2M12 15l-3 5M11 8l3 2 3 1" /></>,
  avatar: <><circle cx="12" cy="8" r="3.4" /><path d="M5 20c0-3.6 3.1-5.8 7-5.8s7 2.2 7 5.8" /></>,
  camera: <><path d="M4 8h3l2-2h6l2 2h3v11H4V8z" /><circle cx="12" cy="13" r="3.4" /></>,
  rotate: <><path d="M20 8A8 8 0 105 17" /><path d="M20 3v5h-5" /></>,
  trash: <><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" /></>,
  upgrade: <><path d="M12 3l6 6h-4v6h-4V9H6l6-6z" /><path d="M4 19h16" /></>,
  check: <path d="M4 12l5 5L20 6" />,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 018 0v3" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  weather: <><circle cx="8" cy="8" r="3" /><path d="M15 18H7a4 4 0 010-8 5 5 0 019.6-1.6A3.5 3.5 0 0117 18h-2z" /></>,
  pin: <><path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></>,
  arrow: <path d="M4 12h15M14 6l6 6-6 6" />,
  spark: <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" strokeWidth="2.2" />,
  volume: <><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8a5 5 0 010 8M19 5a9 9 0 010 14" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></>,
  map: <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6zM9 3v15M15 6v15" />,
  star: <path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.6l6.3-.8L12 3z" />,
  leaf: <path d="M20 4C11 4 5 8 5 15c0 2.2.8 4 2 5 1-6 5-9 11-11-5 4-8 7-9 12 1.5 1 3.3 1 5 0 5-3 6-9 6-17z" />,
  money: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="3" /><path d="M6 9v6M18 9v6" /></>,
  chat: <path d="M4 5h16v11H9l-5 4V5z" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  plus: <path d="M12 4v16M4 12h16" />,
  minus: <path d="M4 12h16" />,
  bell: <path d="M12 3a6 6 0 00-6 6v4l-2 3h16l-2-3V9a6 6 0 00-6-6zM10 19a2 2 0 004 0" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></>,
  kite: <path d="M12 2l7 9-7 10L5 11l7-9zM5 11h14M12 21l-1.5 2.5" />,
}

export function Icon({
  name,
  size = 18,
  className = '',
  style,
}: {
  name: IconName
  size?: number
  className?: string
  style?: CSSProperties
}) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      aria-hidden
    >
      {paths[name]}
    </svg>
  )
}

export function formatNum(n: number, digits = 0) {
  const v = Number.isFinite(n) ? n : 0
  return v.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}

export function compact(n: number) {
  const v = Number.isFinite(n) ? n : 0
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (Math.abs(v) >= 10_000) return `${(v / 1000).toFixed(1)}k`
  return formatNum(v, Math.abs(v) < 10 ? 1 : 0)
}

export function pct(n: number) {
  return `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`
}
