import type { ResearchDef } from './types'

export const RESEARCH: ResearchDef[] = [
  {
    id: 'grid-ai',
    name: 'Grid Intelligence',
    hindi: 'ग्रिड एआई',
    desc: 'Predictive load balancing raises city energy output by 20%.',
    cost: 25,
    stage: 1,
    effect: 'energyBoost',
    value: 0.2,
  },
  {
    id: 'rain-harvest',
    name: 'Monsoon Harvest',
    hindi: 'वर्षा संचय',
    desc: 'Atmospheric capture and rain harvesting raise water output by 20%.',
    cost: 30,
    stage: 2,
    effect: 'waterBoost',
    value: 0.2,
  },
  {
    id: 'street-corridor',
    name: 'Street Food Corridor',
    hindi: 'स्ट्रीट फूड गलियारा',
    desc: 'Night markets and delivery drones boost all income by 12%.',
    cost: 35,
    stage: 2,
    effect: 'incomeBoost',
    value: 0.12,
  },
  {
    id: 'wellness',
    name: 'Community Wellness',
    hindi: 'समुदाय कल्याण',
    desc: 'Public health and counselling programs add +6 happiness.',
    cost: 45,
    stage: 2,
    effect: 'happinessBoost',
    value: 6,
  },
  {
    id: 'night-economy',
    name: 'Night Economy',
    hindi: 'रात की अर्थव्यवस्था',
    desc: '24-hour districts increase city income by another 15%.',
    cost: 60,
    stage: 3,
    effect: 'incomeBoost',
    value: 0.15,
  },
  {
    id: 'vertical-farms',
    name: 'Vertical Farms',
    hindi: 'ऊर्ध्वाधर खेती',
    desc: 'Sky farms and modular homes increase residential capacity by 12%.',
    cost: 80,
    stage: 4,
    effect: 'popBoost',
    value: 0.12,
  },
  {
    id: 'circular-city',
    name: 'Circular City',
    hindi: 'चक्रीय शहर',
    desc: 'Closed-loop recycling increases construction material output by 30%.',
    cost: 90,
    stage: 4,
    effect: 'materialsBoost',
    value: 0.3,
  },
  {
    id: 'neural-transit',
    name: 'Neural Transit',
    hindi: 'न्यूरल ट्रांज़िट',
    desc: 'AI traffic control raises technology output by 35% and adds +4 happiness.',
    cost: 120,
    stage: 4,
    effect: 'techBoost',
    value: 0.35,
  },
]

export const RESEARCH_MAP: Record<string, ResearchDef> = Object.fromEntries(
  RESEARCH.map((r) => [r.id, r]),
)

export function researchEffects(ids: string[]) {
  const out = {
    energyBoost: 0,
    waterBoost: 0,
    incomeBoost: 0,
    happinessBoost: 0,
    popBoost: 0,
    materialsBoost: 0,
    techBoost: 0,
  }
  for (const id of ids) {
    const r = RESEARCH_MAP[id]
    if (r) out[r.effect] += r.value
  }
  return out
}
