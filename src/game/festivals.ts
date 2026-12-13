import type { FestivalDef } from './types'

export const FESTIVALS: FestivalDef[] = [
  {
    id: 'diwali',
    name: 'Diwali',
    hindi: 'दीपावली',
    subtitle: 'The Festival of Lights',
    desc: 'The whole city becomes a river of diyas, marigold and gold neon. Fireworks over the skyline, sweet shops open all night.',
    cost: 500,
    neon: '#ffb84d',
    glow: '#ff8a3d',
    icon: 'diya',
  },
  {
    id: 'holi',
    name: 'Holi',
    hindi: 'होली',
    subtitle: 'The Festival of Colours',
    desc: 'Powder clouds in magenta, cyan and emerald drift between the towers. Every plaza becomes a dance floor.',
    cost: 450,
    neon: '#ff3d9a',
    glow: '#2dffb3',
    icon: 'colors',
  },
  {
    id: 'navratri',
    name: 'Navratri',
    hindi: 'नवरात्रि',
    subtitle: 'Nine Nights of Dance',
    desc: 'Garba circles under holographic mandaps. Nine nights of music, mirror-work and luminous folk patterns.',
    cost: 450,
    neon: '#ff5fd2',
    glow: '#ffd24d',
    icon: 'garba',
  },
  {
    id: 'swatantrata',
    name: 'Independence Day',
    hindi: 'स्वतंत्रता दिवस',
    subtitle: 'सारे जहाँ से अच्छा',
    desc: 'Tricolour light projections across the skyline, school parades and a drone show in saffron, white and green.',
    cost: 400,
    neon: '#ff8a3d',
    glow: '#2dffb3',
    icon: 'flag',
  },
  {
    id: 'monsoon',
    name: 'Monsoon Mela',
    hindi: 'वर्षा मेला',
    subtitle: 'Celebrate the Rain',
    desc: 'Warm rain, pakora stalls, paper boats and glowing umbrellas. The roads turn to mirrors.',
    cost: 350,
    neon: '#38d9ff',
    glow: '#8b5cff',
    icon: 'rain',
  },
  {
    id: 'tech-expo',
    name: 'Tech Expo 2099',
    hindi: 'टेक प्रदर्शनी',
    subtitle: 'The Future, Exhibited',
    desc: 'Robotics demos, drone races and holographic pavilions. The city shows the world what it is building.',
    cost: 600,
    neon: '#22e3ff',
    glow: '#8b5cff',
    icon: 'tech',
  },
]

export const FESTIVAL_MAP: Record<string, FestivalDef> = Object.fromEntries(
  FESTIVALS.map((f) => [f.id, f]),
)

export const FESTIVAL_DURATION_HOURS = 3
