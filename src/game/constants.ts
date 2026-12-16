export const GRID = 30
export const CELL = 4
export const WORLD = GRID * CELL
export const HALF = WORLD / 2

export const SAVE_KEY = 'navadhara.save.v2'
export const SETTINGS_KEY = 'navadhara.settings.v2'
export const SAVE_VERSION = 3

export const ROAD_RING = [5, 24]
export const ROAD_CENTER = 15

export const CATEGORY_META: Record<
  string,
  { en: string; hi: string; color: string }
> = {
  residential: { en: 'Residential', hi: 'आवास', color: '#38d9ff' },
  commercial: { en: 'Commercial', hi: 'व्यापार', color: '#ff5fd2' },
  industry: { en: 'Industry & Tech', hi: 'उद्योग', color: '#2dffb3' },
  transport: { en: 'Transport', hi: 'परिवहन', color: '#ffd24d' },
  public: { en: 'Public Services', hi: 'सार्वजनिक', color: '#8b5cff' },
  culture: { en: 'Culture', hi: 'संस्कृति', color: '#ff8a3d' },
}

export const STAGES = [
  {
    n: 1,
    name: 'THE BEGINNING',
    hindi: 'आरंभ',
    desc: 'A single district on the edge of a sleeping metropolis.',
  },
  {
    n: 2,
    name: 'THE GROWING CITY',
    hindi: 'बढ़ता शहर',
    desc: 'Commerce stirs. Families arrive. The skyline begins to rise.',
  },
  {
    n: 3,
    name: 'THE NEON DISTRICT',
    hindi: 'नियॉन ज़िला',
    desc: 'Malls, metro lines and electric nights. The city finds its pulse.',
  },
  {
    n: 4,
    name: 'THE SMART METROPOLIS',
    hindi: 'स्मार्ट महानगर',
    desc: 'Research, automation and culture knit the districts together.',
  },
  {
    n: 5,
    name: 'THE MEGACITY',
    hindi: 'महानगर',
    desc: 'A luminous Indian megacity of two thousand futures.',
  },
]

export const AVATAR_META = {
  hairstyles: [
    { id: 'long', label: 'Long Straight', hindi: 'लंबे बाल' },
    { id: 'ponytail', label: 'Ponytail', hindi: 'पोनीटेल' },
    { id: 'shoulder', label: 'Shoulder Length', hindi: 'कंधे तक' },
    { id: 'wavy', label: 'Wavy', hindi: 'लहरदार' },
    { id: 'short', label: 'Short', hindi: 'छोटे बाल' },
  ],
  hairColors: [
    { id: '#121014', label: 'Black', hindi: 'काला' },
    { id: '#3b2418', label: 'Dark Brown', hindi: 'भूरा' },
    { id: '#8a5a35', label: 'Light Brown', hindi: 'हल्का भूरा' },
    { id: '#5c1730', label: 'Burgundy', hindi: 'बरगंडी' },
    { id: '#24344d', label: 'Midnight Blue', hindi: 'नीला' },
  ],
  outfits: [
    { id: 'casual', label: 'Futuristic Casual', hindi: 'आधुनिक' },
    { id: 'street', label: 'Streetwear', hindi: 'स्ट्रीटवियर' },
    { id: 'ethnic', label: 'Neo-Indian', hindi: 'नव-भारतीय' },
    { id: 'hoodie', label: 'Hoodie & Trousers', hindi: 'हुडी' },
    { id: 'jacket', label: 'Jacket & Jeans', hindi: 'जैकेट' },
  ],
  outfitColors: [
    { id: '#1b1f2a', label: 'Black', hindi: 'काला' },
    { id: '#e7eaf2', label: 'White', hindi: 'सफ़ेद' },
    { id: '#2477d4', label: 'Blue', hindi: 'नीला' },
    { id: '#7a4bff', label: 'Purple', hindi: 'बैंगनी' },
    { id: '#d63b52', label: 'Red', hindi: 'लाल' },
    { id: '#1f8a63', label: 'Green', hindi: 'हरा' },
  ],
  skinTones: ['#e6b28c', '#c88a61', '#9a6244'],
}

export const SKY = {
  night: '#050912',
  nightB: '#0b1430',
  day: '#7fb8d8',
  dayB: '#cfe9f2',
  dusk: '#5b2a5e',
  dawn: '#d98a63',
}

export const HAPPINESS_LABELS = [
  { min: 85, label: 'आनंदित', en: 'Thriving' },
  { min: 70, label: 'खुशहाल', en: 'Happy' },
  { min: 55, label: 'ठीक', en: 'Content' },
  { min: 40, label: 'असंतुष्ट', en: 'Uneasy' },
  { min: 0, label: 'नाराज़', en: 'Unrest' },
]
