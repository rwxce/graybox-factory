// Everything that can happen at the table. The view, the sound and the talk each hold a Record<EventName, …>, so TypeScript
// refuses an event that nobody shows, plays or answers.
export const EVENTS = [
  'hand', 'throw', 'land', 'rat', 'bust', 'keep', 'free', 'stop', 'push', 'tip', 'letgo', 'sleeve', 'nearly', 'seen', 'look', 'away', 'flick', 'turn',
  'hisThrow', 'hisLand', 'hisStop', 'count', 'winHand', 'loseHand', 'tie', 'match', 'smell', 'calm',
  'handsUp', 'swallow', 'sorry', 'caught', 'talk', 'pleased', 'offended', 'distract', 'cheat', 'accuse', 'right', 'wrong',
  'double', 'fold', 'gift', 'egg', 'hop', 'melt', 'win', 'lose',
] as const
export type EventName = (typeof EVENTS)[number]
export type Ev = { type: EventName; who?: 'me' | 'him'; i?: number; dice?: number[]; n?: number; kind?: string }
