// Every event the simulation can emit. view.ts and audio.ts each hold a Record<EventName, …>, so TypeScript refuses
// an event that nobody shows or nobody plays.
export const EVENTS = [
  'step', 'roll', 'dodge', 'swing', 'shoot', 'swap', 'skill', 'nofuel', 'hit', 'heavy', 'crit', 'chain', 'burn', 'block', 'parry', 'hurt', 'die',
  'warn', 'blow', 'explode', 'shotwall', 'notice', 'kill', 'raise', 'allyhit', 'allydie', 'trap', 'bossroar', 'bossphase', 'bossdie',
  'pickup', 'use', 'clear', 'levelup', 'choose', 'forge', 'great', 'dawn', 'dusk', 'night', 'soul', 'won', 'lost',
] as const
export type EventName = (typeof EVENTS)[number]
